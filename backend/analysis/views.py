from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response

from videos.models import Video
from .models import SuspiciousEvent
from .serializers import SuspiciousEventSerializer
from ai.interface import analyze_video


class SuspiciousEventListView(generics.ListAPIView):
    serializer_class = SuspiciousEventSerializer

    def get_queryset(self):
        video_id = self.kwargs['video_id']
        return SuspiciousEvent.objects.filter(video_id=video_id).order_by('start_time')


class RunAnalysisView(APIView):
    DANGER_THRESHOLD = 0.7

    def post(self, request, video_id):
        try:
            video = Video.objects.get(pk=video_id)
        except Video.DoesNotExist:
            return Response(
                {'error': 'Video not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        try:
            # 분석 시작 상태 저장
            video.status = 'processing'
            video.save(update_fields=['status'])

            # AI 분석 실행
            result = analyze_video(video.video_file.path)

            if not result.get("success", False):
                video.status = 'failed'
                video.save(update_fields=['status'])

                return Response(
                    {'error': result.get("error", "Unknown analysis error")},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR
                )

            # 기존 이벤트 삭제
            SuspiciousEvent.objects.filter(video=video).delete()

            max_risk_score = float(result.get("max_risk_score", 0.0))
            raw_events = result.get("events", [])

            created_events = []

            for e in raw_events:
                start_time = float(e.get("start", 0.0))
                end_time = float(e.get("end", start_time))
                duration = float(e.get("duration", max(0.0, end_time - start_time)))

                # score / peak_score 둘 중 들어오는 값에 대응
                risk_score = float(e.get("peak_score", e.get("score", 0.0)))

                # peak_time / peak_start 둘 중 들어오는 값에 대응
                peak_time = float(e.get("peak_time", e.get("peak_start", start_time)))
                peak_score = float(e.get("peak_score", risk_score))

                label = e.get("label", "violence")

                event = SuspiciousEvent.objects.create(
                    video=video,
                    start_time=start_time,
                    end_time=end_time,
                    duration=duration,
                    risk_score=risk_score,
                    peak_time=peak_time,
                    peak_score=peak_score,
                    label=label,
                )
                created_events.append(event)

            # 영상 요약 정보 저장
            video.status = 'done'
            video.max_risk_score = max_risk_score
            video.is_dangerous = max_risk_score >= self.DANGER_THRESHOLD
            video.save(update_fields=['status', 'max_risk_score', 'is_dangerous'])

            saved_events = SuspiciousEvent.objects.filter(video=video).order_by('start_time')
            serializer = SuspiciousEventSerializer(saved_events, many=True)

            return Response(
                {
                    'message': 'analysis completed',
                    'video_id': video.id,
                    'event_count': saved_events.count(),
                    'max_risk_score': max_risk_score,
                    'is_dangerous': video.is_dangerous,
                    'events': serializer.data
                },
                status=status.HTTP_200_OK
            )

        except Exception as e:
            video.status = 'failed'
            video.save(update_fields=['status'])

            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )