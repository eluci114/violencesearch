from rest_framework import serializers
from .models import SuspiciousEvent


class SuspiciousEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = SuspiciousEvent
        fields = [
            'id',
            'start_time',
            'end_time',
            'duration',
            'risk_score',
            'peak_time',
            'peak_score',
            'label',
            'created_at',
        ]