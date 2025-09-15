import React, { useState, useEffect } from 'react'
import { StreamRecordingsListType, StreamRecordingType } from '../types'
import { getStreamRecordings, formatFileSize, formatDuration, downloadRecording } from '../services/recordings'

interface RecordingsListProps {
  streamKey?: string
  streamName?: string
  onRecordingSelect?: (recording: StreamRecordingType) => void
  className?: string
}

export const RecordingsList: React.FC<RecordingsListProps> = ({
  streamKey,
  streamName,
  onRecordingSelect,
  className = ''
}) => {
  const [recordings, setRecordings] = useState<StreamRecordingsListType | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [selectedRecording, setSelectedRecording] = useState<string | null>(null)
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set())
  const [newRecordingsCount, setNewRecordingsCount] = useState(0)
  const [lastKnownCount, setLastKnownCount] = useState(0)

  // Загрузка записей при изменении стрима
  useEffect(() => {
    if (streamKey) {
      loadRecordings()
    } else {
      setRecordings(null)
    }
  }, [streamKey])

  // Автоматическое обновление записей в реальном времени
  useEffect(() => {
    if (!streamKey) return

    // Более частое обновление для активных стримов (каждые 5 секунд)
    // Для недавних стримов - реже (каждые 30 секунд)
    const updateInterval = streamName?.includes('mobile') ? 5000 : 30000

    const intervalId = setInterval(() => {
      console.log(`🔄 Автообновление записей для ${streamKey} (интервал: ${updateInterval/1000}с)`)
      loadRecordings(false) // Без показа загрузки
    }, updateInterval)

    console.log(`⏰ Запущено автообновление записей с интервалом ${updateInterval/1000} секунд`)

    return () => {
      clearInterval(intervalId)
      console.log('🛑 Остановлено автообновление записей')
    }
  }, [streamKey, streamName])

  const loadRecordings = async (showLoading: boolean = true) => {
    if (!streamKey) {
      console.log('🚫 Нет streamKey для загрузки записей')
      return
    }

    console.log('🔄 Загружаем записи для streamKey:', streamKey)

    if (showLoading) {
      setIsLoading(true)
    }
    
    try {
      const data = await getStreamRecordings(streamKey)
      console.log('📥 Получены данные записей:', data)
      
      // Проверяем данные записей
      if (data && data.recordings) {
        console.log('✅ Получены записи с реальными URL')
      }
      
      // Проверяем, появились ли новые записи
      if (data && recordings && data.recordings.length > recordings.recordings.length) {
        const newCount = data.recordings.length - recordings.recordings.length
        setNewRecordingsCount(newCount)
        console.log(`🆕 Обнаружено ${newCount} новых записей!`)
        
        // Убираем уведомление через 5 секунд
        setTimeout(() => setNewRecordingsCount(0), 5000)
      }
      
      setRecordings(data)
      
      if (data && data.recordings && data.recordings.length > 0) {
        console.log('✅ Записи установлены:', data.recordings.length, 'записей')
        setLastKnownCount(data.recordings.length)
      } else {
        console.log('⚠️ Нет записей для отображения')
        setLastKnownCount(0)
      }
    } catch (error) {
      console.error('❌ Ошибка загрузки записей:', error)
    } finally {
      if (showLoading) {
        setIsLoading(false)
      }
    }
  }

  const handleRecordingClick = (recording: StreamRecordingType) => {
    setSelectedRecording(recording.id)
    onRecordingSelect?.(recording)
  }

  const handleDownload = async (recording: StreamRecordingType, e: React.MouseEvent) => {
    e.stopPropagation() // Предотвращаем выбор записи
    
    setDownloadingIds(prev => new Set(prev).add(recording.id))
    
    try {
      await downloadRecording(recording.id)
    } catch (error) {
      console.error('Ошибка скачивания:', error)
    } finally {
      setDownloadingIds(prev => {
        const newSet = new Set(prev)
        newSet.delete(recording.id)
        return newSet
      })
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'processing':
        return <i className="fas fa-circle-notch fa-spin" style={{ color: '#f59e0b' }}></i>
      case 'ready':
        return <i className="fas fa-check-circle" style={{ color: '#10b981' }}></i>
      case 'failed':
        return <i className="fas fa-exclamation-circle" style={{ color: '#ef4444' }}></i>
      default:
        return <i className="fas fa-circle" style={{ color: '#6b7280' }}></i>
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case 'processing':
        return 'Идет запись'
      case 'ready':
        return 'Готово'
      case 'failed':
        return 'Ошибка'
      case 'deleted':
        return 'Удалено'
      default:
        return 'Неизвестно'
    }
  }

  if (!streamKey) {
    return (
      <div className={`recordings-container ${className}`}>
        <div className="recordings-header">
          <h3>
            <i className="fas fa-film"></i>
            Записи стримов
          </h3>
        </div>
        <div className="recordings-empty">
          <i className="fas fa-video"></i>
          <p>Выберите стрим для просмотра записей</p>
          <small>Записи появятся здесь после выбора активного стрима</small>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className={`recordings-container ${className}`}>
        <div className="recordings-header">
          <h3>
            <i className="fas fa-film"></i>
            Записи стримов
          </h3>
        </div>
        <div className="recordings-loading">
          <div className="loading-spinner">
            <i className="fas fa-spinner fa-spin"></i>
          </div>
          <div className="loading-text">Загрузка записей...</div>
        </div>
      </div>
    )
  }

  if (!recordings || recordings.recordings.length === 0) {
    return (
      <div className={`recordings-container ${className}`}>
        <div className="recordings-header">
          <h3>
            <i className="fas fa-film"></i>
            Записи стримов
          </h3>
          {streamName && (
            <div className="recordings-stream-info">
              <span className="stream-name">{streamName}</span>
            </div>
          )}
        </div>
        <div className="recordings-empty">
          <i className="fas fa-film"></i>
          <p>Нет записей для этого стрима</p>
          <small>Записи появятся здесь после завершения стрима</small>
        </div>
      </div>
    )
  }

  return (
    <div className={`recordings-container ${className}`}>
      <div className="recordings-header">
        <h3>
          <i className="fas fa-film"></i>
          Записи стримов
          {newRecordingsCount > 0 && (
            <span className="new-recordings-badge">
              +{newRecordingsCount} новых
            </span>
          )}
        </h3>
        <div className="recordings-info">
          {streamName && (
            <div className="recordings-stream-info">
              <span className="stream-name">{streamName}</span>
            </div>
          )}
          <div className="recordings-stats">
            <span className="recordings-count">
              {recordings.total_recordings} {recordings.total_recordings === 1 ? 'запись' : 'записей'}
            </span>
            <span className="recordings-duration">
              {formatDuration(recordings.total_duration)}
            </span>
          </div>
        </div>
      </div>

      <div className="recordings-list">
        {recordings.recordings.map((recording) => (
          <div
            key={recording.id}
            className={`recording-item ${selectedRecording === recording.id ? 'selected' : ''}`}
            onClick={() => handleRecordingClick(recording)}
          >
            <div className="recording-thumbnail">
              {recording.thumbnail_url ? (
                <img 
                  src={recording.thumbnail_url} 
                  alt={`Превью ${recording.stream_name}`}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                />
              ) : (
                <div className="thumbnail-placeholder">
                  <i className="fas fa-play"></i>
                </div>
              )}
              <div className="recording-duration-badge">
                {formatDuration(recording.duration)}
              </div>
              <div className="recording-status-badge">
                {getStatusIcon(recording.status)}
              </div>
            </div>
            
            <div className="recording-content">
              <div className="recording-header">
                <div className="recording-title">
                  <span className="recording-name">
                    {recording.stream_name}
                    {recording.total_parts > 1 && (
                      <span className="part-indicator">
                        Часть {recording.part_number}/{recording.total_parts}
                      </span>
                    )}
                  </span>
                  <div className="recording-date">
                    {formatDate(recording.started_at)}
                  </div>
                </div>
                
                <div className="recording-actions">
                  {recording.status === 'ready' && (
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={(e) => handleDownload(recording, e)}
                      disabled={downloadingIds.has(recording.id)}
                      title="Скачать запись"
                    >
                      {downloadingIds.has(recording.id) ? (
                        <i className="fas fa-spinner fa-spin"></i>
                      ) : (
                        <i className="fas fa-download"></i>
                      )}
                    </button>
                  )}
                </div>
              </div>
              
              <div className="recording-details">
                <div className="recording-meta">
                  <span className="meta-item">
                    {getStatusIcon(recording.status)}
                    {getStatusText(recording.status)}
                  </span>
                  <span className="meta-item">
                    <i className="fas fa-video"></i>
                    {recording.resolution}
                  </span>
                  <span className="meta-item">
                    <i className="fas fa-tachometer-alt"></i>
                    {recording.fps} FPS
                  </span>
                  <span className="meta-item">
                    <i className="fas fa-hdd"></i>
                    {formatFileSize(recording.file_size)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Информация о покадровом просмотре */}
      {selectedRecording && (
        <div className="recordings-hint">
          <i className="fas fa-info-circle"></i>
          <span>Выбранная запись откроется в плеере с возможностью покадрового просмотра</span>
        </div>
      )}
    </div>
  )
} 