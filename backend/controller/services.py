
from devices.models import Device

# Adjust this import to the actual location of your existing client.
from devices.services.smartThings import SmartThingsClient


class SmartThingsControlError(Exception):
    """Error while controlling a SmartThings device."""


class SmartThingsControlService:

    def __init__(self):
        self.client = SmartThingsClient()

    # --------------------------------------------------
    # DEVICE RETRIEVAL
    # --------------------------------------------------

    def _get_device(self, device_id):
        try:
            device = Device.objects.get(
                id=device_id,
                category=Device.Category.AIR_CONDITIONER,
            )
        except Device.DoesNotExist:
            raise SmartThingsControlError(
                "Air conditioner not found."
            )

        if not device.external_id:
            raise SmartThingsControlError(
                "Device has no SmartThings external ID."
            )

        return device

    # --------------------------------------------------
    # SMARTTHINGS COMMAND HELPER
    # --------------------------------------------------

    def _send_command(
        self,
        device,
        capability,
        command,
        arguments=None,
    ):
        commands = [{
            "component": "main",
            "capability": capability,
            "command": command,
            "arguments": arguments or [],
        }]

        try:
            return self.client.send_commands(
                device.external_id,
                commands,
            )
        except Exception as exc:
            raise SmartThingsControlError(
                f"SmartThings command failed: {str(exc)}"
            ) from exc

    # --------------------------------------------------
    # 1. CHANGE DEVICE NAME
    # --------------------------------------------------

    def set_name(self, device_id, name):

        device = self._get_device(device_id)

        name = name.strip()

        if not name:
            raise SmartThingsControlError(
                "Device name cannot be empty."
            )

        if len(name) > 150:
            raise SmartThingsControlError(
                "Device name cannot exceed 150 characters."
            )

        try:
            # SmartThings uses the label property.
            result = self.client.update_device(
                device.external_id,
                {"label": name},
            )

            # Update our own database too.
            device.name = name
            device.save(update_fields=["name", "updated_at"])

            return {
                "device_id": device.id,
                "name": device.name,
                "smartthings": result,
            }

        except Exception as exc:
            raise SmartThingsControlError(
                f"Could not rename device: {str(exc)}"
            ) from exc

    # --------------------------------------------------
    # 2. POWER ON / OFF
    # --------------------------------------------------

    def set_power(self, device_id, power):

        device = self._get_device(device_id)

        power = str(power).lower()

        if power not in ["on", "off"]:
            raise SmartThingsControlError(
                "Power must be 'on' or 'off'."
            )

        result = self._send_command(
            device=device,
            capability="switch",
            command=power,
        )

        return {
            "device_id": device.id,
            "power": power,
            "smartthings": result,
        }

    # --------------------------------------------------
    # 3. TARGET TEMPERATURE
    # --------------------------------------------------

    def set_target_temperature(
        self,
        device_id,
        temperature,
    ):

        device = self._get_device(device_id)

        try:
            temperature = float(temperature)
        except (TypeError, ValueError):
            raise SmartThingsControlError(
                "Temperature must be a number."
            )

        if not 16 <= temperature <= 30:
            raise SmartThingsControlError(
                "Temperature must be between 16 and 30°C."
            )

        result = self._send_command(
            device=device,
            capability="thermostatCoolingSetpoint",
            command="setCoolingSetpoint",
            arguments=[temperature],
        )

        return {
            "device_id": device.id,
            "target_temperature": temperature,
            "smartthings": result,
        }

    # --------------------------------------------------
    # 4. OPERATING MODE
    # --------------------------------------------------

    def set_mode(self, device_id, mode):

        device = self._get_device(device_id)

        mode = str(mode).lower()

        # The UI calls this mode "fan", SmartThings calls it "wind".
        if mode == "fan":
            mode = "wind"

        allowed_modes = [
            "cool",
            "heat",
            "auto",
            "dry",
            "wind",
        ]

        if mode not in allowed_modes:
            raise SmartThingsControlError(
                f"Invalid mode. Allowed values: {allowed_modes}"
            )

        result = self._send_command(
            device=device,
            capability="airConditionerMode",
            command="setAirConditionerMode",
            arguments=[mode],
        )

        return {
            "device_id": device.id,
            "mode": mode,
            "smartthings": result,
        }

    # --------------------------------------------------
    # 5. FAN SPEED
    # --------------------------------------------------

    def set_fan_speed(self, device_id, fan_speed):

        device = self._get_device(device_id)

        fan_speed = str(fan_speed).lower()

        allowed_speeds = [
            "auto",
            "low",
            "medium",
            "high",
            "turbo",
        ]

        if fan_speed not in allowed_speeds:
            raise SmartThingsControlError(
                f"Invalid fan speed. Allowed values: {allowed_speeds}"
            )

        result = self._send_command(
            device=device,
            capability="airConditionerFanMode",
            command="setFanMode",
            arguments=[fan_speed],
        )

        return {
            "device_id": device.id,
            "fan_speed": fan_speed,
            "smartthings": result,
        }

    # --------------------------------------------------
    # 6. FAN OSCILLATION / SWING MODE
    # --------------------------------------------------

    def set_fan_oscillation_mode(
        self,
        device_id,
        swing_mode,
    ):

        device = self._get_device(device_id)

        swing_mode = str(swing_mode).lower()

        allowed_modes = [
            "off",
            "individual",
            "fixed",
            "vertical",
            "horizontal",
            "all",
            "indirect",
            "direct",
            "fixedcenter",
            "fixedleft",
            "fixedright",
            "far",
            "wide",
            "mid",
            "spot",
            "swing",
            "leftzone",
            "rightzone",
        ]

        if swing_mode not in allowed_modes:
            raise SmartThingsControlError(
                f"Invalid swing mode. Allowed values: {allowed_modes}"
            )

        result = self._send_command(
            device=device,
            capability="fanOscillationMode",
            command="setFanOscillationMode",
            arguments=[swing_mode],
        )

        return {
            "device_id": device.id,
            "fan_oscillation_mode": swing_mode,
            "smartthings": result,
        }
