# ⚡ Быстрый запуск на продакшене

## Кратко: что нужно сделать

### 1. Подготовка
```bash
# Обновите сервер
sudo apt update && sudo apt upgrade -y

# Установите зависимости
sudo apt install -y python3 python3-pip python3-venv nginx git curl docker.io nodejs npm

# Клонируйте проект
git clone <your-repo> stream-project && cd stream-project
```

### 2. Настройте переменные окружения

**Backend (`backend/.env`):**
```bash
SECRET_KEY=your-secret-key-50-chars
DEBUG=False
ALLOWED_HOSTS=yourdomain.com,www.yourdomain.com

SRS_RTMP_HOST=yourdomain.com
SRS_HTTP_HOST=yourdomain.com
SRS_API_HOST=yourdomain.com
SRS_HLS_BASE_URL=https://yourdomain.com:8080/live
SRS_RTMP_BASE_URL=rtmp://yourdomain.com:1935/live

CORS_ALLOW_ALL_ORIGINS=False
CORS_ALLOWED_ORIGINS=https://yourdomain.com
```

**Frontend (`frontend/.env.production`):**
```bash
REACT_APP_API_URL=https://yourdomain.com
REACT_APP_SRS_BASE_URL=https://yourdomain.com:8080
GENERATE_SOURCEMAP=false
```

### 3. Запустите бекенд
```bash
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py collectstatic --noinput
```

### 4. Соберите фронтенд
```bash
cd ../frontend
npm install && npm run build
sudo cp -r build/* /var/www/streamapp/
```

### 5. Запустите SRS
```bash
cd ../srs
docker-compose -f docker-compose.production.yml up -d
```

### 6. Настройте Nginx
- Скопируйте конфигурацию из `PRODUCTION_DEPLOYMENT.md`
- Замените `yourdomain.com` на ваш домен
- Получите SSL сертификат через Let's Encrypt

### 7. Настройте Gunicorn
- Создайте systemd сервис из `PRODUCTION_DEPLOYMENT.md`
- Запустите: `sudo systemctl start streamapp`

## Полная инструкция
Смотрите `PRODUCTION_DEPLOYMENT.md` для детального описания всех шагов.

## Проверка работы
- Фронтенд: `https://yourdomain.com`
- API: `https://yourdomain.com/api/streams/`
- SRS: `https://yourdomain.com:8080`
- RTMP: `rtmp://yourdomain.com:1935/live/your_stream_key`
