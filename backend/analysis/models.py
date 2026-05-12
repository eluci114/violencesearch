from django.db import models
from videos.models import Video

class SuspiciousEvent(models.Model):
    video = models.ForeignKey(Video, on_delete=models.CASCADE, related_name='events')
    start_time = models.FloatField()
    end_time = models.FloatField()
    duration = models.FloatField(default=0)
    risk_score = models.FloatField()
    peak_time = models.FloatField(default=0)
    peak_score = models.FloatField(default=0)
    label = models.CharField(max_length=100, blank=True, default='violence')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'{self.video.title} / {self.start_time:.1f}-{self.end_time:.1f}'