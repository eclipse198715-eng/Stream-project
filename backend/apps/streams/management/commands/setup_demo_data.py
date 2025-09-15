"""Management команда для создания демо-данных."""

from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta
import logging

from ...models import Stream, Recording
from ...utils.services import RecordingService

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Создает демо-данные для тестирования функционала записей'

    def add_arguments(self, parser):
        parser.add_argument(
            '--clean',
            action='store_true',
            help='Удалить все существующие записи перед созданием новых',
        )

    def handle(self, *args, **options):
        self.stdout.write(self.style.SUCCESS('🚀 Создание демо-данных для записей стримов'))

        if options['clean']:
            self.stdout.write('🧹 Очистка существующих данных...')
            Recording.objects.all().delete()
            self.stdout.write(self.style.WARNING('Все записи удалены'))

        recording_service = RecordingService()

        # Создаем демо-стримы если их нет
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
                self.stdout.write(f'✅ Создан стрим: {stream.name}')
            else:
                self.stdout.write(f'👍 Стрим уже существует: {stream.name}')

            # Создаем демо-записи для каждого стрима
            self.create_demo_recordings_for_stream(stream)

        self.stdout.write(self.style.SUCCESS('🎉 Демо-данные успешно созданы!'))

    def create_demo_recordings_for_stream(self, stream):
        """Создает демо-записи для стрима."""
        # Проверяем, есть ли уже записи для этого стрима
        existing_recordings = Recording.objects.filter(stream=stream).count()
        if existing_recordings > 0:
            self.stdout.write(f'📹 У стрима {stream.name} уже есть {existing_recordings} записей')
            return

        now = timezone.now()
        
        # Создаем 3 записи разной длительности
        demo_recordings = [
            {
                'part_number': 1,
                'started_at': now - timedelta(hours=3),
                'ended_at': now - timedelta(hours=2, minutes=30),
                'duration': 1800,  # 30 минут
                'file_size': 524288000,  # 500MB
                'status': 'ready'
            },
            {
                'part_number': 2,
                'started_at': now - timedelta(hours=2, minutes=30),
                'ended_at': now - timedelta(hours=2),
                'duration': 1800,  # 30 минут
                'file_size': 524288000,  # 500MB
                'status': 'ready'
            },
            {
                'part_number': 3,
                'started_at': now - timedelta(hours=2),
                'ended_at': now - timedelta(hours=1, minutes=45),
                'duration': 900,  # 15 минут (неполная запись)
                'file_size': 262144000,  # 250MB
                'status': 'ready'
            }
        ]

        total_parts = len(demo_recordings)

        for data in demo_recordings:
            recording = Recording.objects.create(
                stream=stream,
                part_number=data['part_number'],
                total_parts=total_parts,
                started_at=data['started_at'],
                ended_at=data['ended_at'],
                duration=data['duration'],
                file_size=data['file_size'],
                resolution=stream.resolution,
                fps=stream.fps,
                status=data['status'],
                codec='h264',
                bitrate=2500
            )

            self.stdout.write(f'📼 Создана запись: {stream.name} - Часть {recording.part_number}/{total_parts}')

            # Генерируем кадры для покадрового просмотра
            try:
                recording_service = RecordingService()
                recording_service.generate_frame_thumbnails(recording, frame_rate=1)
                self.stdout.write(f'🎞️ Созданы кадры для записи {recording.part_number}')
            except Exception as e:
                self.stdout.write(
                    self.style.ERROR(f'❌ Ошибка создания кадров для записи {recording.part_number}: {e}')
                )

        self.stdout.write(f'✅ Создано {total_parts} записей для стрима {stream.name}')
