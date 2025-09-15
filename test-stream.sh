#!/bin/bash

# Демонстрационный скрипт для тестирования live-стриминга
# Требует установки FFmpeg

RTMP_URL="rtmp://localhost:1935/live"
STREAM_KEY="mobile1"

echo "🎬 Запуск тестового live-стрима..."
echo "RTMP URL: $RTMP_URL/$STREAM_KEY"
echo ""
echo "Настройки для минимальной задержки:"
echo "- Keyframe interval: 1 секунда"
echo "- Bitrate: 2000 kbps"
echo "- FPS: 30"
echo "- Preset: ultrafast"
echo ""

# Проверяем установлен ли FFmpeg
if ! command -v ffmpeg &> /dev/null; then
    echo "❌ FFmpeg не найден. Установите FFmpeg:"
    echo "   macOS: brew install ffmpeg"
    echo "   Ubuntu: apt install ffmpeg"
    echo "   Windows: скачайте с https://ffmpeg.org/download.html"
    exit 1
fi

# Создаем тестовое видео (цветные полосы с движущимся счетчиком)
echo "🔴 Запускаем тестовый live-стрим..."
echo "Для остановки нажмите Ctrl+C"
echo ""

ffmpeg -f lavfi \
  -i "testsrc2=size=1280x720:rate=30,drawtext=text='LIVE STREAM %{localtime}':fontcolor=white:fontsize=60:x=10:y=10" \
  -c:v libx264 \
  -preset ultrafast \
  -tune zerolatency \
  -keyint_min 30 \
  -g 30 \
  -sc_threshold 0 \
  -b:v 2000k \
  -maxrate 2000k \
  -bufsize 2000k \
  -c:a aac \
  -b:a 128k \
  -ac 2 \
  -ar 44100 \
  -f flv \
  "$RTMP_URL/$STREAM_KEY" 