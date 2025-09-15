from rest_framework import serializers
from ..models import Recording, Stream


class RecordingSerializer(serializers.ModelSerializer):
    """Сериализатор для отдельной записи стрима."""
    
    stream_name = serializers.CharField(source='stream.name', read_only=True)
    stream_key = serializers.CharField(source='stream.stream_key', read_only=True)
    recording_url = serializers.CharField(read_only=True)
    download_url = serializers.CharField(read_only=True)
    thumbnail_url = serializers.CharField(read_only=True)
    
    class Meta:
        model = Recording
        fields = [
            'id',
            'stream_name',
            'stream_key',
            'part_number',
            'total_parts',
            'started_at',
            'ended_at',
            'duration',
            'file_size',
            'resolution',
            'fps',
            'recording_url',
            'download_url',
            'thumbnail_url',
            'status',
            'bitrate',
            'codec',
            'created_at',
            'updated_at'
        ]
        read_only_fields = [
            'id',
            'stream_key',
            'stream_name',
            'recording_url',
            'download_url',
            'thumbnail_url',
            'created_at',
            'updated_at'
        ]


class StreamRecordingsListSerializer(serializers.Serializer):
    """Сериализатор для списка записей конкретного стрима."""
    
    stream_key = serializers.CharField()
    stream_name = serializers.CharField()
    total_recordings = serializers.IntegerField()
    total_duration = serializers.IntegerField()
    recordings = RecordingSerializer(many=True)


class RecordingDetailSerializer(serializers.ModelSerializer):
    """Подробный сериализатор для записи."""
    
    stream_name = serializers.CharField(source='stream.name', read_only=True)
    stream_key = serializers.CharField(source='stream.stream_key', read_only=True)
    recording_url = serializers.CharField(read_only=True)
    download_url = serializers.CharField(read_only=True)
    thumbnail_url = serializers.CharField(read_only=True)
    
    class Meta:
        model = Recording
        fields = [
            'id',
            'stream_name',
            'stream_key',
            'part_number',
            'total_parts',
            'started_at',
            'ended_at',
            'duration',
            'file_size',
            'resolution',
            'fps',
            'recording_url',
            'download_url',
            'thumbnail_url',
            'status',
            'bitrate',
            'codec',
            'created_at',
            'updated_at'
        ]
        read_only_fields = [
            'id',
            'stream_key',
            'stream_name',
            'recording_url',
            'download_url',
            'thumbnail_url',
            'created_at',
            'updated_at'
        ] 