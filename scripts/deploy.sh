#!/bin/bash

# 🚀 Скрипт автоматического деплоя Stream Project на продакшен

set -e  # Выход при любой ошибке

# Цвета для вывода
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Функции для красивого вывода
print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Проверка что скрипт запущен от правильного пользователя
if [ "$EUID" -eq 0 ]; then
    print_error "Не запускайте этот скрипт от root! Используйте обычного пользователя."
    exit 1
fi

print_info "Начинаем деплой Stream Project..."

# Переменные
PROJECT_DIR="/home/$(whoami)/stream-project"
BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"
SRS_DIR="$PROJECT_DIR/srs"
NGINX_SITE_DIR="/var/www/streamapp"

# Проверка наличия проекта
if [ ! -d "$PROJECT_DIR" ]; then
    print_error "Проект не найден в $PROJECT_DIR"
    exit 1
fi

cd "$PROJECT_DIR"

# Обновление кода
print_info "Обновляем код из репозитория..."
git pull origin main
print_success "Код обновлён"

# Деплой бекенда
print_info "Деплой бекенда..."
cd "$BACKEND_DIR"

# Активация виртуального окружения
if [ ! -d "venv" ]; then
    print_info "Создаём виртуальное окружение..."
    python3 -m venv venv
fi

source venv/bin/activate

# Установка зависимостей
print_info "Устанавливаем зависимости Python..."
pip install -r requirements.txt

# Применение миграций
print_info "Применяем миграции БД..."
python manage.py migrate

# Сбор статических файлов
print_info "Собираем статические файлы..."
python manage.py collectstatic --noinput

print_success "Бекенд готов"

# Деплой фронтенда
print_info "Деплой фронтенда..."
cd "$FRONTEND_DIR"

# Установка зависимостей
print_info "Устанавливаем зависимости Node.js..."
npm ci

# Сборка продакшен версии
print_info "Собираем продакшен версию фронтенда..."
npm run build

# Копирование в nginx
print_info "Копируем файлы в веб-директорию..."
sudo mkdir -p "$NGINX_SITE_DIR"
sudo cp -r build/* "$NGINX_SITE_DIR/"
sudo chown -R www-data:www-data "$NGINX_SITE_DIR"

print_success "Фронтенд готов"

# Деплой SRS
print_info "Перезапускаем SRS медиа сервер..."
cd "$SRS_DIR"

# Создание необходимых папок
mkdir -p data/live data/recording
mkdir -p /var/log/srs 2>/dev/null || true

# Перезапуск SRS
if docker-compose -f docker-compose.production.yml ps | grep -q srs-production; then
    print_info "Останавливаем старый контейнер SRS..."
    docker-compose -f docker-compose.production.yml down
fi

print_info "Запускаем новый контейнер SRS..."
docker-compose -f docker-compose.production.yml up -d

# Ожидание запуска SRS
print_info "Ожидаем запуска SRS..."
sleep 10

# Проверка SRS
if curl -f http://localhost:1985/api/v1/summaries >/dev/null 2>&1; then
    print_success "SRS запущен и работает"
else
    print_warning "SRS может ещё запускаться, проверьте статус через 30 секунд"
fi

# Перезапуск сервисов
print_info "Перезапускаем системные сервисы..."

# Перезапуск Gunicorn
if sudo systemctl is-active --quiet streamapp; then
    print_info "Перезапускаем Gunicorn..."
    sudo systemctl restart streamapp
    sleep 3
    if sudo systemctl is-active --quiet streamapp; then
        print_success "Gunicorn перезапущен"
    else
        print_error "Ошибка перезапуска Gunicorn"
        sudo systemctl status streamapp
        exit 1
    fi
else
    print_warning "Сервис streamapp не запущен, попробуйте запустить: sudo systemctl start streamapp"
fi

# Перезапуск Nginx
print_info "Перезагружаем Nginx..."
sudo nginx -t
if [ $? -eq 0 ]; then
    sudo systemctl reload nginx
    print_success "Nginx перезагружен"
else
    print_error "Ошибка в конфигурации Nginx"
    exit 1
fi

# Финальные проверки
print_info "Проводим финальные проверки..."

# Проверка статуса сервисов
services=("nginx" "streamapp")
for service in "${services[@]}"; do
    if sudo systemctl is-active --quiet "$service"; then
        print_success "$service работает"
    else
        print_error "$service не работает!"
        sudo systemctl status "$service"
    fi
done

# Проверка Docker контейнера
if docker ps | grep -q srs-production; then
    print_success "SRS контейнер запущен"
else
    print_error "SRS контейнер не запущен!"
    docker ps -a | grep srs
fi

# Проверка портов
print_info "Проверяем открытые порты..."
ports=("80" "443" "8000" "8080" "1935" "1985")
for port in "${ports[@]}"; do
    if sudo netstat -tlnp | grep -q ":$port "; then
        print_success "Порт $port открыт"
    else
        print_warning "Порт $port может быть не открыт"
    fi
done

# Проверка API
print_info "Проверяем API..."
if curl -f http://localhost:8000/api/streams/ >/dev/null 2>&1; then
    print_success "API бекенда отвечает"
else
    print_warning "API бекенда может быть недоступно"
fi

# Проверка фронтенда
if [ -f "$NGINX_SITE_DIR/index.html" ]; then
    print_success "Фронтенд развёрнут"
else
    print_error "Файлы фронтенда не найдены"
fi

print_success "🎉 Деплой завершён!"
print_info "Проверьте работу сайта в браузере"
print_info "Логи можно посмотреть командами:"
echo "  - sudo journalctl -u streamapp -f"
echo "  - sudo tail -f /var/log/nginx/error.log"
echo "  - docker logs -f srs-production"
