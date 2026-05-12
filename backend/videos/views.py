from django.db.models import Q
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.decorators import api_view

from .models import Video
from .serializers import VideoSerializer
from .services import convert_video_to_mp4
from analysis.models import SuspiciousEvent
from analysis.serializers import SuspiciousEventSerializer


class VideoListCreateView(generics.ListCreateAPIView):
    serializer_class = VideoSerializer

    def get_queryset(self):
        queryset = Video.objects.all()

        q = self.request.GET.get('q', '').strip()
        video_status = self.request.GET.get('status', '').strip()
        is_dangerous = self.request.GET.get('is_dangerous', '').strip()
        ordering = self.request.GET.get('ordering', '-uploaded_at').strip()

        if q:
            queryset = queryset.filter(Q(title__icontains=q))

        if video_status:
            queryset = queryset.filter(status=video_status)

        if is_dangerous in ['true', 'false']:
            queryset = queryset.filter(is_dangerous=(is_dangerous == 'true'))

        allowed_ordering = {
            'uploaded_at': 'uploaded_at',
            '-uploaded_at': '-uploaded_at',
            'title': 'title',
            '-title': '-title',
            'max_risk_score': 'max_risk_score',
            '-max_risk_score': '-max_risk_score',
        }

        queryset = queryset.order_by(allowed_ordering.get(ordering, '-uploaded_at'))
        return queryset

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)

        return Response(
            {
                'count': queryset.count(),
                'results': serializer.data
            },
            status=status.HTTP_200_OK
        )

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        video = serializer.save()

        try:
            input_path = video.video_file.path
            print("원본 파일 경로:", input_path)

            preview_path = convert_video_to_mp4(input_path)
            print("변환된 preview 경로:", preview_path)

            # FileField에는 MEDIA_ROOT 기준 상대 경로가 들어가는 게 가장 안전함
            video.preview_file.name = preview_path
            video.save(update_fields=['preview_file'])

            print("✅ 변환 완료:", video.preview_file.name)

        except Exception as e:
            print("❌ 변환 실패:", e)
            import traceback
            traceback.print_exc()

        return Response(
            self.get_serializer(video).data,
            status=status.HTTP_201_CREATED
        )


class VideoDetailView(generics.RetrieveDestroyAPIView):
    queryset = Video.objects.all()
    serializer_class = VideoSerializer

    def perform_destroy(self, instance):
        # preview 파일 삭제
        if instance.preview_file:
            try:
                instance.preview_file.delete(save=False)
            except Exception as e:
                print("preview_file 삭제 실패:", e)

        # 원본 파일 삭제
        if instance.video_file:
            try:
                instance.video_file.delete(save=False)
            except Exception as e:
                print("video_file 삭제 실패:", e)

        # DB 레코드 삭제
        instance.delete()

@api_view(['GET'])
def video_report(request, video_id):
    try:
        video = Video.objects.get(id=video_id)
    except Video.DoesNotExist:
        return Response(
            {'detail': 'Video not found'},
            status=status.HTTP_404_NOT_FOUND
        )

    events = SuspiciousEvent.objects.filter(video=video).order_by('-risk_score', 'start_time')
    top_event = events.first()

    data = {
        'video': {
            'id': video.id,
            'title': video.title,
            'video_file': video.video_file.url if video.video_file else None,
            'preview_file': video.preview_file.url if video.preview_file else None,
            'uploaded_at': video.uploaded_at,
            'status': video.status,
            'duration': video.duration,
            'max_risk_score': video.max_risk_score,
            'is_dangerous': video.is_dangerous,
        },
        'summary': {
            'event_count': events.count(),
            'top_risk_score': video.max_risk_score,
            'verdict': '위험 감지' if video.is_dangerous else '위험 없음',
        },
        'top_event': {
            'start_time': top_event.start_time,
            'end_time': top_event.end_time,
            'duration': top_event.duration,
            'risk_score': top_event.risk_score,
            'peak_time': top_event.peak_time,
            'peak_score': top_event.peak_score,
            'label': top_event.label,
        } if top_event else None,
        'events': SuspiciousEventSerializer(events, many=True).data
    }

    return Response(data, status=status.HTTP_200_OK)