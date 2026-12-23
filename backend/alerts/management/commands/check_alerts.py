from django.core.management.base import BaseCommand

from alerts.models import AlertRule
from alerts.services import evaluate_all_rules


class Command(BaseCommand):

    help = (
        "Check enabled alert rules: latest measurements, operating duration "
        "and shutdown-time rules."
    )

    def handle(self, *args, **options):

        if not AlertRule.objects.filter(enabled=True).exists():

            self.stdout.write(
                self.style.WARNING(
                    "No enabled alert rules found."
                )
            )

            return

        alerts = evaluate_all_rules()

        self.stdout.write(
            self.style.SUCCESS(
                f"Alert check completed. "
                f"{len(alerts)} alert(s) processed."
            )
        )
