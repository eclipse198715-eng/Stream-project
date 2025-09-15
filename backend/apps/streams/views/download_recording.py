"""Views для скачивания записей."""

from django.http import HttpResponse, Http404, FileResponse
from django.shortcuts import get_object_or_404
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
import os
import logging
import mimetypes

from ..models import Recording

logger = logging.getLogger(__name__)


class DownloadRecordingView(APIView):
    """API для скачивания записи."""
    
    def get(self, request, recording_id):
        """Скачать файл записи."""
        try:
            # Проверяем существование записи
            recording = get_object_or_404(Recording, id=recording_id)
            
            # Проверяем статус записи
            if recording.status != 'ready':
                return Response(
                    {'error': f'Запись не готова для скачивания. Статус: {recording.get_status_display()}'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Проверяем наличие файла
            if not recording.recording_file:
                return Response(
                    {'error': 'Файл записи не найден'},
                    status=status.HTTP_404_NOT_FOUND
                )
            
            # Проверяем существование файла на диске
            if not os.path.exists(recording.recording_file.path):
                logger.error(f"Файл записи не существует: {recording.recording_file.path}")
                return Response(
                    {'error': 'Файл записи не найден на сервере'},
                    status=status.HTTP_404_NOT_FOUND
                )
            
            # Определяем MIME тип
            mime_type, _ = mimetypes.guess_type(recording.recording_file.path)
            if not mime_type:
                mime_type = 'application/octet-stream'
            
            # Формируем имя файла для скачивания
            filename = self._generate_download_filename(recording)
            
            logger.info(f"Начинается скачивание записи {recording_id}: {filename}")
            
            # Возвращаем файл
            try:
                response = FileResponse(
                    open(recording.recording_file.path, 'rb'),
                    content_type=mime_type,
                    as_attachment=True,
                    filename=filename
                )
                
                # Добавляем дополнительные заголовки
                response['Content-Length'] = recording.file_size
                response['Content-Disposition'] = f'attachment; filename="{filename}"'
                
                return response
                
            except IOError as e:
                logger.error(f"Ошибка чтения файла {recording.recording_file.path}: {e}")
                return Response(
                    {'error': 'Ошибка чтения файла'},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR
                )
            
        except Exception as e:
            logger.error(f"Ошибка скачивания записи {recording_id}: {e}")
            return Response(
                {'error': 'Ошибка скачивания записи'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    def _generate_download_filename(self, recording):
        """Генерирует имя файла для скачивания."""
        # Форматируем дату
        date_str = recording.started_at.strftime('%Y%m%d_%H%M%S')
        
        # Формируем имя файла
        if recording.total_parts > 1:
            filename = f"{recording.stream.name}_Part{recording.part_number}of{recording.total_parts}_{date_str}.mp4"
        else:
            filename = f"{recording.stream.name}_{date_str}.mp4"
        
        # Очищаем от недопустимых символов
        filename = self._sanitize_filename(filename)
        
        return filename
    
    def _sanitize_filename(self, filename):
        """Очищает имя файла от недопустимых символов."""
        import re
        
        # Заменяем недопустимые символы на подчеркивания
        filename = re.sub(r'[<>:"/\\|?*]', '_', filename)
        
        # Убираем множественные подчеркивания
        filename = re.sub(r'_+', '_', filename)
        
        # Убираем пробелы в начале и конце
        filename = filename.strip()
        
        return filename


class GetRecordingDownloadInfoView(APIView):
    """API для получения информации о скачивании записи."""
    
    def get(self, request, recording_id):
        """Получить информацию для скачивания записи."""
        try:
            recording = get_object_or_404(Recording, id=recording_id)
            
            if recording.status != 'ready':
                return Response(
                    {
                        'available': False,
                        'status': recording.status,
                        'message': f'Запись не готова для скачивания. Статус: {recording.get_status_display()}'
                    },
                    status=status.HTTP_200_OK
                )
            
            if not recording.recording_file or not os.path.exists(recording.recording_file.path):
                return Response(
                    {
                        'available': False,
                        'status': recording.status,
                        'message': 'Файл записи не найден'
                    },
                    status=status.HTTP_200_OK
                )
            
            # Генерируем имя файла для скачивания
            download_view = DownloadRecordingView()
            filename = download_view._generate_download_filename(recording)
            
            return Response(
                {
                    'available': True,
                    'status': recording.status,
                    'filename': filename,
                    'file_size': recording.file_size,
                    'download_url': recording.download_url,
                    'duration': recording.duration,
                    'resolution': recording.resolution,
                    'codec': recording.codec
                },
                status=status.HTTP_200_OK
            )
            
        except Exception as e:
            logger.error(f"Ошибка получения информации о скачивании записи {recording_id}: {e}")
            return Response(
                {'error': 'Ошибка получения информации о скачивании'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
