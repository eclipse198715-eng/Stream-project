"""Сериализатор для детальной информации о стриме."""

from rest_framework import serializers
from ..models import Stream


class GetStreamDetailSerializer(serializers.ModelSerializer):
    """Сериализатор для детального отображения стрима."""
    
    class Meta:
        model = Stream
        fields = [
            'name',
            'stream_key',
            'resolution',
            'fps',
            'started_at',
            'description',
            'is_active'
        ]
        read_only_fields = fields 