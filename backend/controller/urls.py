
from django.urls import path

from . import views


urlpatterns = [

    # Rename
    path("device/<int:device_id>/name/",views.change_device_name,name="control-device-name",),
    path("device/<int:device_id>/label/",views.change_device_label,name="control-device-label"),

    # Power
    path("device/<int:device_id>/power/",views.control_power,name="control-device-power",),

    # Target temperature
    path("device/<int:device_id>/target-temperature/",views.control_target_temperature,name="control-device-temperature",),
    
    # Operating mode
    path("device/<int:device_id>/mode/",views.control_mode,name="control-device-mode",),

    # Fan speed
    path("device/<int:device_id>/fan-speed/",views.control_fan_speed,name="control-device-fan-speed",),

    # Swing / oscillation
    path("device/<int:device_id>/fan-oscillation-mode/",views.control_fan_oscillation,name="control-device-fan-oscillation",),
    
    
]
