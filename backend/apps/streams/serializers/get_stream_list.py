"""Сериализатор для списка стримов."""

from rest_framework import serializers
from ..models import Stream


class GetStreamListSerializer(serializers.ModelSerializer):
    """Сериализатор для отображения списка стримов."""
    
    class Meta:
        model = Stream
        fields = [
            'stream_key',
            'name',
            'is_active',
            'started_at',
            'ended_at',
            'resolution',
            'fps'
        ]
        read_only_fields = fields
    
    def to_representation(self, instance):
        """Кастомизируем отображение данных."""
        data = super().to_representation(instance)
        
        # Форматируем started_at только если стрим активен
        if not instance.is_active:
            data['started_at'] = None
        
        return data 