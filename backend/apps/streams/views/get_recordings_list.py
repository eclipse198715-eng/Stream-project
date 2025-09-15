from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from django.shortcuts import get_object_or_404
from django.db.models import Sum
from django.utils import timezone

from ..models import Stream, Recording
from ..serializers.get_recordings_list import StreamRecordingsListSerializer


@method_decorator(csrf_exempt, name='dispatch')
class GetStreamRecordingsView(APIView):
    """
    Получение списка записей для конкретного стрима.
    """
    
    def get(self, request, stream_key):
        """
        Возвращает список записей для указанного стрима.
        
        Args:
            stream_key (str): Ключ стрима
            
        Returns:
            JSON со списком записей стрима
        """
        # Получаем стрим или 404
        stream = get_object_or_404(Stream, stream_key=stream_key)
        
        # Получаем все записи для этого стрима (и ready и processing)
        recordings = Recording.objects.filter(
            stream=stream,
            status__in=['ready', 'processing']
        ).order_by('part_number')
        
        # Обновляем длительность активных записей
        for recording in recordings:
            if recording.status == 'processing' and recording.started_at and not recording.ended_at:
                # Вычисляем текущую длительность для активных записей
                current_duration = int((timezone.now() - recording.started_at).total_seconds())
                recording.duration = current_duration
                recording.save(update_fields=['duration'])
        
        # Вычисляем общую длительность
        total_duration = recordings.aggregate(
            total=Sum('duration')
        )['total'] or 0
        
        # Формируем данные для сериализатора
        data = {
            'stream_key': stream.stream_key,
            'stream_name': stream.name,
            'total_recordings': recordings.count(),
            'total_duration': total_duration,
            'recordings': recordings
        }
        
        # Сериализуем данные
        serializer = StreamRecordingsListSerializer(data)
        
        return Response(serializer.data, status=status.HTTP_200_OK)


@method_decorator(csrf_exempt, name='dispatch')
class GetAllRecordingsView(APIView):
    """
    Получение списка всех записей (с пагинацией).
    """
    
    def get(self, request):
        """
        Возвращает список всех записей (готовых и активных).
        
        Query params:
            page (int): Номер страницы (по умолчанию 1)
            limit (int): Количество записей на странице (по умолчанию 20)
            
        Returns:
            JSON со списком всех записей
        """
        # Получаем параметры пагинации
        page = int(request.GET.get('page', 1))
        limit = int(request.GET.get('limit', 20))
        offset = (page - 1) * limit
        
        # Получаем записи (и ready и processing)
        recordings = Recording.objects.filter(
            status__in=['ready', 'processing']
        ).select_related('stream').order_by('-created_at')[offset:offset + limit]
        
        # Обновляем длительность активных записей
        for recording in recordings:
            if recording.status == 'processing' and recording.started_at and not recording.ended_at:
                current_duration = int((timezone.now() - recording.started_at).total_seconds())
                recording.duration = current_duration
                recording.save(update_fields=['duration'])
        
        # Получаем общее количество
        total_count = Recording.objects.filter(status__in=['ready', 'processing']).count()
        
        # Вычисляем общую длительность
        total_duration = Recording.objects.filter(
            status__in=['ready', 'processing']
        ).aggregate(total=Sum('duration'))['total'] or 0
        
        # Формируем данные для сериализатора
        data = {
            'stream_key': '',  # Для всех стримов
            'stream_name': 'Все записи',
            'total_recordings': total_count,
            'total_duration': total_duration,
            'recordings': recordings
        }
        
        # Сериализуем данные
        serializer = StreamRecordingsListSerializer(data)
        response_data = serializer.data
        
        # Добавляем информацию о пагинации
        response_data['pagination'] = {
            'page': page,
            'limit': limit,
            'total_pages': (total_count + limit - 1) // limit,
            'total_count': total_count,
            'has_next': offset + limit < total_count,
            'has_previous': page > 1
        }
        
        return Response(response_data, status=status.HTTP_200_OK) 