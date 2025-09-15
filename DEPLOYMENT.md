# 🚀 Развертывание в продакшене

> ⚠️ **ВАЖНО**: Эта инструкция устарела! Используйте новую детальную инструкцию:
> - 📚 **[PRODUCTION_DEPLOYMENT.md](PRODUCTION_DEPLOYMENT.md)** - Полная детальная инструкция
> - ⚡ **[PRODUCTION_QUICK_START.md](PRODUCTION_QUICK_START.md)** - Быстрый старт
> - 🔧 **scripts/deploy.sh** - Автоматический деплой
> - 🔍 **scripts/check_status.sh** - Проверка состояния системы

## 🏭 Production Setup (УСТАРЕЛО)

### 1. Подготовка сервера

#### Системные требования:
- **CPU**: 4+ cores
- **RAM**: 8+ GB  
- **Storage**: 100+ GB SSD
- **Bandwidth**: 100+ Mbps
- **OS**: Ubuntu 20.04+ LTS

#### Установка зависимостей:
```bash
# Обновление системы
sudo apt update && sudo apt upgrade -y

# Установка Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# Установка Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Установка Nginx
sudo apt install nginx

# Установка SSL (Let's Encrypt)
sudo apt install certbot python3-certbot-nginx
```

### 2. Конфигурация Docker Compose

#### `docker-compose.prod.yml`:
```yaml
version: '3.8'

services:
  # SRS Media Server
  srs:
    image: ossrs/srs:5
    container_name: srs_server
    ports:
      - "1935:1935"   # RTMP
      - "8080:8080"   # HLS HTTP
      - "1985:1985"   # API
    volumes:
      - ./srs/conf:/usr/local/srs/conf
      - ./srs/logs:/usr/local/srs/logs
      - srs_data:/usr/local/srs/objs/nginx/html
    command: ./objs/srs -c conf/docker.conf
    restart: unless-stopped
    networks:
      - streaming_network

  # PostgreSQL Database  
  db:
    image: postgres:15
    container_name: postgres_db
    environment:
      POSTGRES_DB: streaming_db
      POSTGRES_USER: streaming_user
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped
    networks:
      - streaming_network

  # Redis Cache
  redis:
    image: redis:7-alpine
    container_name: redis_cache
    command: redis-server --appendonly yes
    volumes:
      - redis_data:/data
    restart: unless-stopped
    networks:
      - streaming_network

  # Django Backend
  backend:
    build: 
      context: ./backend
      dockerfile: Dockerfile.prod
    container_name: django_backend
    environment:
      - DEBUG=False
      - DATABASE_URL=postgres://streaming_user:${DB_PASSWORD}@db:5432/streaming_db
      - REDIS_URL=redis://redis:6379/0
      - SECRET_KEY=${SECRET_KEY}
      - ALLOWED_HOSTS=${ALLOWED_HOSTS}
    volumes:
      - static_files:/app/staticfiles
      - media_files:/app/media
    depends_on:
      - db
      - redis
      - srs
    restart: unless-stopped
    networks:
      - streaming_network

  # React Frontend
  frontend:
    build:
      context: ./frontend  
      dockerfile: Dockerfile.prod
      args:
        - REACT_APP_API_URL=${FRONTEND_API_URL}
    container_name: react_frontend
    volumes:
      - frontend_build:/app/build
    restart: unless-stopped
    networks:
      - streaming_network

  # Nginx Proxy
  nginx:
    image: nginx:alpine
    container_name: nginx_proxy
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/conf.d:/etc/nginx/conf.d
      - ./ssl:/etc/nginx/ssl
      - static_files:/var/www/static
      - media_files:/var/www/media
      - frontend_build:/var/www/html
    depends_on:
      - backend
      - frontend
    restart: unless-stopped
    networks:
      - streaming_network

volumes:
  postgres_data:
  redis_data:
  srs_data:
  static_files:
  media_files:
  frontend_build:

networks:
  streaming_network:
    driver: bridge
```

### 3. Nginx конфигурация

#### `nginx/conf.d/streaming.conf`:
```nginx
# Upstream серверы
upstream django_backend {
    server backend:8000;
}

upstream srs_api {
    server srs:1985;
}

upstream srs_hls {
    server srs:8080;
}

# HTTP -> HTTPS редирект
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$server_name$request_uri;
}

# HTTPS сервер
server {
    listen 443 ssl http2;
    server_name your-domain.com;

    # SSL конфигурация
    ssl_certificate /etc/nginx/ssl/fullchain.pem;
    ssl_certificate_key /etc/nginx/ssl/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;
    ssl_prefer_server_ciphers off;

    # Security headers
    add_header Strict-Transport-Security "max-age=63072000" always;
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;

    # Основное приложение
    location / {
        root /var/www/html;
        try_files $uri $uri/ /index.html;
        
        # Cache static files
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
    }

    # Django API
    location /api/ {
        proxy_pass http://django_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # CORS headers
        add_header Access-Control-Allow-Origin "https://your-domain.com";
        add_header Access-Control-Allow-Methods "GET, POST, OPTIONS";
        add_header Access-Control-Allow-Headers "Content-Type, Authorization";
    }

    # Django Admin
    location /admin/ {
        proxy_pass http://django_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Static files
    location /static/ {
        alias /var/www/static/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Media files
    location /media/ {
        alias /var/www/media/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # HLS streams
    location /live/ {
        proxy_pass http://srs_hls;
        
        # CORS для HLS
        add_header Access-Control-Allow-Origin "*";
        add_header Access-Control-Allow-Methods "GET, HEAD, OPTIONS";
        add_header Access-Control-Allow-Headers "Range";
        
        # HLS специфичные заголовки
        add_header Cache-Control "no-cache, no-store, must-revalidate";
        add_header Pragma "no-cache";
        add_header Expires "0";
        
        # Оптимизация для HLS
        proxy_cache off;
        proxy_buffering off;
        proxy_request_buffering off;
    }

    # SRS API (внутренний)
    location /srs-api/ {
        internal;
        proxy_pass http://srs_api/api/v1/;
    }
}

# RTMP статистика (опционально)
server {
    listen 8090;
    server_name your-domain.com;
    
    location /stat {
        proxy_pass http://srs_api/api/v1/summaries;
        proxy_set_header Host $host;
    }
}
```

### 4. Backend Dockerfile

#### `backend/Dockerfile.prod`:
```dockerfile
FROM python:3.11-slim

# Рабочая директория
WORKDIR /app

# Системные зависимости
RUN apt-get update && apt-get install -y \
    gcc \
    postgresql-client \
    && rm -rf /var/lib/apt/lists/*

# Python зависимости
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
RUN pip install gunicorn

# Копирование кода
COPY . .

# Статические файлы
RUN python manage.py collectstatic --noinput

# Пользователь
RUN useradd --create-home --shell /bin/bash app
RUN chown -R app:app /app
USER app

# Порт
EXPOSE 8000

# Запуск
CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "4", "config.wsgi:application"]
```

### 5. Frontend Dockerfile

#### `frontend/Dockerfile.prod`:
```dockerfile
FROM node:18-alpine as build

WORKDIR /app

# Зависимости
COPY package*.json ./
RUN npm ci --only=production

# Аргументы сборки
ARG REACT_APP_API_URL
ENV REACT_APP_API_URL=$REACT_APP_API_URL

# Сборка
COPY . .
RUN npm run build

# Production образ
FROM nginx:alpine
COPY --from=build /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

### 6. Переменные окружения

#### `.env.prod`:
```env
# Django
DEBUG=False
SECRET_KEY=your-super-secret-key-here
ALLOWED_HOSTS=your-domain.com,www.your-domain.com
DATABASE_URL=postgres://streaming_user:password@db:5432/streaming_db
REDIS_URL=redis://redis:6379/0

# Database
DB_PASSWORD=secure_database_password

# Frontend
FRONTEND_API_URL=https://your-domain.com

# SRS
SRS_API_HOST=srs
SRS_API_PORT=1985
SRS_HLS_BASE_URL=https://your-domain.com/live

# Security
CORS_ALLOWED_ORIGINS=https://your-domain.com,https://www.your-domain.com
```

### 7. SSL сертификат

```bash
# Получение SSL сертификата
sudo certbot --nginx -d your-domain.com -d www.your-domain.com

# Автоматическое обновление
sudo crontab -e
# Добавить: 0 12 * * * /usr/bin/certbot renew --quiet
```

### 8. Запуск в продакшене

```bash
# Клонирование на сервер
git clone <repository-url> /var/www/streaming

# Переход в директорию
cd /var/www/streaming

# Создание переменных окружения
cp .env.example .env.prod
# Отредактировать .env.prod

# Запуск
docker-compose -f docker-compose.prod.yml up -d

# Проверка статуса
docker-compose -f docker-compose.prod.yml ps
```

### 9. Мониторинг

#### Логи:
```bash
# Все сервисы
docker-compose -f docker-compose.prod.yml logs -f

# Конкретный сервис
docker-compose -f docker-compose.prod.yml logs -f backend

# Nginx логи
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

#### Метрики:
```bash
# Использование ресурсов
docker stats

# Дисковое пространство
df -h

# Память и CPU
htop
```

### 10. Backup

#### База данных:
```bash
# Backup
docker-compose -f docker-compose.prod.yml exec db pg_dump -U streaming_user streaming_db > backup.sql

# Restore
docker-compose -f docker-compose.prod.yml exec -T db psql -U streaming_user streaming_db < backup.sql
```

#### Файлы:
```bash
# Backup статических файлов
tar -czf static_backup.tar.gz -C /var/www/streaming ./volumes

# Backup конфигурации
tar -czf config_backup.tar.gz nginx/ srs/ .env.prod docker-compose.prod.yml
```

### 11. Обновление

```bash
# Обновление кода
git pull origin main

# Пересборка и перезапуск
docker-compose -f docker-compose.prod.yml build
docker-compose -f docker-compose.prod.yml up -d

# Применение миграций
docker-compose -f docker-compose.prod.yml exec backend python manage.py migrate
```

## 📊 Масштабирование

### Горизонтальное масштабирование:

1. **Load Balancer** (HAProxy/AWS ALB)
2. **Multiple Backend instances**
3. **CDN для HLS** (CloudFlare/AWS CloudFront)
4. **External Database** (AWS RDS/Google Cloud SQL)
5. **Redis Cluster**

### Вертикальное масштабирование:

1. **Увеличение ресурсов сервера**
2. **SSD диски для базы данных**
3. **Более мощная сеть**

---

**🎉 Ваша продакшен среда готова для высоконагруженного live стриминга!** 