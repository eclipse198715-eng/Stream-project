from django.core.management.base import BaseCommand
from apps.streams.utils.services import sync_streams_with_srs


class Command(BaseCommand):
    help = 'Синхронизирует статус стримов с SRS сервером'

    def handle(self, *args, **options):
        self.stdout.write('🔄 Начинаем синхронизацию стримов с SRS...')
        
        try:
            active_count = sync_streams_with_srs()
            self.stdout.write(
                self.style.SUCCESS(f'✅ Синхронизация завершена! Активных стримов: {active_count}')
            )
        except Exception as e:
            self.stdout.write(
                self.style.ERROR(f'❌ Ошибка синхронизации: {e}')
            )
