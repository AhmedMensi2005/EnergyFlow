from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("integrations", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="smartthingsintegration",
            name="pat",
            field=models.TextField(blank=True, default=""),
        ),
    ]
