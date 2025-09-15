#!/bin/bash

# Скрипт для остановки всех сервисов
# Использование: ./scripts/stop_services.sh

echo "🛑 Остановка всех сервисов..."

# Функция для остановки процесса
stop_process() {
    local process_name=$1
    local display_name=$2
    
    if pgrep -f "$process_name" > /dev/null; then
        echo "🛑 Останавливаем $display_name..."
        pkill -f "$process_name"
        sleep 1
        if pgrep -f "$process_name" > /dev/null; then
            echo "⚠️ Принудительная остановка $display_name..."
            pkill -9 -f "$process_name"
        fi
        echo "✅ $display_name остановлен"
    else
        echo "ℹ️ $display_name не запущен"
    fi
}

# Останавливаем все сервисы
stop_process "start_sync_service" "Сервис синхронизации"
stop_process "npm start" "React приложение"
stop_process "python.*manage.py runserver" "Django сервер"

echo ""
echo "🎉 Все сервисы остановлены!"
echo ""
