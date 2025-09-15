# 🎥 Django Streaming Server Backend

Backend-приложение для управления стримами с мобильных устройств. Построено на Django с архитектурой PulDor.

## 📋 Возможности

- ✅ Управление множественными стримами одновременно
- ✅ REST API для получения списка стримов и детальной информации
- ✅ Генерация live-ссылок на `.m3u8` без задержек и кэша
- ✅ Интеграция с внешним медиасервером SRS
- ✅ Админ-панель для управления стримами
- ✅ Валидация данных и обработка ошибок
- ✅ Поддержка различных разрешений и FPS
- ✅ Настройки для разработки и продакшена

## 🏗️ Архитектура проекта

```
project/
├── apps/
│   └── streams/
│       ├── views/           # API endpoints
│       ├── serializers/     # DRF сериализаторы
│       ├── querysets/       # Кастомные QuerySet
│       ├── utils/          # Сервисы, валидаторы, константы
│       ├── models.py       # Модель Stream
│       ├── admin.py        # Админ-панель
│       └── urls.py         # URL маршруты
├── config/
│   ├── settings.py         # Основные настройки
│   ├── settings_dev.py     # Настройки разработки
│   ├── settings_prod.py    # Настройки продакшена
│   └── urls.py             # Корневые URL
└── manage.py
```

## 🔧 Установка и запуск

### 1. Установка зависимостей

```bash
pip install -r requirements.txt
```

### 2. Применение миграций

```bash
python manage.py migrate
```

### 3. Создание суперпользователя (опционально)

```bash
python manage.py createsuperuser
```

### 4. Запуск сервера разработки

```bash
python manage.py runserver
```

### 5. Для продакшена

```bash
# Установите переменные окружения (см. .env.example)
export DJANGO_SETTINGS_MODULE=config.settings_prod
python manage.py collectstatic --noinput
gunicorn config.wsgi:application
```

## 🌐 API Endpoints

### GET `/api/streams/`

Возвращает список всех стримов.

**Ответ:**
```json
[
  {
    "stream_key": "cam1",
    "name": "Главный вход",
    "is_active": true,
    "started_at": "2025-07-26T08:00:00Z",
    "resolution": "2560x1440",
    "fps": 30
  }
]
```

**Параметры фильтрации:**
- `?is_active=true/false` - фильтр по активности
- `?resolution=1920x1080` - фильтр по разрешению
- `?fps=30` - фильтр по FPS
- `?search=название` - поиск по названию

### GET `/api/streams/<stream_key>/`

Возвращает детальную информацию о стриме.

**Ответ:**
```json
{
  "name": "Главный вход",
  "stream_key": "cam1",
  "stream_url": "https://video.example.com/live/cam1/index.m3u8",
  "resolution": "2560x1440",
  "fps": 30,
  "started_at": "2025-07-26T08:00:00Z",
  "description": "Уличная камера"
}
```

**Примечания:**
- `stream_url` возвращается только для активных стримов
- `started_at` равно `null` для неактивных стримов

## 📊 Модель данных

### Stream

| Поле        | Тип       | Описание                      |
|-------------|-----------|-------------------------------|
| stream_key  | CharField | Уникальный ключ потока        |
| name        | CharField | Название стрима               |
| is_active   | Boolean   | Активен ли стрим              |
| started_at  | DateTime  | Время старта (автозаполнение) |
| resolution  | CharField | Разрешение (1920x1080, etc.) |
| fps         | Integer   | Частота кадров (24/30/60)     |
| description | TextField | Описание стрима               |
| created_at  | DateTime  | Дата создания                 |
| updated_at  | DateTime  | Дата обновления               |

## ⚙️ Конфигурация

### Настройки стримов

В `settings.py`:
```python
STREAMS_CONFIG = {
    'SRS_BASE_URL': 'https://video.example.com',
    'MAX_CONCURRENT_STREAMS': 10,
    'DEFAULT_RESOLUTION': '1920x1080',
    'DEFAULT_FPS': 30,
}
```

### Переменные окружения

Создайте файл `.env` по примеру `.env.example`:

```bash
# Django
DEBUG=True
SECRET_KEY=your-secret-key
ALLOWED_HOSTS=localhost,127.0.0.1

# Database (для продакшена)
DB_NAME=streams_db
DB_USER=streams_user
DB_PASSWORD=your-password
DB_HOST=localhost
DB_PORT=5432

# SRS Server
SRS_BASE_URL=https://video.example.com
MAX_CONCURRENT_STREAMS=10
```

## 🔧 Использование сервисов

### Программное управление стримами

```python
from apps.streams.utils.services import (
    activate_stream,
    deactivate_stream,
    generate_stream_url,
    get_stream_by_key
)

# Активация стрима
activate_stream('cam1')

# Получение ссылки
url = generate_stream_url('cam1')
# https://video.example.com/live/cam1/index.m3u8

# Деактивация стрима
deactivate_stream('cam1')
```

### Использование QuerySet

```python
from apps.streams.models import Stream

# Только активные стримы
active_streams = Stream.objects.active()

# Стримы по разрешению
hd_streams = Stream.objects.by_resolution('1920x1080')

# Долго работающие стримы
long_streams = Stream.objects.long_running(hours=6)

# Поиск по названию
found = Stream.objects.search_by_name('камера')
```

## 🎯 Интеграция с SRS

Backend **не обрабатывает видео напрямую**. Видеопотоки обрабатывает внешний SRS медиасервер.

**Django роль:**
- Управление метаданными стримов
- Генерация ссылок на `.m3u8`
- API для фронтенда

**SRS роль:**
- Приём RTMP/SRT потоков
- Конвертация в HLS (.m3u8)
- Отдача видео клиентам

## 📱 Админ-панель

Доступна по адресу `/admin/` с функциями:
- Просмотр всех стримов
- Активация/деактивация стримов
- Редактирование метаданных
- Прямые ссылки на стримы
- Фильтрация и поиск

## 🚀 Продакшен

1. Настройте переменные окружения
2. Используйте PostgreSQL вместо SQLite
3. Настройте Redis для кэширования
4. Настройте логирование в файлы
5. Используйте HTTPS для безопасности

```bash
export DJANGO_SETTINGS_MODULE=config.settings_prod
gunicorn config.wsgi:application --bind 0.0.0.0:8000
```

## 📝 Логи

- **Разработка**: Вывод в консоль с уровнем DEBUG
- **Продакшен**: Запись в файлы с ротацией, уровень INFO

## 🛠️ Техническая поддержка

Проект следует архитектуре **PulDor**:
- Feature-based структура
- Чистое разделение ответственности
- Модульность и масштабируемость
- Строгая типизация и валидация 