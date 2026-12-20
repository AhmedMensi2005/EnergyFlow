
import json

from django.http import JsonResponse
from django.views.decorators.http import require_http_methods
from django.views.decorators.csrf import csrf_exempt

from .services import (
    SmartThingsControlService,
    SmartThingsControlError,
)


def get_payload(request):
    try:
        payload = json.loads(request.body or "{}")
    except json.JSONDecodeError:
        raise ValueError("Invalid JSON body.")

    if not isinstance(payload, dict):
        raise ValueError("Request body must be a JSON object.")

    return payload


def handle_control(request, device_id, method_name, field_name):
    try:
        payload = get_payload(request)

        if field_name not in payload:
            return JsonResponse({
                "success": False,
                "error": f"Missing '{field_name}' field.",
            }, status=400)

        service = SmartThingsControlService()

        method = getattr(service, method_name)

        result = method(
            device_id,
            payload[field_name],
        )

        return JsonResponse({
            "success": True,
            "message": "Device updated successfully.",
            "data": result,
        }, status=200)

    except ValueError as exc:
        return JsonResponse({
            "success": False,
            "error": str(exc),
        }, status=400)

    except SmartThingsControlError as exc:
        return JsonResponse({
            "success": False,
            "error": str(exc),
        }, status=400)

    except Exception:
        return JsonResponse({
            "success": False,
            "error": "An unexpected server error occurred.",
        }, status=500)


# --------------------------------------------------
# 1. CHANGE DEVICE NAME
# --------------------------------------------------

@csrf_exempt
@require_http_methods(["PATCH"])
def change_device_name(request, device_id):
    return handle_control(
        request,
        device_id,
        "set_name",
        "name",
    )

@csrf_exempt
@require_http_methods(["PATCH"])
def change_device_label(request, device_id):
    return handle_control(request, device_id, "set_label", "label")

# --------------------------------------------------
# 2. POWER ON / OFF
# --------------------------------------------------

@csrf_exempt
@require_http_methods(["POST"])
def control_power(request, device_id):
    return handle_control(
        request,
        device_id,
        "set_power",
        "power",
    )


# --------------------------------------------------
# 3. TARGET TEMPERATURE
# --------------------------------------------------

@csrf_exempt
@require_http_methods(["POST"])
def control_target_temperature(request, device_id):
    return handle_control(
        request,
        device_id,
        "set_target_temperature",
        "target_temperature",
    )


# --------------------------------------------------
# 4. OPERATING MODE
# --------------------------------------------------

@csrf_exempt
@require_http_methods(["POST"])
def control_mode(request, device_id):
    return handle_control(
        request,
        device_id,
        "set_mode",
        "mode",
    )


# --------------------------------------------------
# 5. FAN SPEED
# --------------------------------------------------

@csrf_exempt
@require_http_methods(["POST"])
def control_fan_speed(request, device_id):
    return handle_control(
        request,
        device_id,
        "set_fan_speed",
        "fan_speed",
    )


# --------------------------------------------------
# 6. FAN OSCILLATION MODE
# --------------------------------------------------

@csrf_exempt
@require_http_methods(["POST"])
def control_fan_oscillation(request, device_id):
    return handle_control(
        request,
        device_id,
        "set_fan_oscillation_mode",
        "fan_oscillation_mode",
    )
