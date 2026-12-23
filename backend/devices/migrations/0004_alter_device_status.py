from django.db import migrations, models


def maintenance_to_inactive(apps, schema_editor):
    Device = apps.get_model("devices", "Device")
    Device.objects.filter(status="maintenance").update(status="inactive")


class Migration(migrations.Migration):

    dependencies = [
        ("devices", "0003_remove_measurement_air_quality_and_more"),
    ]

    operations = [
        migrations.RunPython(maintenance_to_inactive, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="device",
            name="status",
            field=models.CharField(
                choices=[("active", "Active"), ("inactive", "Inactive")],
                default="active",
                max_length=20,
            ),
        ),
    ]
