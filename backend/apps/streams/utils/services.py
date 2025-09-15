"""Сервисы для работы со стримами."""

import requests
from django.conf import settings
from django.utils import timezone
from django.core.files.base import ContentFile
from typing import Dict, List, Optional
import logging
import os
import tempfile
import subprocess
from datetime import timedelta
import uuid

logger = logging.getLogger(__name__)


class SRSService:
    """Сервис для работы с SRS медиасервером"""
    
    def __init__(self):
        self.srs_config = settings.SRS_CONFIG
        self.api_base_url = f"http://{self.srs_config['API_HOST']}:{self.srs_config['API_PORT']}/api/v1"
    
    def get_active_streams(self) -> List[Dict]:
        """Получает список активных стримов из SRS"""
        try:
            response = requests.get(f"{self.api_base_url}/streams/", timeout=5)
            if response.status_code == 200:
                data = response.json()
                all_streams = data.get('streams', [])
                # Фильтруем только активные стримы
                active_streams = []
                for stream in all_streams:
                    publish_info = stream.get('publish', {})
                    if publish_info.get('active', False):
                        active_streams.append(stream)
                return active_streams
            return []
        except Exception as e:
            logger.error(f"Ошибка получения стримов из SRS: {e}")
            return []
    
    def is_stream_active(self, stream_key: str) -> bool:
        """Проверяет активен ли стрим в SRS"""
        try:
            response = requests.get(f"{self.api_base_url}/streams/", timeout=5)
            if response.status_code == 200:
                data = response.json()
                streams = data.get('streams', [])
                for stream in streams:
                    if stream.get('name') == stream_key:
                        publish_info = stream.get('publish', {})
                        return publish_info.get('active', False)
            return False
        except Exception as e:
            logger.error(f"Ошибка проверки активности стрима {stream_key}: {e}")
            return False
    
    def get_stream_info(self, stream_key: str) -> Optional[Dict]:
        """Получает информацию о конкретном стриме"""
        active_streams = self.get_active_streams()
        for stream in active_streams:
            if stream.get('name') == stream_key:
                return stream
        return None
    
    def generate_stream_url(self, stream_key: str) -> str:
        """Генерирует HLS URL для стрима"""
        return f"{self.srs_config['HLS_BASE_URL']}/{stream_key}.m3u8"
    
    def generate_rtmp_url(self, stream_key: str) -> str:
        """Генерирует RTMP URL для публикации стрима"""
        return f"{self.srs_config['RTMP_BASE_URL']}/{stream_key}"
    
    def get_server_stats(self) -> Dict:
        """Получает статистику SRS сервера"""
        try:
            response = requests.get(f"{self.api_base_url}/summaries", timeout=5)
            if response.status_code == 200:
                return response.json()
            return {}
        except Exception as e:
            logger.error(f"Ошибка получения статистики SRS: {e}")
            return {}


class RecordingService:
    """Сервис для работы с записями стримов"""
    
    MAX_RECORDING_DURATION = 30 * 60  # 30 минут в секундах
    
    def __init__(self):
        self.recordings_dir = getattr(settings, 'RECORDINGS_DIR', '/tmp/recordings')
        self.ensure_recordings_dir()
    
    def ensure_recordings_dir(self):
        """Создает директорию для записей если она не существует"""
        os.makedirs(self.recordings_dir, exist_ok=True)
    
    def start_recording(self, stream):
        """Начинает запись стрима"""
        from ..models import Recording
        
        # Проверяем есть ли уже активная запись для этого стрима
        active_recording = Recording.objects.filter(
            stream=stream,
            status='processing',
            ended_at__isnull=True
        ).first()
        
        if active_recording:
            # Проверяем длительность текущей записи
            duration = (timezone.now() - active_recording.started_at).total_seconds()
            
            if duration >= self.MAX_RECORDING_DURATION:
                # Завершаем текущую запись и создаем новую
                self.finish_recording(active_recording)
                return self._create_new_recording(stream)
            else:
                # Возвращаем существующую запись
                return active_recording
        else:
            # Создаем новую запись
            return self._create_new_recording(stream)
    
    def _create_new_recording(self, stream):
        """Создает новую запись"""
        from ..models import Recording
        
        # Определяем номер части
        existing_parts = Recording.objects.filter(stream=stream).count()
        part_number = existing_parts + 1
        
        # Создаем запись
        recording = Recording.objects.create(
            stream=stream,
            part_number=part_number,
            started_at=timezone.now(),
            resolution=stream.resolution,
            fps=stream.fps,
            status='processing'
        )
        
        logger.info(f"Создана новая запись {recording.id} для стрима {stream.stream_key}, часть {part_number}")
        
        # Обновляем total_parts для всех записей этого стрима
        self._update_total_parts(stream)
        
        # Запускаем фоновую запись
        self._start_background_recording(recording)
        
        return recording
    
    def _update_total_parts(self, stream):
        """Обновляет total_parts для всех записей стрима"""
        from ..models import Recording
        
        total_parts = Recording.objects.filter(stream=stream).count()
        Recording.objects.filter(stream=stream).update(total_parts=total_parts)
    
    def _start_background_recording(self, recording):
        """Запускает фоновую запись с помощью FFmpeg"""
        try:
            filename = f"{recording.id}.mp4"
            file_path = os.path.join(self.recordings_dir, recording.stream.stream_key)
            os.makedirs(file_path, exist_ok=True)
            full_file_path = os.path.join(file_path, filename)
            
            # Получаем URL стрима для записи
            srs_service = SRSService()
            stream_url = srs_service.generate_stream_url(recording.stream.stream_key)
            
            if stream_url:
                # FFmpeg команда для записи стрима
                ffmpeg_cmd = [
                    'ffmpeg',
                    '-i', stream_url,
                    '-c', 'copy',  # Копируем без перекодирования
                    '-f', 'mp4',
                    '-t', str(self.MAX_RECORDING_DURATION),  # Ограничиваем время записи
                    '-y',  # Перезаписываем файл если существует
                    full_file_path
                ]
                
                logger.info(f"Запуск FFmpeg для записи {recording.id}: {' '.join(ffmpeg_cmd)}")
                
                # В продакшене это должно выполняться в фоне
                # subprocess.Popen(ffmpeg_cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                
                # Для демо создаем пустой файл
                with open(full_file_path, 'w') as f:
                    f.write('')
            else:
                # Если нет URL стрима, создаем пустой файл для демо
                with open(full_file_path, 'w') as f:
                    f.write('')
            
            # Обновляем путь к файлу в модели
            recording.recording_file.name = f"recordings/{recording.stream.stream_key}/{filename}"
            recording.save()
            
            logger.info(f"Запущена фоновая запись для {recording.id}")
            
        except Exception as e:
            logger.error(f"Ошибка запуска фоновой записи для {recording.id}: {e}")
            recording.status = 'failed'
            recording.save()
    
    def finish_recording(self, recording):
        """Завершает запись"""
        if recording.ended_at:
            return  # Запись уже завершена
        
        recording.ended_at = timezone.now()
        recording.status = 'ready'
        
        # Вычисляем длительность
        if recording.started_at:
            recording.duration = int((recording.ended_at - recording.started_at).total_seconds())
        
        # Получаем размер файла если файл существует
        if recording.recording_file and os.path.exists(recording.recording_file.path):
            recording.file_size = os.path.getsize(recording.recording_file.path)
        
        recording.save()
        
        logger.info(f"Завершена запись {recording.id}, длительность: {recording.duration}с")
        
        # Генерируем превью
        self._generate_thumbnail(recording)
    
    def _generate_thumbnail(self, recording):
        """Генерирует превью для записи"""
        if not recording.recording_file:
            return
        
        try:
            # Создаем директорию для превью
            thumbnail_dir = os.path.join(self.recordings_dir, 'thumbnails', recording.stream.stream_key)
            os.makedirs(thumbnail_dir, exist_ok=True)
            
            thumbnail_filename = f"{recording.id}_thumb.jpg"
            thumbnail_path = os.path.join(thumbnail_dir, thumbnail_filename)
            
            # FFmpeg команда для создания превью
            if os.path.exists(recording.recording_file.path):
                ffmpeg_cmd = [
                    'ffmpeg',
                    '-i', recording.recording_file.path,
                    '-ss', '00:00:01',  # Берем кадр на 1 секунде
                    '-vframes', '1',    # Только 1 кадр
                    '-vf', 'scale=320:180',  # Размер превью
                    '-y',  # Перезаписываем если существует
                    thumbnail_path
                ]
                
                logger.info(f"Создание превью для {recording.id}: {' '.join(ffmpeg_cmd)}")
                
                # В продакшене выполнить:
                # subprocess.run(ffmpeg_cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                
                # Для демо создаем пустой файл
                with open(thumbnail_path, 'w') as f:
                    f.write('')
            else:
                # Если исходного файла нет, создаем пустое превью
                with open(thumbnail_path, 'w') as f:
                    f.write('')
            
            # Сохраняем путь к превью
            recording.thumbnail.name = f"thumbnails/{recording.stream.stream_key}/{thumbnail_filename}"
            recording.save()
            
            logger.info(f"Создано превью для записи {recording.id}")
            
        except Exception as e:
            logger.error(f"Ошибка создания превью для записи {recording.id}: {e}")
    
    def stop_all_recordings_for_stream(self, stream):
        """Останавливает все активные записи для стрима"""
        from ..models import Recording
        
        active_recordings = Recording.objects.filter(
            stream=stream,
            status='processing',
            ended_at__isnull=True
        )
        
        for recording in active_recordings:
            self.finish_recording(recording)
    
    def generate_frame_thumbnails(self, recording, frame_rate=1):
        """Генерирует превью кадров для покадровой навигации"""
        from ..models import RecordingFrame
        
        if not recording.recording_file or recording.status != 'ready':
            return
        
        try:
            # Создаем директорию для кадров
            frames_dir = os.path.join(self.recordings_dir, 'frames', str(recording.id))
            os.makedirs(frames_dir, exist_ok=True)
            
            # Рассчитываем количество кадров
            total_frames = int(recording.duration * recording.fps)
            step = max(1, recording.fps // frame_rate)
            frames_to_generate = min(200, total_frames // step)
            
            logger.info(f"Генерация {frames_to_generate} кадров для записи {recording.id}")
            
            # FFmpeg команда для извлечения кадров
            if os.path.exists(recording.recording_file.path):
                # Извлекаем кадры с заданной частотой
                ffmpeg_cmd = [
                    'ffmpeg',
                    '-i', recording.recording_file.path,
                    '-vf', f'fps=1/{step},scale=160:90',  # Маленькие превью кадров
                    '-q:v', '2',  # Качество
                    '-y',
                    os.path.join(frames_dir, 'frame_%04d.jpg')
                ]
                
                logger.info(f"FFmpeg извлечение кадров: {' '.join(ffmpeg_cmd)}")
                
                # В продакшене выполнить:
                # result = subprocess.run(ffmpeg_cmd, capture_output=True, text=True)
                # if result.returncode == 0:
                #     logger.info(f"Кадры успешно извлечены для записи {recording.id}")
                # else:
                #     logger.error(f"Ошибка FFmpeg: {result.stderr}")
            
            # Создаем записи кадров в базе данных
            for i in range(frames_to_generate):
                frame_number = i * step
                timestamp = frame_number / recording.fps
                frame_file = f"frame_{i+1:04d}.jpg"
                frame_path = os.path.join(frames_dir, frame_file)
                
                # Для демо создаем пустые файлы кадров
                with open(frame_path, 'w') as f:
                    f.write('')
                
                frame, created = RecordingFrame.objects.get_or_create(
                    recording=recording,
                    frame_number=frame_number,
                    defaults={
                        'timestamp': timestamp,
                        'file_path': frame_path,
                        'thumbnail': f"frame_thumbnails/{recording.id}/{frame_file}"
                    }
                )
                
                if created:
                    logger.debug(f"Создан кадр {frame_number} для записи {recording.id}")
            
            logger.info(f"Создано {frames_to_generate} кадров для записи {recording.id}")
            
        except Exception as e:
            logger.error(f"Ошибка создания кадров для записи {recording.id}: {e}")
    
    def create_demo_recordings(self, stream):
        """Создает демо-записи для тестирования"""
        from ..models import Recording
        
        # Создаем 2 демо-записи
        demo_recordings = [
            {
                'part_number': 1,
                'total_parts': 2,
                'started_at': timezone.now() - timedelta(hours=2),
                'ended_at': timezone.now() - timedelta(hours=1, minutes=30),
                'duration': 1800,  # 30 минут
                'file_size': 524288000,  # 500MB
                'status': 'ready'
            },
            {
                'part_number': 2,
                'total_parts': 2,
                'started_at': timezone.now() - timedelta(hours=1, minutes=30),
                'ended_at': timezone.now() - timedelta(hours=1, minutes=15),
                'duration': 900,  # 15 минут
                'file_size': 262144000,  # 250MB
                'status': 'ready'
            }
        ]
        
        for data in demo_recordings:
            recording, created = Recording.objects.get_or_create(
                stream=stream,
                part_number=data['part_number'],
                defaults={
                    **data,
                    'resolution': stream.resolution,
                    'fps': stream.fps
                }
            )
            
            if created:
                logger.info(f"Создана демо-запись {recording.id} для стрима {stream.stream_key}")


def get_stream_status_from_srs(stream_key: str) -> Dict:
    """Получает актуальный статус стрима из SRS"""
    srs_service = SRSService()
    
    # Проверяем активность в SRS
    is_active = srs_service.is_stream_active(stream_key)
    stream_info = srs_service.get_stream_info(stream_key)
    
    result = {
        'is_active': is_active,
        'stream_url': srs_service.generate_stream_url(stream_key) if is_active else None,
        'rtmp_url': srs_service.generate_rtmp_url(stream_key),
    }
    
    if stream_info:
        result.update({
            'viewer_count': stream_info.get('clients', 0),
            'bitrate': stream_info.get('kbps', {}).get('recv_30s', 0),
            'uptime': stream_info.get('publish', {}).get('active', 0),
        })
    
    return result


def sync_streams_with_srs():
    """Синхронизирует статус стримов с SRS сервером"""
    from ..models import Stream
    
    srs_service = SRSService()
    recording_service = RecordingService()
    active_stream_keys = []
    
    print("🔄 Начинаем синхронизацию с SRS...")
    
    # Получаем активные стримы из SRS
    srs_streams = srs_service.get_active_streams()
    for srs_stream in srs_streams:
        stream_key = srs_stream.get('name')
        if stream_key:
            active_stream_keys.append(stream_key)
            
            # Обновляем или создаем стрим в базе
            stream, created = Stream.objects.get_or_create(
                stream_key=stream_key,
                defaults={
                    'name': f'Стрим {stream_key}',
                    'is_active': True,
                }
            )
            
            # Если стрим стал активным
            if not stream.is_active:
                print(f"✅ Активируем стрим: {stream_key}")
                stream.is_active = True
                stream.save()
            
            # Начинаем запись если стрим активен
            if stream.is_active:
                try:
                    recording = recording_service.start_recording(stream)
                    print(f"🎬 Запись для {stream_key}: часть {recording.part_number}, статус {recording.status}")
                except Exception as e:
                    print(f"❌ Ошибка создания записи для {stream_key}: {e}")
    
    # Деактивируем стримы, которых нет в SRS
    inactive_streams = Stream.objects.exclude(stream_key__in=active_stream_keys).filter(is_active=True)
    for stream in inactive_streams:
        print(f"⏹️ Деактивируем стрим: {stream.stream_key}")
        stream.is_active = False
        # Устанавливаем ended_at если его нет
        if not stream.ended_at:
            stream.ended_at = timezone.now()
        stream.save()
        
        # Останавливаем записи для неактивных стримов
        try:
            recording_service.stop_all_recordings_for_stream(stream)
            print(f"🛑 Остановлены записи для {stream.stream_key}")
        except Exception as e:
            print(f"❌ Ошибка остановки записей для {stream.stream_key}: {e}")
    
    print(f"✅ Синхронизировано стримов: {len(active_stream_keys)} активных")
    return len(active_stream_keys)


def create_demo_streams():
    """Создает демо-стримы для тестирования"""
    from ..models import Stream
    
    recording_service = RecordingService()
    
    demo_streams = [
        {
            'stream_key': 'mobile1',
            'name': 'Мобильный стрим',
            'description': 'Стрим с мобильного устройства',
            'resolution': '1280x720',
            'fps': 30,
        },
        {
            'stream_key': 'cam1', 
            'name': 'Главный вход',
            'description': 'Камера главного входа',
            'resolution': '2560x1440',
            'fps': 30,
        },
        {
            'stream_key': 'cam2',
            'name': 'Офис менеджера', 
            'description': 'Камера в офисе менеджера',
            'resolution': '1920x1080',
            'fps': 60,
        }
    ]
    
    for stream_data in demo_streams:
        stream, created = Stream.objects.get_or_create(
            stream_key=stream_data['stream_key'],
            defaults=stream_data
        )
        
        if created:
            # Создаем демо-записи для нового стрима
            recording_service.create_demo_recordings(stream)
    
    logger.info("Созданы демо-стримы для тестирования") 