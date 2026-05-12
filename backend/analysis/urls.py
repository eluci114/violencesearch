from django.urls import path
from .views import SuspiciousEventListView, RunAnalysisView

urlpatterns = [
    path('video/<int:video_id>/', SuspiciousEventListView.as_view(), name='event-list-by-video'),
    path('run/<int:video_id>/', RunAnalysisView.as_view(), name='run-analysis'),
]