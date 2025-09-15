"""URL маршруты для приложения streams."""

from django.urls import path
from .views.get_stream_list import GetStreamListView
from .views.get_stream_detail import GetStreamDetailView
from .views.get_stream_recordings import GetStreamRecordingsView, GetAllRecordingsView
from .views.get_recording_frames import GetRecordingFramesView
from .views.download_recording import DownloadRecordingView, GetRecordingDownloadInfoView
from .views.get_recording_detail import GetRecordingDetailView

app_name = 'streams'

urlpatterns = [
    # Список всех стримов
    path('', GetStreamListView.as_view(), name='stream-list'),
    
    # Детальная информация о стриме
    path('<str:stream_key>/', GetStreamDetailView.as_view(), name='stream-detail'),
]

# URL маршруты для записей
recording_urlpatterns = [
    # Все записи (с пагинацией)
    path('recordings/', GetAllRecordingsView.as_view(), name='recordings-list'),
    
    # Записи конкретного стрима
    path('recordings/stream/<str:stream_key>/', GetStreamRecordingsView.as_view(), name='stream-recordings'),
    
    # Детали записи
    path('recordings/<uuid:recording_id>/', GetRecordingDetailView.as_view(), name='recording-detail'),
    
    # Скачивание записи
    path('recordings/<uuid:recording_id>/download/', DownloadRecordingView.as_view(), name='recording-download'),
    
    # Информация о скачивании записи
    path('recordings/<uuid:recording_id>/download/info/', GetRecordingDownloadInfoView.as_view(), name='recording-download-info'),
    
    # Кадры записи (покадровая навигация)
    path('recordings/<uuid:recording_id>/frames/', GetRecordingFramesView.as_view(), name='recording-frames'),
]

# Объединяем маршруты
urlpatterns += recording_urlpatterns 