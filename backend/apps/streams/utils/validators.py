"""Валидаторы для стримов."""

import re
from django.core.exceptions import ValidationError
from django.utils.translation import gettext_lazy as _

from .constants import (
    STREAM_KEY_PATTERN,
    SUPPORTED_RESOLUTIONS,
    SUPPORTED_FPS,
    MAX_STREAM_KEY_LENGTH,
    MAX_STREAM_NAME_LENGTH
)


def validate_stream_key(value):
    """Валидация stream_key."""
    if not value:
        raise ValidationError(_("Stream key не может быть пустым"))
    
    if len(value) > MAX_STREAM_KEY_LENGTH:
        raise ValidationError(
            _(f"Stream key не может быть длиннее {MAX_STREAM_KEY_LENGTH} символов")
        )
    
    if not re.match(STREAM_KEY_PATTERN, value):
        raise ValidationError(
            _("Stream key может содержать только буквы, цифры, дефисы и подчёркивания")
        )


def validate_stream_name(value):
    """Валидация названия стрима."""
    if not value or not value.strip():
        raise ValidationError(_("Название стрима не может быть пустым"))
    
    if len(value) > MAX_STREAM_NAME_LENGTH:
        raise ValidationError(
            _(f"Название стрима не может быть длиннее {MAX_STREAM_NAME_LENGTH} символов")
        )


def validate_resolution(value):
    """Валидация разрешения стрима."""
    if value not in SUPPORTED_RESOLUTIONS:
        raise ValidationError(
            _(f"Разрешение должно быть одним из: {', '.join(SUPPORTED_RESOLUTIONS)}")
        )


def validate_fps(value):
    """Валидация FPS стрима."""
    if value not in SUPPORTED_FPS:
        raise ValidationError(
            _(f"FPS должно быть одним из: {', '.join(map(str, SUPPORTED_FPS))}")
        )


def validate_stream_key_uniqueness(stream_key, exclude_id=None):
    """Проверка уникальности stream_key."""
    from ..models import Stream
    
    queryset = Stream.objects.filter(stream_key=stream_key)
    if exclude_id:
        queryset = queryset.exclude(id=exclude_id)
    
    if queryset.exists():
        raise ValidationError(_("Стрим с таким ключом уже существует")) 