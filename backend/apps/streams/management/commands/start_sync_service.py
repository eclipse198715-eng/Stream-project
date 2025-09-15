import time
import signal
import sys
from django.core.management.base import BaseCommand
from apps.streams.utils.services import sync_streams_with_srs


class Command(BaseCommand):
    help = 'Запускает сервис автоматической синхронизации стримов с SRS'

    def add_arguments(self, parser):
        parser.add_argument(
            '--interval',
            type=int,
            default=30,
            help='Интервал синхронизации в секундах (по умолчанию 30)'
        )

    def handle(self, *args, **options):
        interval = options['interval']
        
        def signal_handler(sig, frame):
            self.stdout.write('\n🛑 Остановка сервиса синхронизации...')
            sys.exit(0)
        
        signal.signal(signal.SIGINT, signal_handler)
        signal.signal(signal.SIGTERM, signal_handler)
        
        self.stdout.write(f'🔄 Запуск сервиса синхронизации (интервал: {interval} сек)')
        self.stdout.write('Нажмите Ctrl+C для остановки')
        
        try:
            while True:
                try:
                    active_count = sync_streams_with_srs()
                    self.stdout.write(
                        f'✅ Синхронизировано: {active_count} активных стримов'
                    )
                except Exception as e:
                    self.stdout.write(
                        self.style.ERROR(f'❌ Ошибка синхронизации: {e}')
                    )
                
                time.sleep(interval)
                
        except KeyboardInterrupt:
            self.stdout.write('\n🛑 Сервис остановлен')
