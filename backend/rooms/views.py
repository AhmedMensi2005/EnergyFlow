from datetime import datetime, timezone as dt_timezone

from django.shortcuts import render
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework import status
from django.shortcuts import get_object_or_404
from django.db.models import Count

from analytics.energy import counter_energy
from devices.models import Measurement

from .models import Room
from .serializer import RoomSerializer


# No measurement can exist before this, so the cumulative counter starts here.
LIFETIME_START = datetime(1970, 1, 1, tzinfo=dt_timezone.utc)


class RoomListAPIView(APIView):

    ORDERING_FIELDS = [
        "id", "name", "area", "floor",
        "device_count", "consumption", "description",
    ]

    def get(self, request):
        search = request.query_params.get("search", "")
        ordering = request.query_params.get("ordering", "name")

        rooms = Room.objects.annotate(
            device_count=Count("devices", distinct=True),
        )

        if search:
            rooms = rooms.filter(name__icontains=search)

        rooms = list(rooms)

        # Lifetime consumption per room, in kWh, from the cumulative counter.
        energies = counter_energy(
            Measurement.objects.all(),
            LIFETIME_START,
            group_fields=("device__room__id",),
        )

        consumption = {
            room_id: energy / 1000.0
            for (room_id,), energy in energies.items()
        }

        for room in rooms:
            room.consumption = consumption.get(room.id, 0.0)

        ordering_field = ordering.lstrip("-")

        if ordering_field in self.ORDERING_FIELDS:
            rooms.sort(
                key=lambda room: (
                    getattr(room, ordering_field)
                    if getattr(room, ordering_field) is not None
                    else 0
                ),
                reverse=ordering.startswith("-"),
            )
        else:
            rooms.sort(key=lambda room: room.name)

        serializer = RoomSerializer(rooms, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


    def post(self, request):
        serializer = RoomSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    

#with id parametre
class RoomDetailAPIView(APIView):

    def get_object(self,id):
        return get_object_or_404(Room,id=id)
    
    def get(self,request,id):
        room = self.get_object(id)
        serializer = RoomSerializer(room)
        return Response(serializer.data)
    
    
    def put(self,request,id):
        room = self.get_object(id)
        serializer = RoomSerializer(room,data=request.data)
        
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    def delete(self, request, id):
        room = self.get_object(id)
        room.delete()
        return Response({"message":"Room deleted successfully"}, status=status.HTTP_204_NO_CONTENT)
