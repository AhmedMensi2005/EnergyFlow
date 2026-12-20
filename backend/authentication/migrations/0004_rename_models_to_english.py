# Rename the French model names to English.
#
# The initial migration (0001) still creates the old names so that both
# fresh databases and already-migrated databases follow the same path.

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("authentication", "0003_alter_invitation_email"),
    ]

    operations = [
        migrations.RenameModel(
            old_name="Utilisateur",
            new_name="User",
        ),

        migrations.RenameModel(
            old_name="Operateur",
            new_name="Operator",
        ),

        migrations.RenameField(
            model_name="admin",
            old_name="utilisateur",
            new_name="user",
        ),

        migrations.RenameField(
            model_name="operator",
            old_name="utilisateur",
            new_name="user",
        ),

        migrations.RenameField(
            model_name="superadmin",
            old_name="utilisateur",
            new_name="user",
        ),

        migrations.AlterField(
            model_name="admin",
            name="user",
            field=models.OneToOneField(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="admin",
                to=settings.AUTH_USER_MODEL,
            ),
        ),

        migrations.AlterField(
            model_name="operator",
            name="user",
            field=models.OneToOneField(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="operator",
                to=settings.AUTH_USER_MODEL,
            ),
        ),

        migrations.AlterField(
            model_name="superadmin",
            name="user",
            field=models.OneToOneField(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="superadmin",
                to=settings.AUTH_USER_MODEL,
            ),
        ),

        migrations.AlterField(
            model_name="invitation",
            name="role",
            field=models.CharField(
                choices=[
                    ("ADMIN", "Admin"),
                    ("OPERATEUR", "Operator"),
                ],
                max_length=20,
            ),
        ),
    ]
