# Rename the French tables and columns to English.
#
# 0001 now creates the English names directly, so a fresh database has nothing
# to do here. Databases created before the rename still have the French names,
# and this migration renames them in place, keeping all the data.
#
# This is not done with RenameModel because AUTH_USER_MODEL is
# "authentication.User": django.contrib.admin points at that model, so it has
# to exist in the migration history from 0001 onwards.

from django.db import migrations, models


TABLES = [
    ("authentication_utilisateur", "authentication_user"),
    ("authentication_utilisateur_groups", "authentication_user_groups"),
    (
        "authentication_utilisateur_user_permissions",
        "authentication_user_user_permissions",
    ),
    ("authentication_operateur", "authentication_operator"),
]

# These tables have a utilisateur_id column that becomes user_id.
TABLES_WITH_USER_COLUMN = [
    "authentication_user_groups",
    "authentication_user_user_permissions",
    "authentication_admin",
    "authentication_operator",
    "authentication_superadmin",
]

CONTENT_TYPES = [("utilisateur", "user"), ("operateur", "operator")]


def rename_french_names(apps, schema_editor):
    connection = schema_editor.connection
    quote = schema_editor.quote_name

    with connection.cursor() as cursor:
        tables = set(connection.introspection.table_names(cursor))

        for old, new in TABLES:
            if old in tables and new not in tables:
                cursor.execute(
                    f"ALTER TABLE {quote(old)} RENAME TO {quote(new)}"
                )

        for table in TABLES_WITH_USER_COLUMN:
            columns = {
                column.name
                for column in connection.introspection.get_table_description(
                    cursor, table
                )
            }
            if "utilisateur_id" in columns and "user_id" not in columns:
                cursor.execute(
                    f"ALTER TABLE {quote(table)} RENAME COLUMN "
                    f"{quote('utilisateur_id')} TO {quote('user_id')}"
                )

    ContentType = apps.get_model("contenttypes", "ContentType")
    content_types = ContentType.objects.using(connection.alias).filter(
        app_label="authentication"
    )
    for old, new in CONTENT_TYPES:
        if not content_types.filter(model=new).exists():
            content_types.filter(model=old).update(model=new)


class Migration(migrations.Migration):

    dependencies = [
        ("authentication", "0003_alter_invitation_email"),
        ("contenttypes", "0002_remove_content_type_name"),
    ]

    operations = [
        migrations.RunPython(rename_french_names, migrations.RunPython.noop),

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
