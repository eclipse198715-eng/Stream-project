#!/bin/bash

# 🔍 Скрипт проверки состояния Stream Project

# Цвета для вывода
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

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

echo "🔍 Проверка состояния Stream Project"
echo "=================================="

# Проверка системных сервисов
print_info "Проверка системных сервисов:"
services=("nginx" "streamapp")
for service in "${services[@]}"; do
    if sudo systemctl is-active --quiet "$service"; then
        status=$(sudo systemctl show -p ActiveState --value "$service")
        print_success "$service: $status"
    else
        print_error "$service: не активен"
    fi
done

# Проверка Docker контейнеров
print_info "Проверка Docker контейнеров:"
if docker ps --format "table {{.Names}}\t{{.Status}}" | grep -q srs; then
    docker ps --format "table {{.Names}}\t{{.Status}}" | grep srs | while read line; do
        print_success "SRS: $line"
    done
else
    print_error "SRS контейнер не найден"
fi

# Проверка портов
print_info "Проверка портов:"
ports=("80:HTTP" "443:HTTPS" "8000:Django" "8080:SRS-HTTP" "1935:RTMP" "1985:SRS-API")
for port_info in "${ports[@]}"; do
    port=$(echo $port_info | cut -d: -f1)
    service=$(echo $port_info | cut -d: -f2)
    if sudo netstat -tlnp | grep -q ":$port "; then
        print_success "$service (порт $port): открыт"
    else
        print_warning "$service (порт $port): не открыт"
    fi
done

# Проверка API endpoints
print_info "Проверка API endpoints:"

# Django API
if curl -f -s http://localhost:8000/api/streams/ >/dev/null; then
    print_success "Django API: доступно"
else
    print_error "Django API: недоступно"
fi

# SRS API
if curl -f -s http://localhost:1985/api/v1/summaries >/dev/null; then
    print_success "SRS API: доступно"
else
    print_error "SRS API: недоступно"
fi

# SRS HTTP
if curl -f -s http://localhost:8080/ >/dev/null; then
    print_success "SRS HTTP: доступно"
else
    print_error "SRS HTTP: недоступно"
fi

# Проверка файлов
print_info "Проверка файлов:"

# Фронтенд
if [ -f "/var/www/streamapp/index.html" ]; then
    print_success "Фронтенд: развёрнут"
else
    print_error "Фронтенд: файлы не найдены"
fi

# Конфигурации
configs=(
    "/home/$(whoami)/stream-project/backend/.env:Backend config"
    "/home/$(whoami)/stream-project/frontend/.env.production:Frontend config"
    "/etc/nginx/sites-enabled/streamapp:Nginx config"
    "/etc/systemd/system/streamapp.service:Systemd service"
)

for config in "${configs[@]}"; do
    file=$(echo $config | cut -d: -f1)
    desc=$(echo $config | cut -d: -f2)
    if [ -f "$file" ]; then
        print_success "$desc: найден"
    else
        print_warning "$desc: не найден ($file)"
    fi
done

# Проверка логов на ошибки
print_info "Проверка логов на ошибки (последние 10 строк):"

# Gunicorn логи
if [ -f "/var/log/gunicorn/error.log" ]; then
    error_count=$(tail -10 /var/log/gunicorn/error.log 2>/dev/null | grep -i error | wc -l)
    if [ "$error_count" -gt 0 ]; then
        print_warning "Gunicorn: найдено $error_count ошибок в последних 10 строках"
    else
        print_success "Gunicorn: ошибок не найдено"
    fi
else
    print_warning "Gunicorn: лог файл не найден"
fi

# Nginx логи
nginx_errors=$(sudo tail -10 /var/log/nginx/error.log 2>/dev/null | wc -l)
if [ "$nginx_errors" -gt 0 ]; then
    print_warning "Nginx: найдено $nginx_errors записей в логе ошибок"
else
    print_success "Nginx: ошибок не найдено"
fi

# SRS логи
if docker ps | grep -q srs-production; then
    srs_errors=$(docker logs --tail 10 srs-production 2>&1 | grep -i error | wc -l)
    if [ "$srs_errors" -gt 0 ]; then
        print_warning "SRS: найдено $srs_errors ошибок в логах"
    else
        print_success "SRS: ошибок не найдено"
    fi
fi

# Проверка места на диске
print_info "Проверка места на диске:"
disk_usage=$(df -h / | awk 'NR==2 {print $5}' | sed 's/%//')
if [ "$disk_usage" -gt 80 ]; then
    print_warning "Диск заполнен на $disk_usage%"
elif [ "$disk_usage" -gt 90 ]; then
    print_error "Диск заполнен на $disk_usage% - критично!"
else
    print_success "Диск заполнен на $disk_usage%"
fi

# Проверка памяти
print_info "Использование памяти:"
memory_usage=$(free | awk 'FNR==2{printf "%.0f", $3/($3+$4)*100}')
if [ "$memory_usage" -gt 80 ]; then
    print_warning "Память используется на $memory_usage%"
else
    print_success "Память используется на $memory_usage%"
fi

echo ""
print_info "Проверка завершена!"
print_info "Для просмотра логов используйте:"
echo "  sudo journalctl -u streamapp -f    # Логи Django"
echo "  sudo tail -f /var/log/nginx/error.log    # Логи Nginx" 
echo "  docker logs -f srs-production    # Логи SRS"
