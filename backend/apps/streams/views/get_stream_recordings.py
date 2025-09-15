"""Views для получения записей стрима."""

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.shortcuts import get_object_or_404
from django.db.models import Sum
import logging

from ..models import Stream, Recording
from ..serializers.get_stream_recordings import (
    StreamRecordingsListSerializer,
    StreamRecordingSerializer
)

logger = logging.getLogger(__name__)


class GetStreamRecordingsView(APIView):
    """API для получения списка записей конкретного стрима."""
    
    def get(self, request, stream_key):
        """Получить все записи для указанного стрима."""
        try:
            # Проверяем существование стрима
            stream = get_object_or_404(Stream, stream_key=stream_key)
            
            # Получаем все записи стрима, отсортированные по дате создания (новые сверху)
            recordings = Recording.objects.filter(
                stream=stream
            ).order_by('-created_at')
            
            # Вычисляем общую статистику
            total_duration = recordings.aggregate(
                total=Sum('duration')
            )['total'] or 0
            
            # Формируем ответ
            response_data = {
                'stream_key': stream.stream_key,
                'stream_name': stream.name,
                'total_recordings': recordings.count(),
                'total_duration': total_duration,
                'recordings': recordings
            }
            
            serializer = StreamRecordingsListSerializer(response_data)
            
            logger.info(f"Возвращено {recordings.count()} записей для стрима {stream_key}")
            return Response(serializer.data, status=status.HTTP_200_OK)
            
        except Exception as e:
            logger.error(f"Ошибка получения записей стрима {stream_key}: {e}")
            return Response(
                {'error': 'Ошибка получения записей стрима'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class GetAllRecordingsView(APIView):
    """API для получения всех записей (для админки)."""
    
    def get(self, request):
        """Получить все записи всех стримов."""
        try:
            # Параметры пагинации
            page = int(request.query_params.get('page', 1))
            limit = int(request.query_params.get('limit', 20))
            
            # Получаем все записи
            recordings = Recording.objects.select_related('stream').order_by(
                '-created_at'
            )
            
            # Пагинация
            offset = (page - 1) * limit
            recordings_page = recordings[offset:offset + limit]
            
            # Общая статистика
            total_recordings = recordings.count()
            total_duration = recordings.aggregate(
                total=Sum('duration')
            )['total'] or 0
            
            # Формируем ответ
            response_data = {
                'stream_key': '',
                'stream_name': 'Все записи',
                'total_recordings': total_recordings,
                'total_duration': total_duration,
                'recordings': recordings_page
            }
            
            serializer = StreamRecordingsListSerializer(response_data)
            
            logger.info(f"Возвращено {recordings_page.count()} записей из {total_recordings}")
            return Response(serializer.data, status=status.HTTP_200_OK)
            
        except Exception as e:
            logger.error(f"Ошибка получения всех записей: {e}")
            return Response(
                {'error': 'Ошибка получения записей'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
