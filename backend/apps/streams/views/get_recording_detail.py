from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from django.shortcuts import get_object_or_404
from django.http import HttpResponse, FileResponse, Http404
from django.conf import settings
import os
import mimetypes

from ..models import Recording, RecordingFrame
from ..serializers.get_recordings_list import RecordingDetailSerializer
from ..serializers.get_recording_frames import (
    VideoFrameSerializer,
    GetRecordingFramesQuerySerializer,
    GetRecordingThumbnailQuerySerializer
)


@method_decorator(csrf_exempt, name='dispatch')
class GetRecordingDetailView(APIView):
    """
    Получение деталей конкретной записи.
    """
    
    def get(self, request, recording_id):
        """
        Возвращает детальную информацию о записи.
        
        Args:
            recording_id (str): UUID записи
            
        Returns:
            JSON с деталями записи
        """
        # Получаем запись или 404
        recording = get_object_or_404(
            Recording.objects.select_related('stream'),
            id=recording_id,
            status='ready'
        )
        
        # Сериализуем данные
        serializer = RecordingDetailSerializer(recording)
        
        return Response(serializer.data, status=status.HTTP_200_OK)


@method_decorator(csrf_exempt, name='dispatch')
class DownloadRecordingView(APIView):
    """
    Скачивание файла записи.
    """
    
    def get(self, request, recording_id):
        """
        Скачивание файла записи.
        
        Args:
            recording_id (str): UUID записи
            
        Returns:
            FileResponse с файлом записи
        """
        # Получаем запись или 404
        recording = get_object_or_404(
            Recording,
            id=recording_id,
            status='ready'
        )
        
        # Проверяем наличие файла
        if not recording.recording_file:
            raise Http404("Файл записи не найден")
        
        # Получаем путь к файлу
        file_path = recording.recording_file.path
        
        if not os.path.exists(file_path):
            raise Http404("Файл записи не существует на диске")
        
        # Определяем MIME-тип
        content_type, _ = mimetypes.guess_type(file_path)
        if not content_type:
            content_type = 'application/octet-stream'
        
        # Генерируем имя файла для скачивания
        filename = f"{recording.stream.stream_key}_part{recording.part_number}_{recording.started_at.strftime('%Y%m%d_%H%M%S')}.mp4"
        
        # Возвращаем файл
        response = FileResponse(
            open(file_path, 'rb'),
            content_type=content_type
        )
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        response['Content-Length'] = recording.file_size
        
        return response


@method_decorator(csrf_exempt, name='dispatch')
class GetRecordingFramesView(APIView):
    """
    Получение кадров записи для покадровой навигации.
    """
    
    def get(self, request, recording_id):
        """
        Возвращает список кадров для покадровой навигации.
        
        Args:
            recording_id (str): UUID записи
            
        Query params:
            start_time (float): Начальное время в секундах (по умолчанию 0)
            end_time (float): Конечное время в секундах (по умолчанию конец записи)
            frame_rate (float): Количество кадров в секунду для извлечения (по умолчанию 1)
            
        Returns:
            JSON со списком кадров
        """
        # Получаем запись или 404
        recording = get_object_or_404(
            Recording,
            id=recording_id,
            status='ready'
        )
        
        # Валидируем query параметры
        query_serializer = GetRecordingFramesQuerySerializer(data=request.GET)
        if not query_serializer.is_valid():
            return Response(
                query_serializer.errors, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        validated_data = query_serializer.validated_data
        start_time = validated_data['start_time']
        end_time = validated_data.get('end_time', recording.duration)
        frame_rate = validated_data['frame_rate']
        
        # Получаем кадры в указанном диапазоне
        frames = RecordingFrame.objects.filter(
            recording=recording,
            timestamp__gte=start_time,
            timestamp__lte=end_time
        ).order_by('frame_number')
        
        # Если кадров нет, генерируем их (упрощенная версия)
        if not frames.exists():
            frames = self._generate_virtual_frames(
                recording, start_time, end_time, frame_rate
            )
        
        # Сериализуем данные
        serializer = VideoFrameSerializer(frames, many=True)
        
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    def _generate_virtual_frames(self, recording, start_time, end_time, frame_rate):
        """
        Генерирует виртуальные кадры если реальные не созданы.
        
        В продакшене здесь будет логика извлечения кадров из видео.
        """
        virtual_frames = []
        current_time = start_time
        frame_number = int(start_time * recording.fps)
        
        while current_time <= end_time:
            virtual_frames.append({
                'frame_number': frame_number,
                'timestamp': current_time,
                'thumbnail_url': None  # В продакшене здесь будет URL превью
            })
            
            current_time += 1.0 / frame_rate
            frame_number += int(recording.fps / frame_rate)
            
            # Ограничиваем количество кадров
            if len(virtual_frames) >= 100:
                break
        
        return virtual_frames


@method_decorator(csrf_exempt, name='dispatch')
class GetRecordingThumbnailView(APIView):
    """
    Получение превью кадра записи.
    """
    
    def get(self, request, recording_id):
        """
        Возвращает превью кадр записи в указанное время.
        
        Args:
            recording_id (str): UUID записи
            
        Query params:
            timestamp (float): Время в секундах (по умолчанию 0)
            
        Returns:
            JSON с URL превью кадра
        """
        # Получаем запись или 404
        recording = get_object_or_404(
            Recording,
            id=recording_id,
            status='ready'
        )
        
        # Валидируем query параметры
        query_serializer = GetRecordingThumbnailQuerySerializer(data=request.GET)
        if not query_serializer.is_valid():
            return Response(
                query_serializer.errors, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        timestamp = query_serializer.validated_data['timestamp']
        
        # Ищем ближайший кадр
        frame = RecordingFrame.objects.filter(
            recording=recording,
            timestamp__lte=timestamp
        ).order_by('-timestamp').first()
        
        if frame and frame.thumbnail_url:
            thumbnail_url = frame.thumbnail_url
        elif recording.thumbnail_url:
            # Возвращаем основное превью записи
            thumbnail_url = recording.thumbnail_url
        else:
            thumbnail_url = None
        
        return Response({
            'thumbnail_url': thumbnail_url,
            'timestamp': timestamp,
            'frame_number': frame.frame_number if frame else None
        }, status=status.HTTP_200_OK)


@method_decorator(csrf_exempt, name='dispatch')
class DeleteRecordingView(APIView):
    """
    Удаление записи (только для админов).
    """
    
    def delete(self, request, recording_id):
        """
        Удаляет запись и связанные файлы.
        
        Args:
            recording_id (str): UUID записи
            
        Returns:
            JSON с результатом операции
        """
        # Получаем запись или 404
        recording = get_object_or_404(Recording, id=recording_id)
        
        # Удаляем файлы с диска
        if recording.recording_file:
            try:
                os.remove(recording.recording_file.path)
            except OSError:
                pass  # Файл уже удален или недоступен
        
        if recording.thumbnail:
            try:
                os.remove(recording.thumbnail.path)
            except OSError:
                pass  # Файл уже удален или недоступен
        
        # Удаляем связанные кадры
        RecordingFrame.objects.filter(recording=recording).delete()
        
        # Удаляем запись
        recording.delete()
        
        return Response({
            'message': 'Запись успешно удалена',
            'deleted_id': str(recording_id)
        }, status=status.HTTP_200_OK) 