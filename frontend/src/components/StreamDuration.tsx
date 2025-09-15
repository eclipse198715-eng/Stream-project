import React, { useState, useEffect, useCallback } from 'react'

interface StreamDurationProps {
  startedAt?: string | null
  isActive: boolean
  endedAt?: string | null // Добавляем время окончания
  className?: string
}

export const StreamDuration: React.FC<StreamDurationProps> = ({ 
  startedAt, 
  isActive,
  endedAt,
  className = ''
}) => {
  const [duration, setDuration] = useState<string>('00:00')

  // Форматирование времени
  const formatDuration = useCallback((seconds: number): string => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)
    
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }, [])

  // Вычисление длительности стрима
  const calculateDuration = useCallback(() => {
    if (!startedAt) {
      setDuration('--:--')
      return
    }

    try {
      const startTime = new Date(startedAt).getTime()
      let endTime: number
      
      if (isActive) {
        // Для активных стримов используем текущее время
        endTime = Date.now()
      } else if (endedAt) {
        // Для завершенных стримов используем время окончания
        endTime = new Date(endedAt).getTime()
      } else {
        // Если стрим неактивен но нет времени окончания, используем текущее время
        endTime = Date.now()
      }
      
      const diffInSeconds = Math.floor((endTime - startTime) / 1000)
      
      if (diffInSeconds < 0) {
        setDuration('00:00')
        return
      }

      setDuration(formatDuration(diffInSeconds))
    } catch (error) {
      console.error('Ошибка при вычислении длительности стрима:', error)
      setDuration('--:--')
    }
  }, [startedAt, isActive, endedAt, formatDuration])

  // Обновление длительности
  useEffect(() => {
    calculateDuration()

    // Обновляем только для активных стримов
    if (!isActive || !startedAt) {
      return
    }

    const interval = setInterval(calculateDuration, 1000)
    return () => clearInterval(interval)
  }, [startedAt, isActive, endedAt, calculateDuration])

  const getTooltipText = () => {
    if (!startedAt) return 'Время начала неизвестно'
    
    const startText = `Начат: ${new Date(startedAt).toLocaleString('ru-RU')}`
    
    if (!isActive && endedAt) {
      const endText = `Завершен: ${new Date(endedAt).toLocaleString('ru-RU')}`
      return `${startText}\n${endText}`
    }
    
    return startText
  }

  return (
    <span className={className} title={getTooltipText()}>
      {duration}
    </span>
  )
} 