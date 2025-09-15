# 🎬 Live Streaming Platform - Полная настройка

Система для live-стриминга с минимальной задержкой (1-2 секунды) на базе SRS + Django + React.

## 🏗️ Архитектура системы

```
Android (Larix) ──RTMP──> SRS Server ──HLS──> React Frontend
                              │
                              └──API──> Django Backend
```

## 🚀 Запущенные сервисы

### 1. SRS Media Server (Docker)
- **RTMP порт**: 1935 (прием стримов)
- **HTTP API**: 1985 (управление)
- **HLS раздача**: 8080 (просмотр)
- **Конфигурация**: `srs/conf/docker.conf`

### 2. Django Backend
- **Порт**: 8000
- **API**: http://127.0.0.1:8000/api/streams/
- **Функции**: Генерация stream_url, синхронизация с SRS

### 3. React Frontend  
- **Порт**: 5173
- **URL**: http://localhost:5173
- **Функции**: Video.js плеер с low-latency настройками

## 📱 Как начать стрим

### Вариант 1: Мобильное приложение (рекомендуется)
1. Скачайте **Larix Broadcaster** на Android/iOS
2. Настройте подключение:
   - **RTMP URL**: `rtmp://YOUR_IP:1935/live/mobile1`
   - **Stream Key**: оставьте пустым
3. Нажмите "Start Streaming"

### Вариант 2: OBS Studio
1. Откройте OBS Studio
2. Настройки → Трансляция:
   - **Сервис**: Пользовательский
   - **Сервер**: `rtmp://localhost:1935/live`
   - **Ключ потока**: `mobile1` (или `cam1`, `cam2`)

### Вариант 3: FFmpeg (для тестирования)
```bash
# Запуск тестового стрима
./test-stream.sh
```

## 🔧 Настройки для минимальной задержки

### SRS конфигурация (`srs/conf/docker.conf`):
- `hls_fragment: 1` - сегменты по 1 секунде
- `hls_window: 6` - окно 6 сегментов
- `hls_wait_keyframe: off` - не ждать ключевые кадры
- `min_latency: on` - режим минимальной задержки

### Video.js настройки:
- `autoplay: 'muted'` - автозапуск
- `liveui: true` - UI для live потоков
- `goalBufferLength: 1` - буфер 1 секунда
- `maxGoalBufferLength: 2` - максимум 2 секунды

## 📊 Мониторинг системы

### SRS статистика:
```bash
curl http://localhost:1985/api/v1/summaries
```

### Список активных стримов:
```bash
curl http://localhost:1985/api/v1/streams
```

### Django API:
```bash
# Все стримы
curl http://127.0.0.1:8000/api/streams/

# Детали стрима
curl http://127.0.0.1:8000/api/streams/mobile1/
```

## 🎥 HLS URLs для просмотра

После запуска стрима автоматически создаются:

- **mobile1**: http://localhost:8080/live/live/mobile1/index.m3u8
- **cam1**: http://localhost:8080/live/live/cam1/index.m3u8  
- **cam2**: http://localhost:8080/live/live/cam2/index.m3u8

## 🔄 Команды управления

### Запуск всех сервисов:
```bash
# SRS (если не запущен)
docker start srs-streaming

# Django Backend
cd backend && python3 manage.py runserver 8000 &

# React Frontend  
cd frontend && npm run dev &
```

### Проверка статуса:
```bash
# Контейнеры Docker
docker ps

# SRS логи
docker logs srs-streaming

# Django процессы
ps aux | grep manage.py
```

### Остановка:
```bash
# Остановка SRS
docker stop srs-streaming

# Остановка Django/React
pkill -f "manage.py runserver"
pkill -f "npm run dev"
```

## 🎯 Особенности low-latency стриминга

### Клиентские настройки (Larix/OBS):
- **Keyframe interval**: 1 секунда
- **Preset**: ultrafast/veryfast
- **Tune**: zerolatency
- **Bitrate**: 1000-3000 kbps
- **Buffer size**: равен bitrate

### Серверные оптимизации:
- Отключение DVR записи
- Минимальные буферы
- Отключение кеширования
- TCP_NODELAY включен

## 📋 Troubleshooting

### Высокая задержка (>5 секунд):
1. Проверьте настройки keyframe interval в стримере
2. Уменьшите буферы в video.js
3. Проверьте сетевую задержку

### Прерывистое воспроизведение:
1. Увеличьте bitrate в стримере
2. Проверьте стабильность сети
3. Увеличьте `hls_window` до 8-10

### Стрим не появляется:
1. Проверьте RTMP подключение: `curl http://localhost:1985/api/v1/streams`
2. Проверьте логи SRS: `docker logs srs-streaming`
3. Убедитесь что порты открыты

## 🔧 Кастомизация

### Добавление нового стрима:
1. Создайте запись в Django admin
2. Используйте `stream_key` как название в RTMP URL
3. HLS автоматически появится по адресу `/live/{stream_key}/index.m3u8`

### Изменение качества:
- Измените `hls_fragment` в srs.conf (1-10 секунд)
- Перезапустите SRS: `docker restart srs-streaming`

## 📈 Масштабирование

Для production использования:
1. Настройте NGINX перед SRS для SSL/CDN
2. Используйте внешнюю БД вместо SQLite
3. Добавьте Redis для кеширования
4. Настройте мониторинг (Prometheus/Grafana)

## ✅ Итоговый результат

🎉 **Готовая система live-стриминга с минимальной задержкой 1-2 секунды!**

- ✅ SRS медиасервер настроен и работает
- ✅ Django API интегрирован с SRS  
- ✅ React frontend с оптимизированным video.js
- ✅ Поддержка мобильных стримов (Larix)
- ✅ Автоматическое переключение между стримами
- ✅ Real-time синхронизация статуса
- ✅ Адаптивный UI с live-индикаторами 