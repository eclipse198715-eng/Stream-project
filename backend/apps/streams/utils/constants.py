"""Константы для работы со стримами."""

# URL префикс для SRS медиасервера
SRS_BASE_URL = "https://video.example.com"

# Путь к live стримам на SRS сервере
SRS_LIVE_PATH = "/live"

# Формат файла для HLS
HLS_FILE_FORMAT = "index.m3u8"

# Максимальная длина stream_key
MAX_STREAM_KEY_LENGTH = 50

# Максимальная длина названия стрима
MAX_STREAM_NAME_LENGTH = 200

# Разрешения по умолчанию
DEFAULT_RESOLUTION = "1920x1080"
DEFAULT_FPS = 30

# Таймаут для проверки активности стрима (в секундах)
STREAM_ACTIVITY_TIMEOUT = 300  # 5 минут

# Максимальное количество одновременных стримов
MAX_CONCURRENT_STREAMS = 10

# Поддерживаемые разрешения
SUPPORTED_RESOLUTIONS = [
    "1280x720",
    "1920x1080", 
    "2560x1440",
    "3840x2160"
]

# Поддерживаемые FPS
SUPPORTED_FPS = [24, 30, 60]

# Паттерн для валидации stream_key
STREAM_KEY_PATTERN = r'^[a-zA-Z0-9_-]+$' 