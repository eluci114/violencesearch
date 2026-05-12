from django.urls import path
from .views import VideoListCreateView, VideoDetailView, video_report

urlpatterns = [
    path('', VideoListCreateView.as_view(), name='video-list-create'),
    path('<int:pk>/', VideoDetailView.as_view(), name='video-detail'),
    path('<int:video_id>/report/', video_report, name='video-report'),
]