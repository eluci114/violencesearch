from django.db import models

class Video(models.Model):
    STATUS_CHOICES = [
        ('uploaded', 'Uploaded'),
        ('processing', 'Processing'),
        ('done', 'Done'),
        ('failed', 'Failed'),
    ]

    title = models.CharField(max_length=255)
    video_file = models.FileField(upload_to='videos/')
    preview_file = models.FileField(upload_to='previews/', blank=True, null=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='uploaded')
    duration = models.FloatField(default=0)
    max_risk_score = models.FloatField(default=0.0)

    is_dangerous = models.BooleanField(default=False)

    def __str__(self):
        return self.title