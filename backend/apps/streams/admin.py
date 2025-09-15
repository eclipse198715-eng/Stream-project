from django.contrib import admin
from django.utils.html import format_html
from django.utils import timezone

from .models import Stream


@admin.register(Stream)
class StreamAdmin(admin.ModelAdmin):
    """Админ-панель для управления стримами."""
    
    list_display = ['name', 'stream_key', 'is_active', 'resolution', 'fps', 'started_at']
    list_filter = ['is_active', 'resolution', 'fps']
    search_fields = ['name', 'stream_key', 'description']
    readonly_fields = ['created_at', 'updated_at']
    
    fieldsets = (
        ('Основная информация', {
            'fields': ('name', 'stream_key', 'description')
        }),
        ('Настройки видео', {
            'fields': ('resolution', 'fps')
        }),
        ('Статус', {
            'fields': ('is_active', 'started_at')
        }),
        ('Системная информация', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )
    
    actions = ['activate_streams', 'deactivate_streams']
    
    def status_display(self, obj):
        """Отображение статуса стрима с цветом."""
        if obj.is_active:
            color = 'green'
            status = '🟢 Активен'
        else:
            color = 'red'
            status = '🔴 Неактивен'
        
        return format_html(
            '<span style="color: {};">{}</span>',
            color,
            status
        )
    status_display.short_description = 'Статус'
    
    def started_at_display(self, obj):
        """Отображение времени запуска."""
        if obj.started_at:
            now = timezone.now()
            diff = now - obj.started_at
            hours = int(diff.total_seconds() // 3600)
            minutes = int((diff.total_seconds() % 3600) // 60)
            
            duration = f"{hours}ч {minutes}м назад"
            return format_html(
                '{}<br><small style="color: gray;">{}</small>',
                obj.started_at.strftime('%d.%m.%Y %H:%M'),
                duration
            )
        return '-'
    started_at_display.short_description = 'Время запуска'
    
    def stream_url_display(self, obj):
        """Отображение ссылки на стрим."""
        if obj.is_active:
            url = generate_stream_url(obj.stream_key)
            return format_html(
                '<a href="{}" target="_blank" style="color: blue;">🔗 Открыть стрим</a>',
                url
            )
        return '-'
    stream_url_display.short_description = 'Ссылка на стрим'
    
    def activate_streams(self, request, queryset):
        """Активация выбранных стримов."""
        updated = 0
        for stream in queryset:
            if not stream.is_active:
                stream.is_active = True
                stream.started_at = timezone.now()
                stream.save()
                updated += 1
        
        self.message_user(
            request,
            f'Активировано стримов: {updated}'
        )
    activate_streams.short_description = 'Активировать выбранные стримы'
    
    def deactivate_streams(self, request, queryset):
        """Деактивация выбранных стримов."""
        updated = 0
        for stream in queryset:
            if stream.is_active:
                stream.is_active = False
                stream.started_at = None
                stream.save()
                updated += 1
        
        self.message_user(
            request,
            f'Деактивировано стримов: {updated}'
        )
    deactivate_streams.short_description = 'Деактивировать выбранные стримы'
