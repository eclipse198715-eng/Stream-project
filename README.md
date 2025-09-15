# 🎥 Live Stream Platform

Полнофункциональная платформа для live стриминга с React frontend и Django backend.

## 📋 Оглавление

- [Системные требования](#системные-требования)
- [Быстрый старт](#быстрый-старт)
- [Подробная установка](#подробная-установка)
- [Структура проекта](#структура-проекта)
- [API документация](#api-документация)
- [Конфигурация](#конфигурация)
- [Troubleshooting](#troubleshooting)
- [Разработка](#разработка)
- [🚀 Продакшен деплой](#-продакшен-деплой)

## 🚀 Продакшен деплой

Для развёртывания на продакшене используйте **новые детальные инструкции**:

- 📚 **[PRODUCTION_DEPLOYMENT.md](PRODUCTION_DEPLOYMENT.md)** - Полная пошаговая инструкция со всеми настройками
- ⚡ **[PRODUCTION_QUICK_START.md](PRODUCTION_QUICK_START.md)** - Быстрый старт для опытных пользователей
- 🔧 **[scripts/deploy.sh](scripts/deploy.sh)** - Автоматический скрипт деплоя
- 🔍 **[scripts/check_status.sh](scripts/check_status.sh)** - Проверка состояния всех сервисов

**Основные отличия продакшена от локальной разработки:**
- Gunicorn вместо Django dev server
- Nginx как веб-сервер и прокси
- SSL сертификаты для HTTPS
- Настройки безопасности
- Переменные окружения для всех настроек
- Мониторинг и логирование

## 🖥 Системные требования

### Обязательные компоненты:
- **Node.js** >= 18.0.0
- **Python** >= 3.8
- **Docker** и **Docker Compose**
- **Git**

### Операционные системы:
- ✅ macOS 10.15+
- ✅ Ubuntu 20.04+
- ✅ Windows 10+ (с WSL2)

## 🚀 Быстрый старт

### 1. Клонирование репозитория

```bash
git clone <repository-url>
cd stream-project
```

### 2. Запуск SRS Media Server

```bash
# Запуск SRS сервера через Docker
docker run --rm -it -p 1935:1935 -p 8080:8080 -p 1985:1985 \
  -v $(pwd)/srs/conf:/usr/local/srs/conf \
  ossrs/srs:5 ./objs/srs -c conf/docker.conf
```

### 3. Запуск Backend (Django)

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Linux/Mac
# venv\Scripts\activate   # Windows

pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

### 4. Запуск Frontend (React)

```bash
cd frontend
npm install
npm start
```

### 5. Проверка работы

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000/api/streams/
- **SRS API**: http://localhost:1985/api/v1/summaries

## 📦 Подробная установка

### Шаг 1: Подготовка окружения

#### macOS:
```bash
# Установка Homebrew (если еще нет)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Установка зависимостей
brew install node python@3.11 docker git
```

#### Ubuntu:
```bash
# Обновление системы
sudo apt update && sudo apt upgrade -y

# Установка Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Установка Python
sudo apt install python3 python3-pip python3-venv

# Установка Docker
sudo apt install docker.io docker-compose
sudo usermod -aG docker $USER
```

#### Windows (WSL2):
```bash
# В WSL2 терминале
sudo apt update
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs python3 python3-pip python3-venv
```

### Шаг 2: Настройка SRS Media Server

#### Создание конфигурации:

```bash
mkdir -p srs/conf
cat > srs/conf/docker.conf << 'EOF'
listen              1935;
max_connections     1000;
srs_log_tank        console;

http_server {
    enabled         on;
    listen          8080;
    dir             ./objs/nginx/html;
    https {
        enabled on;
        listen 8088;
        key ./conf/server.key;
        cert ./conf/server.crt;
    }
}

http_api {
    enabled         on;
    listen          1985;
    crossdomain     on;
    raw_api {
        enabled             on;
        allow_reload        on;
        allow_query         on;
        allow_update        on;
    }
}

stats {
    network         0;
    disk            sda vda xvda xvdb;
}

vhost __defaultVhost__ {
    hls {
        enabled         on;
        hls_fragment    2;
        hls_window      60;
        hls_path        ./objs/nginx/html;
        hls_m3u8_file   [app]/[stream].m3u8;
        hls_ts_file     [app]/[stream]-[seq].ts;
    }
    http_remux {
        enabled     on;
        mount       [vhost]/[app]/[stream].flv;
        hstrs       on;
    }
    dvr {
        enabled      off;
    }
    ingest {
        enabled      off;
    }
    http_hooks {
        enabled         on;
        on_connect      http://127.0.0.1:8000/api/srs/on_connect;
        on_close        http://127.0.0.1:8000/api/srs/on_close;
        on_publish      http://127.0.0.1:8000/api/srs/on_publish;
        on_unpublish    http://127.0.0.1:8000/api/srs/on_unpublish;
        on_play         http://127.0.0.1:8000/api/srs/on_play;
        on_stop         http://127.0.0.1:8000/api/srs/on_stop;
    }
    exec {
        enabled     off;
    }
}
EOF
```

#### Запуск SRS:

```bash
# Через Docker (рекомендуется)
docker run --rm -it -p 1935:1935 -p 8080:8080 -p 1985:1985 \
  -v $(pwd)/srs/conf:/usr/local/srs/conf \
  ossrs/srs:5 ./objs/srs -c conf/docker.conf

# Или через Docker Compose
cat > docker-compose.yml << 'EOF'
version: '3.8'
services:
  srs:
    image: ossrs/srs:5
    ports:
      - "1935:1935"   # RTMP
      - "8080:8080"   # HTTP
      - "1985:1985"   # API
    volumes:
      - ./srs/conf:/usr/local/srs/conf
    command: ./objs/srs -c conf/docker.conf
    restart: unless-stopped
EOF

docker-compose up -d srs
```

### Шаг 3: Настройка Backend (Django)

```bash
cd backend

# Создание виртуального окружения
python3 -m venv venv

# Активация виртуального окружения
source venv/bin/activate  # Linux/Mac
# venv\Scripts\activate   # Windows

# Установка зависимостей
pip install --upgrade pip
pip install -r requirements.txt

# Создание переменных окружения
cat > .env << 'EOF'
DEBUG=True
SECRET_KEY=your-secret-key-here-change-in-production
ALLOWED_HOSTS=localhost,127.0.0.1,0.0.0.0
DATABASE_URL=sqlite:///db.sqlite3

# SRS Configuration
SRS_API_HOST=127.0.0.1
SRS_API_PORT=1985
SRS_HLS_BASE_URL=http://localhost:8080/live

# CORS Settings
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
EOF

# Применение миграций
python manage.py migrate

# Создание суперпользователя (опционально)
python manage.py createsuperuser

# Запуск сервера
python manage.py runserver
```

### Шаг 4: Настройка Frontend (React)

```bash
cd frontend

# Установка зависимостей
npm install

# Создание переменных окружения
cat > .env << 'EOF'
REACT_APP_API_URL=http://127.0.0.1:8000
GENERATE_SOURCEMAP=false
BROWSER=none
EOF

# Запуск в режиме разработки
npm start

# Или сборка для продакшена
npm run build
npx serve -s build -l 3000
```

## 🏗 Структура проекта

```
stream-project/
├── 📁 backend/                 # Django Backend
│   ├── 📁 apps/
│   │   └── 📁 streams/         # Приложение для стримов
│   │       ├── 📁 views/       # API endpoints
│   │       ├── 📁 serializers/ # Сериализаторы данных
│   │       ├── 📁 services/    # Бизнес-логика
│   │       └── 📁 models/      # Модели базы данных
│   ├── 📁 config/              # Настройки Django
│   ├── 📄 requirements.txt     # Python зависимости
│   └── 📄 manage.py
│
├── 📁 frontend/                # React Frontend
│   ├── 📁 src/
│   │   ├── 📁 components/      # React компоненты
│   │   │   ├── 📄 HLSVideoPlayer.tsx
│   │   │   ├── 📄 StreamList.tsx
│   │   │   └── 📄 SidebarStats.tsx
│   │   ├── 📁 services/        # API сервисы
│   │   ├── 📁 utils/           # Утилиты
│   │   ├── 📁 styles/          # CSS стили
│   │   └── 📄 types.ts         # TypeScript типы
│   ├── 📄 package.json
│   └── 📄 tsconfig.json
│
├── 📁 srs/                     # SRS Media Server
│   └── 📁 conf/
│       └── 📄 docker.conf      # Конфигурация SRS
│
├── 📄 docker-compose.yml       # Docker Compose файл
├── 📄 README.md               # Документация
└── 📄 .gitignore
```

## 🔌 API документация

### Основные endpoints:

#### GET `/api/streams/`
Получение списка всех стримов.

**Ответ:**
```json
[
  {
    "stream_key": "mobile1",
    "name": "Мобильный стрим",
    "is_active": true,
    "started_at": "2025-01-26T10:00:00Z",
    "resolution": "1280x720",
    "fps": 30
  }
]
```

#### GET `/api/streams/{stream_key}/`
Получение детальной информации о стриме.

**Ответ:**
```json
{
  "name": "Мобильный стрим",
  "stream_key": "mobile1", 
  "stream_url": "http://localhost:8080/live/mobile1.m3u8",
  "rtmp_url": "rtmp://localhost:1935/live/mobile1",
  "resolution": "1280x720",
  "fps": 30,
  "started_at": "2025-01-26T10:00:00Z",
  "description": "Стрим с телефона",
  "is_active": true,
  "viewer_count": 5,
  "bitrate": 4800,
  "uptime": 3600
}
```

### SRS Webhooks:

- `POST /api/srs/on_connect` - Подключение клиента
- `POST /api/srs/on_publish` - Начало публикации стрима
- `POST /api/srs/on_unpublish` - Окончание публикации
- `POST /api/srs/on_play` - Начало просмотра
- `POST /api/srs/on_stop` - Окончание просмотра

## ⚙️ Конфигурация

### Backend настройки:

#### `backend/config/settings.py`
```python
# SRS Integration
SRS_CONFIG = {
    'API_HOST': '127.0.0.1',
    'API_PORT': 1985,
    'HLS_BASE_URL': 'http://localhost:8080/live',
    'RTMP_BASE_URL': 'rtmp://localhost:1935/live'
}

# CORS для фронтенда
CORS_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
```

### Frontend настройки:

#### `frontend/.env`
```env
REACT_APP_API_URL=http://127.0.0.1:8000
GENERATE_SOURCEMAP=false
BROWSER=none
```

## 🧪 Тестирование

### Тестирование потока:

#### 1. OBS Studio:
```
Server: rtmp://localhost:1935/live
Stream Key: mobile1
```

#### 2. FFmpeg:
```bash
# Тестовый поток
ffmpeg -re -i test.mp4 -c copy -f flv rtmp://localhost:1935/live/mobile1

# Веб-камера (macOS)
ffmpeg -f avfoundation -i "0:0" -c:v libx264 -c:a aac -f flv rtmp://localhost:1935/live/mobile1

# Веб-камера (Linux)
ffmpeg -f v4l2 -i /dev/video0 -c:v libx264 -c:a aac -f flv rtmp://localhost:1935/live/mobile1
```

#### 3. Проверка HLS:
```bash
# Проверка плейлиста
curl http://localhost:8080/live/mobile1.m3u8

# Проверка API
curl http://localhost:8000/api/streams/
curl http://localhost:8000/api/streams/mobile1/
```

## 🐛 Troubleshooting

### Частые проблемы:

#### 1. SRS не запускается
```bash
# Проверка портов
lsof -i :1935  # RTMP
lsof -i :8080  # HTTP
lsof -i :1985  # API

# Логи Docker
docker logs <container_id>
```

#### 2. Backend ошибки
```bash
# Проверка миграций
python manage.py showmigrations
python manage.py migrate

# Проверка зависимостей
pip install -r requirements.txt

# Логи Django
tail -f django.log
```

#### 3. Frontend не подключается к API
```bash
# Проверка CORS
curl -H "Origin: http://localhost:3000" \
     -H "Access-Control-Request-Method: GET" \
     -H "Access-Control-Request-Headers: X-Requested-With" \
     -X OPTIONS \
     http://localhost:8000/api/streams/
```

#### 4. HLS не воспроизводится
```bash
# Проверка HLS файлов
ls -la srs/live/
curl -I http://localhost:8080/live/mobile1.m3u8

# Проверка CORS для HLS
curl -H "Origin: http://localhost:3000" \
     -I http://localhost:8080/live/mobile1.m3u8
```

### Логи и диагностика:

```bash
# SRS логи
docker logs srs-container

# Django логи  
tail -f backend/django.log

# React логи
# Открыть DevTools в браузере (F12)

# Системные ресурсы
htop
df -h
```

## 👨‍💻 Разработка

### Структура кода:

#### Backend:
- **views/**: API endpoints (только контроллеры)
- **serializers/**: Валидация и сериализация данных
- **services/**: Бизнес-логика и внешние API
- **models/**: Модели базы данных

#### Frontend:
- **components/**: UI компоненты (без бизнес-логики)
- **services/**: API запросы
- **utils/**: Вспомогательные функции
- **types.ts**: TypeScript типы

### Git workflow:

```bash
# Создание ветки для фичи
git checkout -b feature/new-feature

# Коммиты
git add .
git commit -m "feat: добавлена новая функция"

# Пуш
git push origin feature/new-feature
```

### Полезные команды:

```bash
# Backend
python manage.py shell
python manage.py dbshell
python manage.py test

# Frontend  
npm run lint
npm run test
npm run build

# Docker
docker-compose logs
docker-compose restart
docker system prune
```

## 📞 Поддержка

При возникновении проблем:

1. **Проверьте логи** всех сервисов
2. **Убедитесь в доступности портов**: 1935, 8080, 1985, 8000, 3000
3. **Проверьте переменные окружения**
4. **Обратитесь к разделу Troubleshooting**

## 📝 Лицензия

Этот проект создан для демонстрации возможностей live streaming платформы.

---

**🎉 Теперь у вас есть полнофункциональная платформа для live стриминга!**

Запустите все компоненты и откройте http://localhost:3000 для начала работы. 