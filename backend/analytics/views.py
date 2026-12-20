from datetime import timedelta

from django.utils import timezone
from django.db.models import Avg
from django.db.models.functions import TruncHour, TruncDay, TruncWeek, TruncMonth

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from rooms.models import Room
from devices.models import Device, Measurement
import requests

from .energy import counter_energy
from .pricing import (
    average_price,
    month_key,
    month_start,
    progressive_cost,
)


def _energy_before_window(start_date, months):
    """Energy (kWh) already consumed before `start_date` inside each of the
    given months, so progressive billing starts at the right tranche."""

    priors = {}

    for month in months:

        if month is None:
            continue

        beginning = month_start(month)

        if beginning >= start_date:
            continue

        energy = counter_energy(
            Measurement.objects.filter(
                timestamp__gte=beginning,
                timestamp__lt=start_date,
            ),
            beginning,
        )

        priors[month_key(month)] = sum(energy.values()) / 1000.0

    return priors


def _monthly_totals(measurements, start_date):
    """Returns ({month: kWh}, [month datetime]) for the given measurements."""

    energies = counter_energy(
        measurements,
        start_date,
        bucket=TruncMonth("timestamp"),
    )

    totals = {}
    months = []

    for (month,), energy in energies.items():

        if month is None:
            continue

        totals[month_key(month)] = energy / 1000.0
        months.append(month)

    return totals, months


def _monthly_costs(measurements, start_date):
    """{month: progressive cost in TND} for the given measurements."""

    totals, months = _monthly_totals(measurements, start_date)
    priors = _energy_before_window(start_date, months)

    return {
        key: progressive_cost(energy, priors.get(key, 0.0))
        for key, energy in totals.items()
    }


def _monthly_rates(measurements, start_date):
    """{month: average TND/kWh} so a month's progressive cost can be spread
    proportionally over the rooms / devices that consumed it."""

    totals, months = _monthly_totals(measurements, start_date)
    priors = _energy_before_window(start_date, months)

    return {
        key: average_price(energy, priors.get(key, 0.0))
        for key, energy in totals.items()
    }




class AnalyticsKPIAPIView(APIView):

    def get(self, request):

        # ==================================================
        # PERIOD
        # ==================================================

        period = request.query_params.get("period", "7d")
        period_days = {
            "24h": 1,
            "7d": 7,
            "30d": 30,
            "3m": 90,
            "6m": 180,
            "1y": 365,
        }
        days = period_days.get(period, 7)

        end_date = timezone.now()
        start_date = end_date - timedelta(days=days)

        # MEASUREMENTS FOR SELECTED PERIOD
        measurements = Measurement.objects.filter(timestamp__gte=start_date, timestamp__lte=end_date)

        total_rooms = Room.objects.count()

        total_devices = Device.objects.count()

        # Energy comes from the cumulative counter, in Wh.
        total_consumption = sum(
            counter_energy(measurements, start_date).values()
        ) / 1000.0

        average_consumption = (
            total_consumption / total_devices
            if total_devices > 0
            else 0
        )

        on_devices = Device.objects.filter(last_operating_state="on").count()

        # Mean of each reporting device's mean power, so devices that report
        # more often do not dominate the average.
        device_power = [
            row["average"]
            for row in measurements
            .values("device_id")
            .annotate(average=Avg("power"))
            if row["average"] is not None
        ]

        average_power = (
            sum(device_power) / len(device_power)
            if device_power
            else 0
        )

        # Progressive STEG tariff, month by month, so the cost stays exact
        # even when the period spans several months.
        total_cost = sum(
            _monthly_costs(measurements, start_date).values()
        )

        data = {
            "period": period,
            "startDate": start_date,
            "endDate": end_date,

            "totalRooms": total_rooms,
            "totalDevices": total_devices,
            "totalConsumption": round(total_consumption,2),
            "averageConsumption": round(average_consumption,2),
            "activeDevices": on_devices,
            "averagePower": round(average_power,2),
            "totalCost": round(total_cost,2),
        }


        return Response(data,status=status.HTTP_200_OK)




class ConsumptionAnalyticsAPIView(APIView):

    PERIOD_CONFIG = {
        "24h": {
            "days": 1,
            "truncation": "hour",
        },
        "7d": {
            "days": 7,
            "truncation": "day",
        },
        "30d": {
            "days": 30,
            "truncation": "day",
        },
        "3m": {
            "days": 90,
            "truncation": "week",
        },
        "6m": {
            "days": 180,
            "truncation": "month",
        },
        "1y": {
            "days": 365,
            "truncation": "month",
        },
    }

    TRUNC_FUNCTIONS = {
        "hour": TruncHour,
        "day": TruncDay,
        "week": TruncWeek,
        "month": TruncMonth,
    }

    def get(self, request):

        period = request.query_params.get("period", "7d")
        metric = request.query_params.get("metric", "energy")

        #verify
        if (period not in self.PERIOD_CONFIG) or (metric not in ["energy", "power", "price"]):
            return Response(status=status.HTTP_400_BAD_REQUEST)

        config = self.PERIOD_CONFIG[period]


        end_date = timezone.now()
        start_date = end_date - timedelta(days=config["days"])

        measurements = Measurement.objects.filter(timestamp__gte=start_date,timestamp__lte=end_date)

        TruncFunction = self.TRUNC_FUNCTIONS[config["truncation"]]

        measurements = (measurements.annotate(period=TruncFunction("timestamp")))

        # Select metric aggregation
        if metric == "energy":
            energies = counter_energy(
                measurements,
                start_date,
                bucket=TruncFunction("timestamp"),
            )

            data = [
                {
                    "period": period_date,
                    "value": energy / 1000.0,
                }
                for (period_date,), energy in energies.items()
            ]

            data.sort(key=lambda item: item["period"])

        elif metric == "power":
            data = list(
                measurements
                .values("period")
                .annotate(
                    value=Avg("power") / 1000.0
                )
                .order_by("period")
            )

        else:
            # Progressive tariff: walk the buckets in chronological order and
            # bill each kWh slice with the tranche reached inside its month.
            energies = counter_energy(
                measurements,
                start_date,
                bucket=TruncFunction("timestamp"),
            )

            data = [
                {
                    "period": period_date,
                    "energy": energy / 1000.0,
                }
                for (period_date,), energy in energies.items()
            ]

            data.sort(key=lambda item: item["period"])

            priors = _energy_before_window(
                start_date,
                [item["period"] for item in data if item["period"] is not None],
            )

            running = dict(priors)

            for item in data:

                energy_kwh = item.pop("energy")
                key = month_key(item["period"])

                item["value"] = progressive_cost(
                    energy_kwh,
                    running.get(key, 0.0),
                )

                running[key] = running.get(key, 0.0) + energy_kwh

        # -------------------------
        # Format response
        # -------------------------

        response_data = []

        for item in data:

            period_date = item["period"]

            if config["truncation"] == "hour":
                label = period_date.strftime("%H:%M")

            elif config["truncation"] == "day":
                label = period_date.strftime("%b %d")

            elif config["truncation"] == "week":
                label = period_date.strftime("%b %d")

            elif config["truncation"] == "month":
                label = period_date.strftime("%b")

            else:
                label = str(period_date)

            response_data.append(
                {
                    "date": label,
                    "value": round(
                        float(item["value"] or 0),
                        3 if metric == "price" else 2,
                    ),
                }
            )

        # -------------------------
        # Final response
        # -------------------------

        units = {
            "energy": "kWh",
            "power": "kW",
            "price": "DT",
        }

        return Response(
            {
                "period": period,
                "metric": metric,
                "unit": units[metric],
                "data": response_data,
            },
            status=status.HTTP_200_OK,
        )


class TopDevicesAnalyticsAPIView(APIView):

    PERIOD_DAYS = {
        "24h": 1,
        "7d": 7,
        "30d": 30,
        "3m": 90,
        "6m": 180,
        "1y": 365,
    }

    def get(self, request):

        period = request.query_params.get("period", "7d")
        metric = request.query_params.get("metric", "energy")
        #verify
        if period not in self.PERIOD_DAYS:
            return Response(
                {"error": "Invalid period"},
                status=status.HTTP_400_BAD_REQUEST
            )
        if metric not in ["energy", "power", "price"]:
            return Response(
                {"error": "Invalid metric"},
                status=status.HTTP_400_BAD_REQUEST
            )
        #------------

        end_date = timezone.now()
        start_date = end_date - timedelta(days=self.PERIOD_DAYS[period])

        measurements = Measurement.objects.filter(timestamp__gte=start_date,timestamp__lte=end_date)

        if metric == "energy":
            totals = counter_energy(
                measurements,
                start_date,
                group_fields=("device__id", "device__name"),
            )

            data = [
                {
                    "id": device_id,
                    "name": name,
                    "value": energy / 1000.0,
                }
                for (device_id, name), energy in totals.items()
            ]
            unit = "kWh"

        elif metric == "price":
            # Cost is progressive and household-wide, so each device gets its
            # monthly kWh share at that month's average TND/kWh price.
            rates = _monthly_rates(measurements, start_date)

            totals = counter_energy(
                measurements,
                start_date,
                bucket=TruncMonth("timestamp"),
                group_fields=("device__id", "device__name"),
            )

            grouped = {}

            for (device_id, name, month), energy in totals.items():
                entry = grouped.setdefault(
                    device_id,
                    {
                        "id": device_id,
                        "name": name,
                        "value": 0.0,
                    },
                )
                entry["value"] += (
                    energy / 1000.0
                ) * rates.get(month_key(month), 0.0)

            data = list(grouped.values())

            unit = "DT"

        else:
            rows = (
                measurements
                .values(
                    "device__id",
                    "device__name",
                )
                .annotate(
                    value=Avg("power") / 1000.0
                )
            )

            data = [
                {
                    "id": row["device__id"],
                    "name": row["device__name"],
                    "value": row["value"] or 0.0,
                }
                for row in rows
            ]

            unit = "kW"

        data = sorted(
            data,
            key=lambda entry: entry["value"],
            reverse=True,
        )[:5]

        response_data = []

        for item in data:
            response_data.append({
                "id": item["id"],
                "name": item["name"],
                "consumption": round(
                    float(item["value"] or 0),
                    3 if metric == "price" else 2,
                ),
            })

        return Response({
            "period": period,
            "metric": metric,
            "unit": unit,
            "data": response_data,
        })


class TopRoomsAnalyticsAPIView(APIView):

    PERIOD_DAYS = {
        "24h": 1,
        "7d": 7,
        "30d": 30,
        "3m": 90,
        "6m": 180,
        "1y": 365,
    }

    def get(self, request):

        period = request.query_params.get("period", "7d")
        metric = request.query_params.get("metric", "energy")
        #verify
        if period not in self.PERIOD_DAYS:
            return Response(
                {"error": "Invalid period"},
                status=status.HTTP_400_BAD_REQUEST
            )
        if metric not in ["energy", "power", "price"]:
            return Response(
                {"error": "Invalid metric"},
                status=status.HTTP_400_BAD_REQUEST
            )
        #-----------------

        end_date = timezone.now()
        start_date = end_date - timedelta(days=self.PERIOD_DAYS[period])

        measurements = Measurement.objects.filter(timestamp__gte=start_date,timestamp__lte=end_date)

        if metric == "energy":
            totals = counter_energy(
                measurements,
                start_date,
                group_fields=("device__room__id", "device__room__name"),
            )

            data = [
                {
                    "id": room_id,
                    "name": name,
                    "value": energy / 1000.0,
                }
                for (room_id, name), energy in totals.items()
            ]
            unit = "kWh"

        elif metric == "price":
            rates = _monthly_rates(measurements, start_date)

            totals = counter_energy(
                measurements,
                start_date,
                bucket=TruncMonth("timestamp"),
                group_fields=("device__room__id", "device__room__name"),
            )

            grouped = {}

            for (room_id, name, month), energy in totals.items():
                entry = grouped.setdefault(
                    room_id,
                    {
                        "id": room_id,
                        "name": name,
                        "value": 0.0,
                    },
                )
                entry["value"] += (
                    energy / 1000.0
                ) * rates.get(month_key(month), 0.0)

            data = list(grouped.values())

            unit = "DT"

        else:
            rows = (
                measurements
                .values(
                    "device__room__id",
                    "device__room__name",
                )
                .annotate(
                    value=Avg("power") / 1000.0
                )
            )

            data = [
                {
                    "id": row["device__room__id"],
                    "name": row["device__room__name"],
                    "value": row["value"] or 0.0,
                }
                for row in rows
            ]
            unit = "kW"

        data = sorted(
            data,
            key=lambda entry: entry["value"],
            reverse=True,
        )[:5]

        response_data = []

        for item in data:

            response_data.append({
                "id": item["id"],
                "name": item["name"],
                "consumption": round(
                    float(item["value"] or 0),
                    3 if metric == "price" else 2,
                ),
            })

        return Response({
            "period": period,
            "metric": metric,
            "unit": unit,
            "data": response_data,
        })



class RoomDistributionAnalyticsAPIView(APIView):

    PERIOD_DAYS = {
        "24h": 1,
        "7d": 7,
        "30d": 30,
        "3m": 90,
        "6m": 180,
        "1y": 365,
    }

    def get(self, request):

        period = request.query_params.get("period", "7d")
        metric = request.query_params.get("metric", "energy")
        #verify
        if period not in self.PERIOD_DAYS:
            return Response(
                {"error": "Invalid period"},
                status=status.HTTP_400_BAD_REQUEST
            )
        if metric not in ["energy", "power", "price"]:
            return Response(
                {"error": "Invalid metric"},
                status=status.HTTP_400_BAD_REQUEST
            )
        #----------------------------
        end_date = timezone.now()
        start_date = end_date - timedelta(days=self.PERIOD_DAYS[period])

        measurements = Measurement.objects.filter(timestamp__gte=start_date,timestamp__lte=end_date)

        if metric == "energy":
            totals = counter_energy(
                measurements,
                start_date,
                group_fields=("device__room__id", "device__room__name"),
            )

            data = [
                {
                    "id": room_id,
                    "name": name,
                    "value": energy / 1000.0,
                }
                for (room_id, name), energy in totals.items()
            ]
            unit = "kWh"

        elif metric == "price":
            rates = _monthly_rates(measurements, start_date)

            totals = counter_energy(
                measurements,
                start_date,
                bucket=TruncMonth("timestamp"),
                group_fields=("device__room__id", "device__room__name"),
            )

            grouped = {}

            for (room_id, name, month), energy in totals.items():
                entry = grouped.setdefault(
                    room_id,
                    {
                        "id": room_id,
                        "name": name,
                        "value": 0.0,
                    },
                )
                entry["value"] += (
                    energy / 1000.0
                ) * rates.get(month_key(month), 0.0)

            data = list(grouped.values())

            unit = "DT"

        else:
            rows = (
                measurements
                .values(
                    "device__room__id",
                    "device__room__name",
                )
                .annotate(
                    value=Avg("power") / 1000.0
                )
            )

            data = [
                {
                    "id": row["device__room__id"],
                    "name": row["device__room__name"],
                    "value": row["value"] or 0.0,
                }
                for row in rows
            ]

            unit = "kW"

        data = sorted(
            data,
            key=lambda entry: entry["value"],
            reverse=True,
        )

        response_data = []

        colors = [
            "var(--chart-blue)",
            "var(--online-color)",
            "var(--chart-orange)",
            "var(--chart-purple)",
            "var(--chart-red)",
            "var(--secondary-dark)",
            "var(--chart-pink)",
            "var(--chart-lime)",
            "var(--chart-deep-orange)",
            "var(--chart-indigo)",
        ]

        for index, item in enumerate(data):

            response_data.append({
                "id": item["id"],
                "name": item["name"],
                "consumption": round(
                    float(item["value"] or 0),
                    3 if metric == "price" else 2,
                ),
                "color": colors[index % len(colors)],
            })

        return Response({
            "period": period,
            "metric": metric,
            "unit": unit,
            "data": response_data,
        })

class EnvironmentAPIView(APIView):

    def get(self, request):

        latitude = 36.8065
        longitude = 10.1815

        try:
            response = requests.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": latitude,
                    "longitude": longitude,

                    "current": (
                        "temperature_2m,"
                        "relative_humidity_2m,"
                        "apparent_temperature,"
                        "weather_code,"
                        "wind_speed_10m"
                    ),

                    "hourly": (
                        "temperature_2m,"
                        "weather_code"
                    ),

                    "forecast_hours": 6,

                    "timezone": "Africa/Tunis",
                },
                timeout=10,
            )

            response.raise_for_status()

            data = response.json()

            current = data["current"]

            weather_codes = {
                0: "Clear",
                1: "Mainly clear",
                2: "Partly cloudy",
                3: "Overcast",
                45: "Fog",
                48: "Rime fog",
                51: "Light drizzle",
                53: "Drizzle",
                55: "Heavy drizzle",
                61: "Light rain",
                63: "Rain",
                65: "Heavy rain",
                71: "Light snow",
                73: "Snow",
                75: "Heavy snow",
                80: "Rain showers",
                81: "Rain showers",
                82: "Heavy rain showers",
                95: "Thunderstorm",
                96: "Thunderstorm with hail",
                99: "Thunderstorm with heavy hail",
            }

            # =================================
            # Next 5 hours
            # =================================

            hourly = data.get("hourly", {})

            hourly_times = hourly.get("time", [])
            hourly_temperatures = hourly.get(
                "temperature_2m",
                []
            )
            hourly_codes = hourly.get(
                "weather_code",
                []
            )

            next_hours = []

            for i in range(min(5, len(hourly_times))):

                next_hours.append(
                    {
                        "time": hourly_times[i],
                        "temperature": hourly_temperatures[i],
                        "weather_code": hourly_codes[i],
                        "condition": weather_codes.get(
                            hourly_codes[i],
                            "Unknown",
                        ),
                    }
                )

            return Response(
                {
                    "location": "Tunis",

                    "temperature": current.get(
                        "temperature_2m"
                    ),

                    "feels_like": current.get(
                        "apparent_temperature"
                    ),

                    "humidity": current.get(
                        "relative_humidity_2m"
                    ),

                    "condition": weather_codes.get(
                        current.get("weather_code"),
                        "Unknown",
                    ),

                    "wind": current.get(
                        "wind_speed_10m"
                    ),

                    "updated_at": current.get("time"),

                    "next_hours": next_hours,
                },

                status=status.HTTP_200_OK,
            )

        except requests.RequestException as error:

            print(
                "OPEN METEO ERROR:",
                error
            )

            return Response(
                {
                    "detail": "Unable to retrieve weather data.",
                    "error": str(error),
                },

                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        except Exception as error:

            print(
                "ENVIRONMENT API ERROR:",
                error
            )

            return Response(
                {
                    "detail": "Environment API error.",
                    "error": str(error),
                },

                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )