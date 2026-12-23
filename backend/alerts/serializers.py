from rest_framework import serializers

from .models import AlertRule, Alert, AlertSettings


class AlertRuleSerializer(serializers.ModelSerializer):

    device_name = serializers.CharField(
        source="device.name",
        read_only=True
    )

    room_name = serializers.CharField(
        source="room.name",
        read_only=True
    )

    class Meta:
        model = AlertRule
        fields = [
            "id",
            "name",
            "rule_type",
            "metric",
            "condition",
            "threshold",
            "shutdown_time",
            "start_time",
            "severity",
            "device",
            "device_name",
            "room",
            "room_name",
            "enabled",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
            "device_name",
            "room_name",
        ]

    def validate(self, attrs):
        instance = self.instance

        rule_type = attrs.get(
            "rule_type",
            instance.rule_type if instance else AlertRule.RuleType.THRESHOLD
        )

        threshold = attrs.get(
            "threshold",
            instance.threshold if instance else None
        )

        shutdown_time = attrs.get(
            "shutdown_time",
            instance.shutdown_time if instance else None
        )

        start_time = attrs.get(
            "start_time",
            instance.start_time if instance else None
        )

        if rule_type == AlertRule.RuleType.MAX_DURATION:
            if threshold is None or threshold <= 0:
                raise serializers.ValidationError({
                    "threshold": "Maximum operating duration must be greater than 0 hours."
                })
            attrs.setdefault("metric", AlertRule.Metric.POWER)
            attrs.setdefault("condition", AlertRule.Condition.GREATER_THAN)

        elif rule_type == AlertRule.RuleType.SHUTDOWN_TIME:
            if not shutdown_time:
                raise serializers.ValidationError({
                    "shutdown_time": "End time is required for this rule type."
                })
            if start_time and start_time == shutdown_time:
                raise serializers.ValidationError({
                    "shutdown_time": "Start and end times must be different."
                })
            attrs.setdefault("metric", AlertRule.Metric.POWER)
            attrs.setdefault("condition", AlertRule.Condition.GREATER_THAN)
            attrs.setdefault("threshold", 0)

        else:
            if threshold is None:
                raise serializers.ValidationError({
                    "threshold": "Threshold is required for threshold rules."
                })

        return attrs

class AlertSerializer(serializers.ModelSerializer):

    device_name = serializers.CharField(
        source="device.name",
        read_only=True
    )

    room_name = serializers.CharField(
        source="device.room.name",
        read_only=True
    )

    rule_name = serializers.CharField(
        source="rule.name",
        read_only=True
    )

    class Meta:
        model = Alert
        fields = [
            "id",
            "device",
            "device_name",
            "room_name",
            "rule",
            "rule_name",
            "severity",
            "status",
            "title",
            "message",
            "affected_devices",
            "current_value",
            "threshold_value",
            "created_at",
            "acknowledged_at",
            "resolved_at",
            "is_read",
            "read_at",
            "email_sent",
        ]
        read_only_fields = [
            "id",
            "device_name",
            "room_name",
            "rule_name",
            "created_at",
            "acknowledged_at",
            "resolved_at",
            "read_at",
            "email_sent",
        ]


class AlertSettingsSerializer(serializers.ModelSerializer):

    class Meta:
        model = AlertSettings
        fields = [
            "critical_email_enabled",
            "updated_at",
        ]
        read_only_fields = [
            "updated_at",
        ]