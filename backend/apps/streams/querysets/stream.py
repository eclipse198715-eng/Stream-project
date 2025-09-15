"""Кастомные QuerySet для модели Stream."""

from django.db import models
from django.utils import timezone
from datetime import timedelta


class StreamQuerySet(models.QuerySet):
    """Кастомный QuerySet для модели Stream."""
    
    def active(self):
        """Возвращает только активные стримы."""
        return self.filter(is_active=True)
    
    def inactive(self):
        """Возвращает только неактивные стримы."""
        return self.filter(is_active=False)
    
    def by_resolution(self, resolution):
        """Фильтрует стримы по разрешению."""
        return self.filter(resolution=resolution)
    
    def by_fps(self, fps):
        """Фильтрует стримы по FPS."""
        return self.filter(fps=fps)
    
    def started_today(self):
        """Возвращает стримы, запущенные сегодня."""
        today = timezone.now().date()
        return self.filter(
            started_at__date=today,
            started_at__isnull=False
        )
    
    def started_in_last_hours(self, hours=24):
        """Возвращает стримы, запущенные за последние N часов."""
        time_threshold = timezone.now() - timedelta(hours=hours)
        return self.filter(
            started_at__gte=time_threshold,
            started_at__isnull=False
        )
    
    def long_running(self, hours=6):
        """Возвращает стримы, которые работают более N часов."""
        time_threshold = timezone.now() - timedelta(hours=hours)
        return self.active().filter(started_at__lte=time_threshold)
    
    def with_description(self):
        """Возвращает стримы с описанием."""
        return self.exclude(description='')
    
    def search_by_name(self, query):
        """Поиск стримов по названию."""
        return self.filter(name__icontains=query)
    
    def search_by_key(self, query):
        """Поиск стримов по ключу."""
        return self.filter(stream_key__icontains=query)
    
    def ordered_by_activity(self):
        """Сортировка: сначала активные, потом по дате создания."""
        return self.order_by('-is_active', '-created_at')
    
    def ordered_by_start_time(self):
        """Сортировка по времени запуска (сначала новые)."""
        return self.order_by('-started_at')


class StreamManager(models.Manager):
    """Кастомный Manager для модели Stream."""
    
    def get_queryset(self):
        """Возвращает кастомный QuerySet."""
        return StreamQuerySet(self.model, using=self._db)
    
    def active(self):
        """Возвращает только активные стримы."""
        return self.get_queryset().active()
    
    def inactive(self):
        """Возвращает только неактивные стримы."""
        return self.get_queryset().inactive()
    
    def by_key(self, stream_key):
        """Получает стрим по ключу."""
        try:
            return self.get_queryset().get(stream_key=stream_key)
        except self.model.DoesNotExist:
            return None
    
    def create_with_validation(self, **kwargs):
        """Создаёт стрим с валидацией."""
        from ..utils.validators import validate_stream_key, validate_stream_name
        
        # Валидируем обязательные поля
        if 'stream_key' in kwargs:
            validate_stream_key(kwargs['stream_key'])
        
        if 'name' in kwargs:
            validate_stream_name(kwargs['name'])
        
        return self.create(**kwargs) 