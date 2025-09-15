from django.db import models
from django.utils import timezone
import uuid
import os

from .querysets.stream import StreamManager
from .utils.validators import (
    validate_stream_key,
    validate_stream_name,
    validate_resolution,
    validate_fps
)


def recording_upload_path(instance, filename):
    """Путь для загрузки файлов записей."""
    ext = filename.split('.')[-1]
    filename = f"{instance.id}.{ext}"
    return f"recordings/{instance.stream.stream_key}/{filename}"


def thumbnail_upload_path(instance, filename):
    """Путь для загрузки превью изображений."""
    ext = filename.split('.')[-1]
    filename = f"{instance.id}_thumb.{ext}"
    return f"thumbnails/{instance.stream.stream_key}/{filename}"


class Stream(models.Model):
    """Модель для управления стримами."""
    
    stream_key = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        validators=[validate_stream_key],
        verbose_name="Ключ стрима",
        help_text="Уникальный ключ потока (например, cam1)"
    )
    
    name = models.CharField(
        max_length=200,
        validators=[validate_stream_name],
        verbose_name="Название стрима"
    )
    
    is_active = models.BooleanField(
        default=False,
        verbose_name="Активен ли стрим",
        help_text="Включен ли сейчас стрим"
    )
    
    started_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name="Время старта",
        help_text="Время начала стрима"
    )
    
    ended_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name="Время окончания",
        help_text="Время окончания стрима"
    )
    
    resolution = models.CharField(
        max_length=20,
        default="1920x1080",
        validators=[validate_resolution],
        verbose_name="Разрешение",
        help_text="Разрешение стрима (например, 2560x1440)"
    )
    
    fps = models.PositiveIntegerField(
        default=30,
        validators=[validate_fps],
        verbose_name="FPS",
        help_text="Частота кадров (30/60)"
    )
    
    description = models.TextField(
        blank=True,
        verbose_name="Описание",
        help_text="Описание стрима"
    )
    
    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name="Дата создания"
    )
    
    updated_at = models.DateTimeField(
        auto_now=True,
        verbose_name="Дата обновления"
    )

    objects = StreamManager()

    class Meta:
        verbose_name = "Стрим"
        verbose_name_plural = "Стримы"
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.name} ({self.stream_key})"
    
    def save(self, *args, **kwargs):
        """Автоматически устанавливаем started_at и ended_at, и корректируем is_active."""
        # Если стрим активируется и не имеет времени начала - устанавливаем
        if self.is_active and not self.started_at:
            self.started_at = timezone.now()
            self.ended_at = None  # Сбрасываем ended_at при возобновлении
        
        # Если стрим деактивируется и был активен - устанавливаем время окончания
        elif not self.is_active and self.started_at and not self.ended_at:
            self.ended_at = timezone.now()
        
        # Если стрим активируется вручную - сбрасываем ended_at
        if self.is_active and self.ended_at:
            self.ended_at = None
        
        super().save(*args, **kwargs)

    @property
    def duration_seconds(self):
        """Длительность стрима в секундах."""
        if self.started_at:
            end_time = self.ended_at or timezone.now()
            return int((end_time - self.started_at).total_seconds())
        return 0


class Recording(models.Model):
    """Модель для записей стримов (сегменты по 30 минут)."""
    
    RECORDING_STATUS_CHOICES = [
        ('processing', 'Обработка'),
        ('ready', 'Готово'),
        ('failed', 'Ошибка'),
        ('deleted', 'Удалено'),
    ]
    
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
        verbose_name="ID записи"
    )
    
    stream = models.ForeignKey(
        Stream,
        on_delete=models.CASCADE,
        related_name='recordings',
        verbose_name="Стрим",
        help_text="Стрим к которому относится запись"
    )
    
    part_number = models.PositiveIntegerField(
        verbose_name="Номер части",
        help_text="Номер части записи (1, 2, 3...)"
    )
    
    total_parts = models.PositiveIntegerField(
        default=1,
        verbose_name="Общее количество частей",
        help_text="Общее количество частей для этого стрима"
    )
    
    started_at = models.DateTimeField(
        verbose_name="Время начала записи",
        help_text="Время начала этой части записи"
    )
    
    ended_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name="Время окончания записи",
        help_text="Время окончания этой части записи"
    )
    
    duration = models.PositiveIntegerField(
        default=0,
        verbose_name="Длительность (сек)",
        help_text="Длительность записи в секундах"
    )
    
    file_size = models.BigIntegerField(
        default=0,
        verbose_name="Размер файла (байты)",
        help_text="Размер файла записи в байтах"
    )
    
    recording_file = models.FileField(
        upload_to=recording_upload_path,
        null=True,
        blank=True,
        verbose_name="Файл записи",
        help_text="Видеофайл записи"
    )
    
    thumbnail = models.ImageField(
        upload_to=thumbnail_upload_path,
        null=True,
        blank=True,
        verbose_name="Превью изображение",
        help_text="Превью кадр из записи"
    )
    
    status = models.CharField(
        max_length=20,
        choices=RECORDING_STATUS_CHOICES,
        default='processing',
        verbose_name="Статус",
        help_text="Статус обработки записи"
    )
    
    resolution = models.CharField(
        max_length=20,
        default="1920x1080",
        validators=[validate_resolution],
        verbose_name="Разрешение"
    )
    
    fps = models.PositiveIntegerField(
        default=30,
        validators=[validate_fps],
        verbose_name="FPS"
    )
    
    bitrate = models.PositiveIntegerField(
        null=True,
        blank=True,
        verbose_name="Битрейт (kbps)",
        help_text="Битрейт видео в кбит/сек"
    )
    
    codec = models.CharField(
        max_length=50,
        default="h264",
        verbose_name="Кодек",
        help_text="Видео кодек (h264, h265)"
    )
    
    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name="Дата создания"
    )
    
    updated_at = models.DateTimeField(
        auto_now=True,
        verbose_name="Дата обновления"
    )

    class Meta:
        verbose_name = "Запись стрима"
        verbose_name_plural = "Записи стримов"
        ordering = ['stream', 'part_number']
        unique_together = ['stream', 'part_number']
        indexes = [
            models.Index(fields=['stream', 'part_number']),
            models.Index(fields=['status']),
            models.Index(fields=['created_at']),
        ]

    def __str__(self):
        return f"{self.stream.name} - Часть {self.part_number}/{self.total_parts}"

    @property
    def recording_url(self):
        """URL для воспроизведения записи."""
        if self.recording_file and self.file_size > 0:
            return self.recording_file.url
        # Если файл не существует, возвращаем демо-видео для тестирования
        return "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"

    @property
    def download_url(self):
        """URL для скачивания записи."""
        if self.recording_file and self.file_size > 0:
            return f"/api/streams/recordings/{self.id}/download/"
        # Если файл не существует, возвращаем демо-видео для тестирования
        return "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"

    @property
    def thumbnail_url(self):
        """URL превью изображения."""
        if self.thumbnail:
            return self.thumbnail.url
        return None

    def save(self, *args, **kwargs):
        """Автоматически вычисляем размер файла при сохранении."""
        if self.recording_file and hasattr(self.recording_file, 'size'):
            try:
                self.file_size = self.recording_file.size
            except (OSError, FileNotFoundError):
                # Файл еще не создан или недоступен
                self.file_size = 0
        
        if self.started_at and self.ended_at:
            self.duration = int((self.ended_at - self.started_at).total_seconds())
        
        super().save(*args, **kwargs)


class RecordingFrame(models.Model):
    """Модель для хранения кадров записи (для покадровой навигации)."""
    
    recording = models.ForeignKey(
        Recording,
        on_delete=models.CASCADE,
        related_name='frames',
        verbose_name="Запись"
    )
    
    frame_number = models.PositiveIntegerField(
        verbose_name="Номер кадра",
        help_text="Номер кадра в записи (начиная с 0)"
    )
    
    timestamp = models.FloatField(
        verbose_name="Временная метка",
        help_text="Время в записи в секундах с дробной частью"
    )
    
    thumbnail = models.ImageField(
        upload_to='frame_thumbnails/',
        null=True,
        blank=True,
        verbose_name="Превью кадра",
        help_text="Превью изображение кадра"
    )
    
    file_path = models.CharField(
        max_length=500,
        null=True,
        blank=True,
        verbose_name="Путь к файлу кадра",
        help_text="Путь к файлу кадра на диске"
    )
    
    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name="Дата создания"
    )

    class Meta:
        verbose_name = "Кадр записи"
        verbose_name_plural = "Кадры записей"
        ordering = ['recording', 'frame_number']
        unique_together = ['recording', 'frame_number']
        indexes = [
            models.Index(fields=['recording', 'frame_number']),
            models.Index(fields=['timestamp']),
        ]

    def __str__(self):
        return f"{self.recording} - Кадр {self.frame_number}"

    @property
    def thumbnail_url(self):
        """URL превью кадра."""
        if self.thumbnail:
            return self.thumbnail.url
        return None
