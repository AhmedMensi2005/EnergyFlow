import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.html import strip_tags

from .models import Alert, AlertSettings


logger = logging.getLogger(__name__)


def get_alert_settings():
    alert_settings, _created = AlertSettings.objects.get_or_create(pk=1)
    return alert_settings


def get_critical_alert_recipients():
    from authentication.models import User

    emails = (
        User.objects.filter(is_active=True)
        .exclude(email="")
        .values_list("email", flat=True)
    )

    return list(dict.fromkeys(emails))


def send_critical_alert_email(alert):
    """
    Send an email for a newly triggered critical alert when the
    critical-email setting is enabled. Sends at most once per alert.
    """

    if alert.severity != Alert.Severity.CRITICAL or alert.email_sent:
        return False

    alert_settings = get_alert_settings()

    if not alert_settings.critical_email_enabled:
        return False

    recipients = get_critical_alert_recipients()

    if not recipients:
        return False

    affected_devices = alert.affected_devices or []
    grouped_devices = {}

    for device in affected_devices:
        room_name = device.get("room_name") or "Unassigned"
        grouped_devices.setdefault(room_name, []).append(
            device.get("name") or "Unknown device"
        )

    device = alert.device
    room = device.room if device else None

    context = {
        "alert": alert,
        "title": alert.title,
        "message": alert.message,
        "severity": alert.severity,
        "device_name": device.name if device else None,
        "room_name": room.name if room else None,
        "rule_name": alert.rule.name if alert.rule else None,
        "grouped_devices": grouped_devices,
        "current_value": alert.current_value,
        "threshold_value": alert.threshold_value,
        "created_at": (
            timezone.localtime(alert.created_at).strftime("%d %b %Y %H:%M")
            if alert.created_at
            else ""
        ),
        "frontend_url": getattr(
            settings,
            "FRONTEND_URL",
            "http://localhost:5173",
        ),
    }

    try:
        html = render_to_string(
            "emails/critical_alert_email.html",
            context,
        )

        message = EmailMultiAlternatives(
            subject=f"Critical alert: {alert.title}",
            body=strip_tags(html),
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=recipients,
        )

        message.attach_alternative(html, "text/html")
        message.send()

        alert.email_sent = True
        alert.save(update_fields=["email_sent"])

        return True

    except Exception:
        logger.exception(
            "Unable to send critical alert email for alert %s",
            alert.pk,
        )
        return False
