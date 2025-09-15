"""View для получения списка стримов."""

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator

from ..models import Stream
from ..serializers.get_stream_list import GetStreamListSerializer
from ..utils.services import sync_streams_with_srs, create_demo_streams


@method_decorator(csrf_exempt, name='dispatch')
class GetStreamListView(APIView):
    """
    Получение списка всех стримов с синхронизацией с SRS сервером.
    """
    
    def get(self, request):
        """
        Возвращает список всех стримов с актуальным статусом из SRS.
        
        Returns:
            JSON со списком стримов
        """
        print("📡 Запрос списка стримов - синхронизируем с SRS...")
        
        # Создаем демо-стримы если их нет
        if not Stream.objects.exists():
            print("🏗️ Создаем демо-стримы...")
            create_demo_streams()
        
        # Синхронизируем статус стримов с SRS
        try:
            active_count = sync_streams_with_srs()
            print(f"✅ Синхронизация завершена, активных стримов: {active_count}")
        except Exception as e:
            print(f"❌ Ошибка синхронизации с SRS: {e}")
        
        # Получаем все стримы из базы
        streams = Stream.objects.all().order_by('-is_active', 'name')
        
        print(f"📋 Возвращаем {streams.count()} стримов")
        
        # Сериализуем данные
        serializer = GetStreamListSerializer(streams, many=True)
        
        return Response(serializer.data, status=status.HTTP_200_OK) 