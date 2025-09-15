# 🚀 Руководство по запуску Stream Project

## 📋 Требования

- **Python 3.8+**
- **Node.js 16+** 
- **FFmpeg** (для записи видео)
- **SRS сервер** (для live streaming)

## ⚡ Быстрый запуск

### 1️⃣ Backend (Django)

```bash
cd backend

# Установка зависимостей
pip install -r requirements.txt

# Применение миграций
python manage.py migrate

# Создание демо-данных
python manage.py setup_demo_data --clean

# Запуск сервера
python manage.py runserver 8000
```

### 2️⃣ Frontend (React)

```bash
cd frontend

# Установка зависимостей
npm install

# Запуск в режиме разработки
npm start
```

### 3️⃣ Открыть приложение

```
http://localhost:3000
```

## 🎬 Функционал записей стримов

### Основные возможности:
- **Автоматическая запись** стримов по 30-минутным сегментам
- **Покадровый просмотр** записей (клавиша V)
- **Расширенные контролы** плеера
- **Скачивание записей** в оригинальном качестве
- **Горячие клавиши** для управления

### Управление плеером:
- **Space** - пауза/воспроизведение
- **V** - покадровый режим  
- **← →** - навигация (±5с или ±1 кадр)
- **F** - полноэкранный режим
- **M** - выключить/включить звук

### Как использовать:
1. Выберите стрим в правой панели
2. Внизу появится список записей
3. Кликните на запись для просмотра
4. Используйте покадровую навигацию кнопкой **V**

## 🔧 Настройка продакшена

### SRS Server
```bash
# Запуск SRS для live streaming
docker run --rm -it -p 1935:1935 -p 8080:8080 \
  ossrs/srs:4 ./objs/srs -c conf/docker.conf
```

### FFmpeg для записи
```python
# backend/config/settings.py
RECORDINGS_DIR = '/path/to/recordings/'
SRS_CONFIG = {
    'HLS_BASE_URL': 'http://localhost:8080/live',
    'API_HOST': 'localhost', 
    'API_PORT': '1985'
}
```

## 📊 API Endpoints

```
GET  /api/streams/                           # Список стримов
GET  /api/streams/{key}/                     # Детали стрима
GET  /api/streams/recordings/stream/{key}/   # Записи стрима
GET  /api/streams/recordings/{id}/frames/    # Кадры записи
GET  /api/streams/recordings/{id}/download/  # Скачать запись
```

## 🎯 Демо-режим

В текущей версии используется **демо-плеер** который показывает:
- ✅ Полный интерфейс с всеми контролами
- ✅ Покадровую навигацию и временную шкалу  
- ✅ Симуляцию воспроизведения
- ✅ Все горячие клавиши

Для перехода к реальным видео замените `DemoRecordingPlayer` на `RecordingPlayer` в `Home.tsx`.

## ⚠️ Устранение неполадок

### Порт уже занят
```bash
# Освободить порт 3000
lsof -ti:3000 | xargs kill -9

# Освободить порт 8000  
lsof -ti:8000 | xargs kill -9
```

### Ошибки миграций
```bash
cd backend
python manage.py makemigrations
python manage.py migrate
```

### Проблемы с зависимостями
```bash
# Backend
pip install --upgrade -r requirements.txt

# Frontend
cd frontend
rm -rf node_modules package-lock.json
npm install
```

## 🎉 Готово!

Система готова к использованию:
- **Backend**: http://localhost:8000
- **Frontend**: http://localhost:3000  
- **API Docs**: http://localhost:8000/api/

Все записи стримов автоматически сохраняются и доступны для просмотра с расширенными возможностями навигации.
