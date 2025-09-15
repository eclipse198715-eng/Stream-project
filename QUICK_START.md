# ⚡ Быстрый старт Live Stream Platform

## 🚀 Запуск за 5 минут

### 1. Предварительные требования
```bash
# Проверьте наличие:
node --version    # >= 18.0.0
python3 --version # >= 3.8  
docker --version  # любая версия
```

### 2. Клонирование и переход в проект
```bash
git clone <repository-url>
cd stream-project
```

### 3. Запуск SRS Media Server
```bash
docker run --rm -it -p 1935:1935 -p 8080:8080 -p 1985:1985 \
  -v $(pwd)/srs/conf:/usr/local/srs/conf \
  ossrs/srs:5 ./objs/srs -c conf/docker.conf
```

### 4. Запуск Backend (новый терминал)
```bash
cd backend
python3 -m venv venv
source venv/bin/activate  # Linux/Mac
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

### 5. Запуск Frontend (новый терминал)  
```bash
cd frontend
npm install
npm start
```

### 6. Тестирование стрима
```bash
# Запуск тестового стрима
ffmpeg -re -f lavfi -i testsrc2=duration=10:size=1280x720:rate=30 \
  -f lavfi -i sine=frequency=1000:duration=10 \
  -c:v libx264 -c:a aac -f flv rtmp://localhost:1935/live/mobile1
```

### 7. Проверка работы
- **Frontend**: http://localhost:3000
- **API**: http://localhost:8000/api/streams/
- **SRS**: http://localhost:1985/api/v1/summaries

## ✅ Готово!
Ваша платформа для live стриминга запущена и готова к работе! 