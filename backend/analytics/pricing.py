"""Electricity tariff helpers (STEG-style, Tunisia).

Prices are given in millimes per kWh (1 TND = 1000 millimes) and billing is
progressive: each slice of energy is billed at the rate of the tranche it
falls into, based on the energy already consumed during the same calendar
month.

Monthly tranches (kWh) -> price (millimes/kWh):

    0   - 50      62
    51  - 100     96
    101 - 200     176
    201 - 300     218
    301 - 500     341
    over 500      414
"""

MILLIMES_PER_DINAR = 1000

# (upper bound of the monthly tranche in kWh, price in millimes/kWh)
TARIFF_TIERS = (
    (50, 62),
    (100, 96),
    (200, 176),
    (300, 218),
    (500, 341),
    (None, 414),
)


def progressive_cost(energy_kwh, consumed_before=0.0):
    """Cost in TND of `energy_kwh`, starting from `consumed_before` kWh
    already billed during the same month."""

    if not energy_kwh or energy_kwh <= 0:
        return 0.0

    remaining = float(energy_kwh)
    position = max(float(consumed_before or 0.0), 0.0)
    millimes = 0.0

    for upper, price in TARIFF_TIERS:

        if remaining <= 0:
            break

        if upper is None:
            slice_kwh = remaining
        else:
            slice_kwh = min(remaining, max(upper - position, 0.0))

        if slice_kwh > 0:
            millimes += slice_kwh * price
            remaining -= slice_kwh
            position += slice_kwh

    return millimes / MILLIMES_PER_DINAR


def average_price(energy_kwh, consumed_before=0.0):
    """Average TND/kWh price, used to spread a month's total cost over
    the entities (rooms / devices) that consumed it."""

    if not energy_kwh or energy_kwh <= 0:
        return 0.0

    return progressive_cost(energy_kwh, consumed_before) / float(energy_kwh)


def month_start(value):
    return value.replace(
        day=1,
        hour=0,
        minute=0,
        second=0,
        microsecond=0,
    )


def month_key(value):
    return f"{value.year:04d}-{value.month:02d}"
