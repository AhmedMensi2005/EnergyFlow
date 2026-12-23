from datetime import time

from django.db.models import OuterRef, Subquery
from django.utils import timezone

from devices.models import Device, Measurement

from .emails import send_critical_alert_email
from .models import Alert, AlertRule


def rule_applies_to_device(rule, device):
    """
    Determines whether an alert rule applies to a specific device.

    Priority:
    1. Specific device
    2. Room
    3. Global rule
    """

    if rule.device_id is not None:
        return rule.device_id == device.id

    if rule.room_id is not None:
        return device.room_id == rule.room_id

    # Global rule
    return True


def get_devices_for_rule(rule):
    devices = Device.objects.filter(
        status=Device.Status.ACTIVE
    ).select_related(
        "room"
    )

    if rule.device_id is not None:
        devices = devices.filter(id=rule.device_id)
    elif rule.room_id is not None:
        devices = devices.filter(room_id=rule.room_id)

    return list(devices)


def get_measurement_value(measurement, metric):
    """
    Get the value of the selected metric from a measurement.
    """

    return getattr(measurement, metric, None)


def condition_is_met(value, condition, threshold):
    """
    Check whether a measurement value satisfies an alert condition.
    """

    if value is None:
        return False

    if condition == AlertRule.Condition.GREATER_THAN:
        return value > threshold

    if condition == AlertRule.Condition.LESS_THAN:
        return value < threshold

    if condition == AlertRule.Condition.GREATER_OR_EQUAL:
        return value >= threshold

    if condition == AlertRule.Condition.LESS_OR_EQUAL:
        return value <= threshold

    return False


def serialize_affected_device(device):
    return {
        "id": device.id,
        "name": device.name,
        "label": device.label,
        "room_id": device.room_id,
        "room_name": device.room.name if device.room else None,
    }


def format_offenders_by_room(offenders, value_formatter=None):
    """
    Format affected devices grouped by room.

    offenders: list of (device, value) tuples.
    """

    groups = {}

    for device, value in offenders:
        room_name = device.room.name if device.room else "Unassigned"

        label = device.name

        if value_formatter:
            label = f"{label} ({value_formatter(value)})"

        groups.setdefault(room_name, []).append(label)

    return "\n".join(
        f"{room_name}: {', '.join(labels)}"
        for room_name, labels in sorted(groups.items())
    )


def create_grouped_alert(
    rule,
    offenders,
    title,
    message,
    current_value=None,
    threshold_value=None,
):
    """
    Create (or refresh) one alert covering every affected device.
    """

    devices = [device for device, _value in offenders]

    if not devices:
        return None

    affected_devices = [
        serialize_affected_device(device)
        for device in devices
    ]

    existing_alert = Alert.objects.filter(
        rule=rule,
        status__in=[
            Alert.Status.NEW,
            Alert.Status.ACKNOWLEDGED,
        ],
    ).first()

    if existing_alert:
        existing_alert.device = devices[0]
        existing_alert.severity = rule.severity
        existing_alert.title = title
        existing_alert.message = message
        existing_alert.affected_devices = affected_devices
        existing_alert.current_value = current_value
        existing_alert.threshold_value = threshold_value
        existing_alert.save(
            update_fields=[
                "device",
                "severity",
                "title",
                "message",
                "affected_devices",
                "current_value",
                "threshold_value",
            ]
        )
        send_critical_alert_email(existing_alert)
        return existing_alert

    alert = Alert.objects.create(
        device=devices[0],
        rule=rule,
        severity=rule.severity,
        status=Alert.Status.NEW,
        title=title,
        message=message,
        affected_devices=affected_devices,
        current_value=current_value,
        threshold_value=threshold_value,
    )
    send_critical_alert_email(alert)
    return alert


def create_alert_from_measurement(measurement, rule):
    """
    Evaluate one threshold rule against one measurement.
    Creates an alert if the rule is violated.
    """

    if rule.rule_type != AlertRule.RuleType.THRESHOLD:
        return None

    device = measurement.device

    # Check whether this rule applies to this device
    if not rule_applies_to_device(rule, device):
        return None

    # Get the measurement value
    value = get_measurement_value(
        measurement,
        rule.metric
    )

    # Ignore missing measurements
    if value is None:
        return None

    # Check condition
    if not condition_is_met(
        value,
        rule.condition,
        rule.threshold
    ):
        return None

    # Prevent duplicate active alerts
    existing_alert = Alert.objects.filter(
        device=device,
        rule=rule,
        status__in=[
            Alert.Status.NEW,
            Alert.Status.ACKNOWLEDGED,
        ],
    ).first()

    if existing_alert:
        return existing_alert

    # Create alert
    alert = Alert.objects.create(
        device=device,
        rule=rule,
        severity=rule.severity,
        status=Alert.Status.NEW,
        title=rule.name,
        message=(
            f"{device.name} has a {rule.metric} value of "
            f"{value}, which is {rule.condition} "
            f"{rule.threshold}."
        ),
        affected_devices=[
            serialize_affected_device(device)
        ],
        current_value=value,
        threshold_value=rule.threshold,
    )

    send_critical_alert_email(alert)
    return alert


def process_measurement_alerts(measurement):
    """
    Evaluate one measurement against every enabled threshold alert rule.

    Duration and shutdown-time rules are evaluated by check_alerts.
    """

    rules = AlertRule.objects.filter(
        enabled=True,
        rule_type=AlertRule.RuleType.THRESHOLD,
    ).select_related(
        "device",
        "room",
    )

    alerts = []

    for rule in rules:
        alert = create_alert_from_measurement(
            measurement,
            rule
        )

        if alert is not None:
            alerts.append(alert)

    return alerts


def get_continuous_on_duration_hours(device, now=None):
    """
    Return how many hours the device has been continuously on based on
    its latest measurements, or None if it is not currently on.
    """

    measurements = list(
        Measurement.objects.filter(
            device=device
        ).order_by(
            "-timestamp"
        ).values(
            "timestamp",
            "operating_state",
        )[:500]
    )

    if not measurements:
        return None

    latest = measurements[0]

    if (latest["operating_state"] or "").lower() != "on":
        return None

    run_start = latest["timestamp"]

    for measurement in measurements[1:]:
        state = (measurement["operating_state"] or "").lower()

        if state != "on":
            break

        run_start = measurement["timestamp"]

    now = now or timezone.now()
    duration_hours = (now - run_start).total_seconds() / 3600

    return max(duration_hours, 0)


def evaluate_latest_measurement_rules():
    """
    Evaluate enabled threshold rules against the latest measurement
    of each device.
    """

    rules = list(
        AlertRule.objects.filter(
            enabled=True,
            rule_type=AlertRule.RuleType.THRESHOLD,
        ).select_related(
            "device",
            "room",
        )
    )

    if not rules:
        return []

    latest_measurement_id = Measurement.objects.filter(
        device=OuterRef("device")
    ).order_by(
        "-timestamp"
    ).values(
        "id"
    )[:1]

    measurements = Measurement.objects.filter(
        id=Subquery(latest_measurement_id)
    ).select_related(
        "device",
        "device__room",
    )

    alerts = []

    for measurement in measurements:
        for rule in rules:
            alert = create_alert_from_measurement(
                measurement,
                rule
            )

            if alert is not None:
                alerts.append(alert)

    return alerts


def evaluate_duration_rules(now=None):
    """
    Alert when one or more ACs run continuously for longer than the
    rule's configured number of hours.
    """

    rules = AlertRule.objects.filter(
        enabled=True,
        rule_type=AlertRule.RuleType.MAX_DURATION,
    ).select_related(
        "device",
        "room",
    )

    alerts = []

    for rule in rules:
        offenders = []

        for device in get_devices_for_rule(rule):
            duration_hours = get_continuous_on_duration_hours(
                device,
                now=now,
            )

            if duration_hours is not None and duration_hours > rule.threshold:
                offenders.append((device, duration_hours))

        if not offenders:
            continue

        grouped_devices = format_offenders_by_room(
            offenders,
            value_formatter=lambda hours: f"{hours:.1f} h",
        )

        message = (
            f"Devices running longer than {rule.threshold:g} hour(s):\n"
            f"{grouped_devices}"
        )

        alert = create_grouped_alert(
            rule=rule,
            offenders=offenders,
            title=rule.name,
            message=message,
            current_value=max(hours for _device, hours in offenders),
            threshold_value=rule.threshold,
        )

        if alert is not None:
            alerts.append(alert)

    return alerts


def is_within_time_window(current_time, start_time, end_time):
    """
    Return True when current_time is inside the allowed on-time window.
    Supports overnight windows where start_time is later than end_time.
    """

    if start_time <= end_time:
        return start_time <= current_time < end_time

    return current_time >= start_time or current_time < end_time


def evaluate_shutdown_time_rules(now=None):
    """
    Alert when one or more ACs are on outside their allowed on-time window.
    """

    now = now or timezone.now()
    local_now = timezone.localtime(now)
    current_time = local_now.time()

    rules = AlertRule.objects.filter(
        enabled=True,
        rule_type=AlertRule.RuleType.SHUTDOWN_TIME,
        shutdown_time__isnull=False,
    ).select_related(
        "device",
        "room",
    )

    alerts = []

    for rule in rules:
        start_time = rule.start_time or time(0, 0)
        end_time = rule.shutdown_time

        if is_within_time_window(current_time, start_time, end_time):
            continue

        offenders = []

        for device in get_devices_for_rule(rule):
            latest_measurement = Measurement.objects.filter(
                device=device
            ).order_by(
                "-timestamp"
            ).values(
                "operating_state"
            ).first()

            operating_state = (
                latest_measurement["operating_state"]
                if latest_measurement
                else device.last_operating_state
            ) or ""

            if operating_state.lower() == "on":
                offenders.append((device, None))

        if not offenders:
            continue

        grouped_devices = format_offenders_by_room(offenders)
        window_label = (
            f"{start_time.strftime('%H:%M')}–"
            f"{end_time.strftime('%H:%M')}"
        )

        message = (
            f"Devices on outside allowed hours ({window_label}):\n"
            f"{grouped_devices}"
        )

        alert = create_grouped_alert(
            rule=rule,
            offenders=offenders,
            title=rule.name,
            message=message,
            current_value=len(offenders),
            threshold_value=None,
        )

        if alert is not None:
            alerts.append(alert)

    return alerts


def evaluate_time_based_rules(now=None):
    return (
        evaluate_duration_rules(now=now)
        + evaluate_shutdown_time_rules(now=now)
    )


def evaluate_all_rules(now=None):
    return (
        evaluate_latest_measurement_rules()
        + evaluate_time_based_rules(now=now)
    )
