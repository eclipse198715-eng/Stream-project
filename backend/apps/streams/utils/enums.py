from enum import Enum


class StreamStatus(Enum):
    """Статусы стрима."""
    LIVE = "live"
    OFFLINE = "offline"
    STARTING = "starting"
    STOPPING = "stopping"
    
    @classmethod
    def choices(cls):
        """Возвращает choices для Django модели."""
        return [(item.value, item.name.title()) for item in cls]


class StreamQuality(Enum):
    """Качество стрима."""
    HD_720P = "1280x720"
    FULL_HD_1080P = "1920x1080"
    QHD_1440P = "2560x1440"
    UHD_4K = "3840x2160"
    
    @classmethod
    def choices(cls):
        """Возвращает choices для Django модели."""
        return [(item.value, item.name.replace('_', ' ')) for item in cls]


class StreamFPS(Enum):
    """Частота кадров."""
    FPS_24 = 24
    FPS_30 = 30
    FPS_60 = 60
    
    @classmethod
    def choices(cls):
        """Возвращает choices для Django модели."""
        return [(item.value, f"{item.value} FPS") for item in cls] 