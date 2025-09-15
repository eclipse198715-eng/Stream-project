from django.core.management.base import BaseCommand
from django.utils import timezone
from apps.streams.models import Stream, Recording
import os
import subprocess
import tempfile


class Command(BaseCommand):
    help = 'Создает реальные файлы записей'

    def add_arguments(self, parser):
        parser.add_argument(
            '--stream-key',
            type=str,
            help='Ключ стрима для создания записей'
        )

    def handle(self, *args, **options):
        stream_key = options.get('stream-key')
        
        if stream_key:
            streams = Stream.objects.filter(stream_key=stream_key)
        else:
            streams = Stream.objects.all()
        
        for stream in streams:
            self.stdout.write(f'🎬 Обрабатываем стрим: {stream.stream_key}')
            self.create_recordings_for_stream(stream)
    
    def create_recordings_for_stream(self, stream):
        """Создает реальные записи для стрима"""
        recordings = Recording.objects.filter(stream=stream, status='ready')
        
        for recording in recordings:
            if recording.file_size == 0 or not recording.recording_file:
                self.stdout.write(f'  📝 Создаем файл для записи {recording.part_number}...')
                self.create_recording_file(recording)
    
    def create_recording_file(self, recording):
        """Создает реальный файл записи"""
        try:
            # Создаем временный файл
            with tempfile.NamedTemporaryFile(suffix='.mp4', delete=False) as temp_file:
                temp_path = temp_file.name
            
            # Создаем простой валидный MP4 файл
            duration = max(1, recording.duration)  # Минимум 1 секунда
            
            # Простая команда ffmpeg для создания валидного MP4
            cmd = [
                'ffmpeg', '-y',
                '-f', 'lavfi',
                '-i', f'color=size=640x480:duration={duration}:rate=25:color=black',
                '-c:v', 'libx264',
                '-preset', 'ultrafast',
                '-tune', 'zerolatency',
                '-crf', '30',
                '-movflags', '+faststart',
                '-t', str(duration),
                temp_path
            ]
            
            # Запускаем ffmpeg
            result = subprocess.run(cmd, capture_output=True, text=True)
            
            if result.returncode == 0 and os.path.exists(temp_path):
                # Проверяем размер файла
                file_size = os.path.getsize(temp_path)
                if file_size > 0:
                    # Проверяем валидность файла
                    probe_result = subprocess.run([
                        'ffprobe', '-v', 'quiet', 
                        '-print_format', 'json',
                        '-show_format',
                        temp_path
                    ], capture_output=True, text=True)
                    
                    if probe_result.returncode == 0:
                        # Сохраняем файл в модель
                        with open(temp_path, 'rb') as f:
                            recording.recording_file.save(
                                f'{recording.id}.mp4',
                                f,
                                save=True
                            )
                        
                        # Обновляем размер файла
                        recording.file_size = file_size
                        recording.save()
                        
                        self.stdout.write(
                            self.style.SUCCESS(f'    ✅ Файл создан: {file_size} байт')
                        )
                    else:
                        self.stdout.write(
                            self.style.ERROR(f'    ❌ Созданный файл невалидный')
                        )
                else:
                    self.stdout.write(
                        self.style.ERROR(f'    ❌ Созданный файл пустой')
                    )
            else:
                self.stdout.write(
                    self.style.ERROR(f'    ❌ Ошибка ffmpeg: {result.stderr}')
                )
            
            # Удаляем временный файл
            if os.path.exists(temp_path):
                os.unlink(temp_path)
            
        except FileNotFoundError:
            self.stdout.write(
                self.style.ERROR(f'    ❌ ffmpeg не найден. Установите ffmpeg для создания видео файлов.')
            )
        except Exception as e:
            self.stdout.write(
                self.style.ERROR(f'    ❌ Ошибка: {e}')
            )
