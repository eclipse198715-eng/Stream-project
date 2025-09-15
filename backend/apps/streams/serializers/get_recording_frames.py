from rest_framework import serializers
from ..models import RecordingFrame


class VideoFrameSerializer(serializers.ModelSerializer):
    """Сериализатор для кадра видео."""
    
    thumbnail_url = serializers.CharField(read_only=True)
    
    class Meta:
        model = RecordingFrame
        fields = [
            'frame_number',
            'timestamp',
            'thumbnail_url'
        ]
        read_only_fields = fields


class GetRecordingFramesQuerySerializer(serializers.Serializer):
    """Сериализатор для query параметров получения кадров."""
    
    start_time = serializers.FloatField(
        default=0,
        min_value=0,
        help_text="Начальное время в секундах"
    )
    
    end_time = serializers.FloatField(
        required=False,
        min_value=0,
        help_text="Конечное время в секундах"
    )
    
    frame_rate = serializers.FloatField(
        default=1,
        min_value=0.1,
        max_value=60,
        help_text="Количество кадров в секунду для извлечения"
    )
    
    def validate(self, data):
        """Валидация параметров."""
        start_time = data.get('start_time', 0)
        end_time = data.get('end_time')
        
        if end_time is not None and end_time <= start_time:
            raise serializers.ValidationError(
                "end_time должно быть больше start_time"
            )
        
        return data


class GetRecordingThumbnailQuerySerializer(serializers.Serializer):
    """Сериализатор для query параметров получения превью."""
    
    timestamp = serializers.FloatField(
        default=0,
        min_value=0,
        help_text="Время в секундах для получения превью"
    ) 