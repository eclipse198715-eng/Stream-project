"""View для получения детальной информации о стриме."""

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator

from ..models import Stream
from ..serializers.get_stream_detail import GetStreamDetailSerializer
from ..utils.services import get_stream_status_from_srs


@method_decorator(csrf_exempt, name='dispatch')
class GetStreamDetailView(APIView):
    """
    Получение детальной информации о стриме с real-time данными из SRS.
    """
    
    def get(self, request, stream_key):
        """
        Возвращает детальную информацию о стриме включая актуальный статус из SRS.
        
        Args:
            stream_key: Ключ стрима
            
        Returns:
            JSON с детальной информацией о стриме
        """
        # Получаем стрим из базы данных
        stream = get_object_or_404(Stream, stream_key=stream_key)
        
        # Получаем актуальный статус из SRS
        srs_status = get_stream_status_from_srs(stream_key)
        
        # Обновляем статус стрима в базе если изменился
        if stream.is_active != srs_status['is_active']:
            stream.is_active = srs_status['is_active']
            stream.save(update_fields=['is_active'])
        
        # Сериализуем базовые данные стрима
        serializer = GetStreamDetailSerializer(stream)
        stream_data = serializer.data
        
        # Добавляем real-time данные из SRS
        stream_data.update({
            'stream_url': srs_status.get('stream_url'),
            'rtmp_url': srs_status.get('rtmp_url'),
            'viewer_count': srs_status.get('viewer_count', 0),
            'bitrate': srs_status.get('bitrate', 0),
            'uptime': srs_status.get('uptime', 0),
            'is_active': srs_status['is_active'],
        })
        
        return Response(stream_data, status=status.HTTP_200_OK) 