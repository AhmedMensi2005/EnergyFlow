"""Energy totals derived from the cumulative `energy_total` counter.

`energy_delta` (SmartThings `deltaEnergy`) only describes the last reporting
window. Reports the poller never sees are lost, so summing that column
undercounts consumption badly (measured data: 10.4 kWh summed vs 679.5 kWh
actually metered over a year). `energy_total` is the device's cumulative
counter in Wh: the difference between two consecutive readings is the energy
consumed in between, gaps included.
"""

from devices.models import Measurement


def _baselines(before):
    """Last counter value read for each device before `before`."""

    rows = (
        Measurement.objects
        .filter(timestamp__lt=before, energy_total__isnull=False)
        .order_by("device_id", "-timestamp")
        .distinct("device_id")
        .values("device_id", "energy_total")
    )

    return {
        row["device_id"]: row["energy_total"]
        for row in rows
    }


def counter_energy(measurements, start_date, bucket=None, group_fields=()):
    """Energy in Wh, computed from `energy_total` differences.

    - `measurements`: queryset already filtered on [start_date, end_date].
    - `bucket`: optional Trunc* expression to group by (e.g. TruncMonth).
    - `group_fields`: extra `values()` fields, e.g. ("device_id",) or
      ("device__id", "device__name").

    Returns {(group values..., bucket or nothing): Wh}.
    """

    fields = ["device_id", "timestamp", "energy_total", *group_fields]

    if bucket is not None:
        measurements = measurements.annotate(_bucket=bucket)
        fields.append("_bucket")

    rows = (
        measurements
        .values(*fields)
        .order_by("device_id", "timestamp")
    )

    previous = _baselines(start_date)
    totals = {}

    for row in rows:

        current = row["energy_total"]

        if current is None:
            continue

        before = previous.get(row["device_id"], current)
        previous[row["device_id"]] = current

        delta = current - before

        if delta <= 0:
            # Counter reset or device replaced: re-base without adding.
            continue

        key = tuple(row[field] for field in group_fields)

        if bucket is not None:
            key += (row["_bucket"],)

        totals[key] = totals.get(key, 0.0) + float(delta)

    return totals
