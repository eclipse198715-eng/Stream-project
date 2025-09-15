#!/bin/bash

# Скрипт для автоматического запуска всех сервисов
# Использование: ./scripts/start_services.sh

set -e

echo "🚀 Запуск всех сервисов..."

# Переходим в корневую директорию проекта
cd "$(dirname "$0")/.."

# Проверяем, что мы в правильной директории
if [ ! -f "backend/manage.py" ]; then
    echo "❌ Ошибка: не найден backend/manage.py"
    exit 1
fi

# Функция для проверки, запущен ли процесс
check_process() {
    local process_name=$1
    if pgrep -f "$process_name" > /dev/null; then
        return 0
    else
        return 1
    fi
}

# Функция для остановки процесса
stop_process() {
    local process_name=$1
    if check_process "$process_name"; then
        echo "🛑 Останавливаем $process_name..."
        pkill -f "$process_name"
        sleep 2
    fi
}

# Останавливаем существующие процессы
echo "🧹 Очистка существующих процессов..."
stop_process "start_sync_service"
stop_process "npm start"
stop_process "python.*manage.py runserver"

# Запускаем Django сервер
echo "🐍 Запуск Django сервера..."
cd backend
if ! check_process "manage.py runserver"; then
    nohup python3 manage.py runserver 0.0.0.0:8000 > ../logs/django.log 2>&1 &
    echo "✅ Django сервер запущен (PID: $!)"
else
    echo "⚠️ Django сервер уже запущен"
fi

# Запускаем сервис синхронизации
echo "🔄 Запуск сервиса синхронизации..."
if ! check_process "start_sync_service"; then
    nohup python3 manage.py start_sync_service --interval 3 > ../logs/sync_service.log 2>&1 &
    echo "✅ Сервис синхронизации запущен (PID: $!)"
else
    echo "⚠️ Сервис синхронизации уже запущен"
fi

cd ..

# Запускаем фронтенд
echo "⚛️ Запуск React приложения..."
cd frontend
if ! check_process "npm start"; then
    nohup npm start > ../logs/frontend.log 2>&1 &
    echo "✅ React приложение запущено (PID: $!)"
else
    echo "⚠️ React приложение уже запущено"
fi

cd ..

# Создаем директорию для логов если её нет
mkdir -p logs

echo ""
echo "🎉 Все сервисы запущены!"
echo ""
echo "📊 Статус сервисов:"
echo "  Django API:     http://localhost:8000"
echo "  React App:      http://localhost:3000"
echo "  SRS Server:     http://localhost:1985"
echo ""
echo "📝 Логи:"
echo "  Django:         logs/django.log"
echo "  Sync Service:   logs/sync_service.log"
echo "  Frontend:       logs/frontend.log"
echo ""
echo "🛑 Для остановки всех сервисов: ./scripts/stop_services.sh"
echo ""
