from rest_framework import serializers
from .models import Video


class VideoSerializer(serializers.ModelSerializer):
    event_count = serializers.SerializerMethodField()

    class Meta:
        model = Video
        fields = [
            'id',
            'title',
            'video_file',
            'preview_file',
            'uploaded_at',
            'status',
            'duration',
            'max_risk_score',
            'is_dangerous',
            'event_count',
        ]

    def get_event_count(self, obj):
        return obj.events.count()