"""Views для получения кадров записи."""

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.shortcuts import get_object_or_404
import logging

from ..models import Recording, RecordingFrame
from ..serializers.get_stream_recordings import (
    RecordingFrameSerializer,
    GetRecordingFramesQuerySerializer
)

logger = logging.getLogger(__name__)


class GetRecordingFramesView(APIView):
    """API для получения кадров записи для покадрового просмотра."""
    
    def get(self, request, recording_id):
        """Получить кадры записи."""
        try:
            # Валидируем query параметры
            query_serializer = GetRecordingFramesQuerySerializer(
                data=request.query_params
            )
            if not query_serializer.is_valid():
                return Response(
                    query_serializer.errors,
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            query_data = query_serializer.validated_data
            start_time = query_data['start_time']
            end_time = query_data.get('end_time')
            frame_rate = query_data['frame_rate']
            
            # Проверяем существование записи
            recording = get_object_or_404(Recording, id=recording_id)
            
            # Если end_time не указано, используем длительность записи
            if end_time is None:
                end_time = recording.duration
            
            # Получаем кадры в указанном диапазоне времени
            frames_queryset = RecordingFrame.objects.filter(
                recording=recording,
                timestamp__gte=start_time,
                timestamp__lte=end_time
            ).order_by('frame_number')
            
            # Если указан frame_rate > 1, берем каждый N-й кадр
            if frame_rate > 1 and recording.fps:
                step = recording.fps // frame_rate
                if step > 1:
                    frame_numbers = [
                        frame.frame_number for frame in frames_queryset 
                        if frame.frame_number % step == 0
                    ]
                    frames_queryset = frames_queryset.filter(
                        frame_number__in=frame_numbers
                    )
            
            # Ограничиваем количество кадров для производительности
            frames_queryset = frames_queryset[:200]
            
            # Если кадров нет, генерируем их автоматически
            if not frames_queryset.exists():
                logger.info(f"Кадры для записи {recording_id} не найдены, генерируем")
                self._generate_frames_if_needed(recording, start_time, end_time, frame_rate)
                
                # Повторно получаем кадры
                frames_queryset = RecordingFrame.objects.filter(
                    recording=recording,
                    timestamp__gte=start_time,
                    timestamp__lte=end_time
                ).order_by('frame_number')[:200]
            
            # Сериализуем результат
            serializer = RecordingFrameSerializer(frames_queryset, many=True)
            
            logger.info(f"Возвращено {frames_queryset.count()} кадров для записи {recording_id}")
            return Response(serializer.data, status=status.HTTP_200_OK)
            
        except Exception as e:
            logger.error(f"Ошибка получения кадров записи {recording_id}: {e}")
            return Response(
                {'error': 'Ошибка получения кадров записи'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    def _generate_frames_if_needed(self, recording, start_time, end_time, frame_rate):
        """Генерирует кадры если их нет."""
        try:
            from ..utils.services import RecordingService
            
            recording_service = RecordingService()
            recording_service.generate_frame_thumbnails(recording, frame_rate)
            
        except Exception as e:
            logger.error(f"Ошибка генерации кадров для записи {recording.id}: {e}")
