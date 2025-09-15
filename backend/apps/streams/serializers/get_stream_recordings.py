"""Сериализаторы для получения записей стрима."""

from rest_framework import serializers
from ..models import Recording, RecordingFrame


class StreamRecordingSerializer(serializers.ModelSerializer):
    """Сериализатор для записи стрима."""
    
    stream_key = serializers.CharField(source='stream.stream_key', read_only=True)
    stream_name = serializers.CharField(source='stream.name', read_only=True)
    recording_url = serializers.SerializerMethodField()
    download_url = serializers.SerializerMethodField()
    thumbnail_url = serializers.SerializerMethodField()
    
    class Meta:
        model = Recording
        fields = [
            'id', 'stream_key', 'stream_name', 'part_number', 'total_parts',
            'started_at', 'ended_at', 'duration', 'file_size', 'resolution',
            'fps', 'recording_url', 'download_url', 'thumbnail_url', 'status',
            'bitrate', 'codec', 'created_at', 'updated_at'
        ]
    
    def get_recording_url(self, obj):
        """URL для воспроизведения записи."""
        return obj.recording_url
    
    def get_download_url(self, obj):
        """URL для скачивания записи."""
        return obj.download_url
    
    def get_thumbnail_url(self, obj):
        """URL превью изображения."""
        return obj.thumbnail_url


class StreamRecordingsListSerializer(serializers.Serializer):
    """Сериализатор для списка записей стрима."""
    
    stream_key = serializers.CharField()
    stream_name = serializers.CharField()
    total_recordings = serializers.IntegerField()
    total_duration = serializers.IntegerField()
    recordings = StreamRecordingSerializer(many=True)


class RecordingFrameSerializer(serializers.ModelSerializer):
    """Сериализатор для кадра записи."""
    
    thumbnail_url = serializers.SerializerMethodField()
    
    class Meta:
        model = RecordingFrame
        fields = [
            'frame_number', 'timestamp', 'thumbnail_url'
        ]
    
    def get_thumbnail_url(self, obj):
        """URL превью кадра."""
        return obj.thumbnail_url


class GetRecordingFramesQuerySerializer(serializers.Serializer):
    """Валидация query параметров для получения кадров записи."""
    
    start_time = serializers.FloatField(min_value=0, default=0)
    end_time = serializers.FloatField(min_value=0, required=False)
    frame_rate = serializers.IntegerField(min_value=1, max_value=30, default=1)
    
    def validate(self, data):
        """Валидация данных."""
        if data.get('end_time') and data['end_time'] <= data['start_time']:
            raise serializers.ValidationError(
                "end_time должно быть больше start_time"
            )
        return data
