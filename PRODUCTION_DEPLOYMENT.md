# 🚀 Инструкция по развёртыванию Stream Project на продакшене

## 📋 Содержание
1. [Подготовка сервера](#1-подготовка-сервера)
2. [Установка зависимостей](#2-установка-зависимостей)
3. [Настройка бекенда](#3-настройка-бекенда)
4. [Настройка фронтенда](#4-настройка-фронтенда)
5. [Настройка SRS медиа сервера](#5-настройка-srs-медиа-сервера)
6. [Настройка Nginx](#6-настройка-nginx)
7. [Настройка Gunicorn](#7-настройка-gunicorn)
8. [Финальные проверки](#8-финальные-проверки)
9. [Мониторинг и логи](#9-мониторинг-и-логи)

---

## 1. Подготовка сервера

### Системные требования
- Ubuntu 20.04+ / CentOS 8+ / Debian 11+
- RAM: минимум 2GB, рекомендуется 4GB+
- Диск: минимум 10GB свободного места
- CPU: 2+ ядра

### Обновление системы
```bash
sudo apt update && sudo apt upgrade -y
```

### Создание пользователя для приложения
```bash
sudo adduser streamapp
sudo usermod -aG sudo streamapp
su - streamapp
```

---

## 2. Установка зависимостей

### Python и система
```bash
sudo apt install -y python3 python3-pip python3-venv nginx git curl
```

### Node.js для фронтенда
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs
```

### Docker для SRS
```bash
sudo apt install -y docker.io docker-compose
sudo systemctl enable docker
sudo systemctl start docker
sudo usermod -aG docker $USER
# Перелогиньтесь после добавления в группу docker
```

---

## 3. Настройка бекенда

### Клонирование проекта
```bash
cd /home/streamapp
git clone <your-repo-url> stream-project
cd stream-project
```

### Создание виртуального окружения
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### Настройка переменных окружения
```bash
# Создайте файл .env из примера
cp env_production_example.txt .env

# Отредактируйте файл .env
nano .env
```

**Важно! Замените следующие значения в .env:**
```bash
# Сгенерируйте новый SECRET_KEY
SECRET_KEY=your-super-secret-key-here-50-characters-long

# Укажите ваш домен
ALLOWED_HOSTS=yourdomain.com,www.yourdomain.com

# Настройки SRS сервера (замените yourdomain.com на ваш домен)
SRS_RTMP_HOST=yourdomain.com
SRS_HTTP_HOST=yourdomain.com
SRS_API_HOST=yourdomain.com
SRS_HLS_BASE_URL=https://yourdomain.com:8080/live
SRS_RTMP_BASE_URL=rtmp://yourdomain.com:1935/live

# CORS настройки
CORS_ALLOW_ALL_ORIGINS=False
CORS_ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
```

### Применение миграций
```bash
python manage.py migrate
python manage.py collectstatic --noinput
```

### Создание суперпользователя
```bash
python manage.py createsuperuser
```

---

## 4. Настройка фронтенда

### Переход в папку фронтенда
```bash
cd ../frontend
```

### Настройка переменных окружения
```bash
# Создайте файл .env из примера
cp env_production_example.txt .env.production

# Отредактируйте файл
nano .env.production
```

**Замените значения в .env.production:**
```bash
# API бекенда (ваш домен)
REACT_APP_API_URL=https://yourdomain.com

# SRS медиа сервер (ваш домен)
REACT_APP_SRS_BASE_URL=https://yourdomain.com:8080

# Настройки сборки
GENERATE_SOURCEMAP=false
BUILD_PATH=build
```

### Сборка фронтенда
```bash
npm install
npm run build
```

### Копирование файлов в nginx
```bash
sudo mkdir -p /var/www/streamapp
sudo cp -r build/* /var/www/streamapp/
sudo chown -R www-data:www-data /var/www/streamapp
```

---

## 5. Настройка SRS медиа сервера

### Переход в папку SRS
```bash
cd ../srs
```

### Создание docker-compose.yml для продакшена
```bash
nano docker-compose.production.yml
```

**Содержимое docker-compose.production.yml:**
```yaml
version: '3.8'

services:
  srs:
    image: ossrs/srs:5
    container_name: srs-production
    restart: unless-stopped
    ports:
      - "1935:1935"   # RTMP
      - "8080:8080"   # HTTP/HLS
      - "1985:1985"   # API
    volumes:
      - "./conf/production.conf:/usr/local/srs/conf/srs.conf"
      - "./data:/usr/local/srs/objs/nginx/html"
      - "/var/log/srs:/var/log/srs"
    environment:
      - SRS_LOG_LEVEL=info
    networks:
      - srs-network

networks:
  srs-network:
    driver: bridge
```

### Создание папок для данных
```bash
mkdir -p data/live data/recording
mkdir -p /var/log/srs
sudo chown -R $USER:$USER /var/log/srs
```

### Запуск SRS
```bash
docker-compose -f docker-compose.production.yml up -d
```

---

## 6. Настройка Nginx

### Создание конфигурации для сайта
```bash
sudo nano /etc/nginx/sites-available/streamapp
```

**Содержимое конфигурации:**
```nginx
# Redirect HTTP to HTTPS
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    return 301 https://$server_name$request_uri;
}

# Main HTTPS server
server {
    listen 443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;

    # SSL certificates (получите через Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    
    # SSL настройки
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;

    # Gzip сжатие
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/javascript application/xml+rss application/json;

    # Фронтенд (React приложение)
    location / {
        root /var/www/streamapp;
        index index.html;
        try_files $uri $uri/ /index.html;
        
        # Кеширование статических файлов
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
    }

    # Django API
    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # CORS headers
        add_header Access-Control-Allow-Origin "https://yourdomain.com" always;
        add_header Access-Control-Allow-Methods "GET, POST, PUT, DELETE, OPTIONS" always;
        add_header Access-Control-Allow-Headers "DNT,User-Agent,X-Requested-With,If-Modified-Since,Cache-Control,Content-Type,Range,Authorization" always;
        
        if ($request_method = 'OPTIONS') {
            return 204;
        }
    }

    # Django статические файлы
    location /static/ {
        alias /home/streamapp/stream-project/backend/staticfiles/;
        expires 1y;
        add_header Cache-Control "public";
    }

    # Django медиа файлы
    location /media/ {
        alias /home/streamapp/stream-project/backend/media/;
        expires 1y;
        add_header Cache-Control "public";
    }
}

# SRS медиа сервер (отдельный порт)
server {
    listen 8080 ssl http2;
    server_name yourdomain.com;

    # SSL certificates
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    # Проксирование на SRS
    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        
        # CORS для HLS стримов
        add_header Access-Control-Allow-Origin "*" always;
        add_header Access-Control-Allow-Methods "GET, HEAD, OPTIONS" always;
        add_header Access-Control-Allow-Headers "Range" always;
        
        if ($request_method = 'OPTIONS') {
            return 204;
        }
    }
}
```

### Активация конфигурации
```bash
sudo ln -s /etc/nginx/sites-available/streamapp /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

---

## 7. Настройка Gunicorn

### Создание конфигурации Gunicorn
```bash
cd /home/streamapp/stream-project/backend
nano gunicorn.conf.py
```

**Содержимое gunicorn.conf.py:**
```python
import multiprocessing

# Основные настройки
bind = "127.0.0.1:8000"
workers = multiprocessing.cpu_count() * 2 + 1
worker_class = "sync"
worker_connections = 1000
max_requests = 1000
max_requests_jitter = 100
preload_app = True
timeout = 30
keepalive = 2

# Логирование
accesslog = "/var/log/gunicorn/access.log"
errorlog = "/var/log/gunicorn/error.log"
loglevel = "info"
access_log_format = '%(h)s %(l)s %(u)s %(t)s "%(r)s" %(s)s %(b)s "%(f)s" "%(a)s"'

# Process naming
proc_name = "streamapp_gunicorn"

# Пользователь и группа
user = "streamapp"
group = "streamapp"

# PID файл
pidfile = "/var/run/gunicorn/streamapp.pid"

# Папки для временных файлов
tmp_upload_dir = None
```

### Создание папок для логов
```bash
sudo mkdir -p /var/log/gunicorn
sudo mkdir -p /var/run/gunicorn
sudo chown streamapp:streamapp /var/log/gunicorn
sudo chown streamapp:streamapp /var/run/gunicorn
```

### Создание systemd сервиса
```bash
sudo nano /etc/systemd/system/streamapp.service
```

**Содержимое streamapp.service:**
```ini
[Unit]
Description=Gunicorn instance to serve Stream App
After=network.target

[Service]
User=streamapp
Group=streamapp
WorkingDirectory=/home/streamapp/stream-project/backend
Environment=PATH=/home/streamapp/stream-project/backend/venv/bin
EnvironmentFile=/home/streamapp/stream-project/backend/.env
ExecStart=/home/streamapp/stream-project/backend/venv/bin/gunicorn --config gunicorn.conf.py config.wsgi:application
ExecReload=/bin/kill -s HUP $MAINPID
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

### Запуск сервиса
```bash
sudo systemctl daemon-reload
sudo systemctl enable streamapp
sudo systemctl start streamapp
sudo systemctl status streamapp
```

---

## 8. Финальные проверки

### Проверка всех сервисов
```bash
# Проверка Django
sudo systemctl status streamapp

# Проверка Nginx
sudo systemctl status nginx

# Проверка SRS
docker ps | grep srs

# Проверка портов
sudo netstat -tlnp | grep -E ':80|:443|:8000|:8080|:1935|:1985'
```

### Тестирование API
```bash
# Проверка API бекенда
curl -H "Host: yourdomain.com" http://localhost:8000/api/streams/

# Проверка через внешний домен
curl https://yourdomain.com/api/streams/
```

### Тестирование SRS
```bash
# Проверка SRS API
curl http://localhost:1985/api/v1/summaries

# Проверка HLS endpoint
curl http://localhost:8080/
```

---

## 9. Мониторинг и логи

### Логи Django/Gunicorn
```bash
# Логи Gunicorn
sudo tail -f /var/log/gunicorn/error.log
sudo tail -f /var/log/gunicorn/access.log

# Логи systemd сервиса
sudo journalctl -u streamapp -f
```

### Логи Nginx
```bash
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### Логи SRS
```bash
# Логи Docker контейнера
docker logs -f srs-production

# Логи из файла
sudo tail -f /var/log/srs/srs.log
```

### Мониторинг ресурсов
```bash
# Использование CPU и памяти
htop

# Использование диска
df -h

# Сетевые соединения
ss -tulpn
```

---

## 🛠️ Решение типовых проблем

### Проблема: CORS ошибки
**Решение:** Проверьте настройки в `.env` файле бекенда:
```bash
CORS_ALLOW_ALL_ORIGINS=False
CORS_ALLOWED_ORIGINS=https://yourdomain.com
```

### Проблема: SRS не работает
**Решение:** 
1. Проверьте статус контейнера: `docker ps`
2. Проверьте логи: `docker logs srs-production`
3. Убедитесь что порты не заняты: `sudo netstat -tlnp | grep 1935`

### Проблема: 502 Bad Gateway
**Решение:**
1. Проверьте статус Gunicorn: `sudo systemctl status streamapp`
2. Проверьте логи: `sudo journalctl -u streamapp -f`
3. Проверьте конфигурацию Nginx: `sudo nginx -t`

### Проблема: Фронтенд не загружается
**Решение:**
1. Проверьте права доступа: `ls -la /var/www/streamapp`
2. Проверьте конфигурацию Nginx
3. Проверьте переменные окружения в `.env.production`

---

## 🔒 Безопасность

### SSL сертификаты через Let's Encrypt
```bash
# Установка Certbot
sudo apt install certbot python3-certbot-nginx

# Получение сертификата
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Автоматическое обновление
sudo crontab -e
# Добавьте строку:
0 12 * * * /usr/bin/certbot renew --quiet
```

### Дополнительные настройки безопасности
```bash
# Firewall
sudo ufw allow ssh
sudo ufw allow 80
sudo ufw allow 443
sudo ufw allow 1935  # RTMP
sudo ufw allow 8080  # HLS
sudo ufw enable

# Fail2Ban для защиты от брутфорса
sudo apt install fail2ban
sudo systemctl enable fail2ban
sudo systemctl start fail2ban
```

---

## ✅ Чек-лист финального запуска

- [ ] Все сервисы запущены и работают
- [ ] SSL сертификаты настроены
- [ ] Firewall настроен
- [ ] Переменные окружения заполнены корректно
- [ ] Логи не показывают ошибок
- [ ] API отвечает на запросы
- [ ] Фронтенд открывается в браузере
- [ ] SRS принимает RTMP стримы
- [ ] HLS воспроизведение работает
- [ ] Мониторинг настроен
- [ ] Резервное копирование настроено

---

**🎉 Поздравляем! Ваш Stream Project развёрнут на продакшене!**

Для поддержки и вопросов создавайте issues в репозитории проекта.
