import React, { useState, useEffect } from 'react'
import { RecentStreamType } from '../types'
import { getRecentStreams } from '../services/streams'
import { formatDuration } from '../services/recordings'

interface RecentStreamsProps {
  onStreamSelect?: (streamKey: string) => void
  className?: string
}

export const RecentStreams: React.FC<RecentStreamsProps> = ({
  onStreamSelect,
  className = ''
}) => {
  const [recentStreams, setRecentStreams] = useState<RecentStreamType[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedStreamKey, setSelectedStreamKey] = useState<string | null>(null)

  // Загрузка недавних стримов
  useEffect(() => {
    loadRecentStreams()
    
    // Автообновление каждые 30 секунд
    const intervalId = setInterval(() => {
      loadRecentStreams(false) // Без показа загрузки
    }, 30000)
    
    return () => clearInterval(intervalId)
  }, [])

  const loadRecentStreams = async (showLoading: boolean = true) => {
    if (showLoading) {
      setIsLoading(true)
    }
    
    try {
      const streams = await getRecentStreams(10) // Последние 10 стримов
      if (streams) {
        setRecentStreams(streams)
      }
    } catch (error) {
      console.error('Ошибка загрузки недавних стримов:', error)
    } finally {
      if (showLoading) {
        setIsLoading(false)
      }
    }
  }

  const handleStreamClick = (streamKey: string) => {
    setSelectedStreamKey(streamKey)
    onStreamSelect?.(streamKey)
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
      case 'completed':
        return <i className="fas fa-check-circle" style={{ color: '#10b981' }}></i>
      case 'failed':
        return <i className="fas fa-exclamation-circle" style={{ color: '#ef4444' }}></i>
      default:
        return <i className="fas fa-circle" style={{ color: '#6b7280' }}></i>
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case 'completed':
        return 'Завершен'
      case 'failed':
        return 'Ошибка'
      default:
        return 'Неизвестно'
    }
  }

  if (isLoading) {
    return (
      <div className={`recent-streams-container ${className}`}>
        <div className="recent-streams-header">
          <h3>
            <i className="fas fa-history"></i>
            Недавние стримы
          </h3>
        </div>
        <div className="recent-streams-loading">
          <div className="loading-spinner">
            <i className="fas fa-spinner fa-spin"></i>
          </div>
          <div className="loading-text">Загрузка недавних стримов...</div>
        </div>
      </div>
    )
  }

  if (recentStreams.length === 0) {
    return (
      <div className={`recent-streams-container ${className}`}>
        <div className="recent-streams-header">
          <h3>
            <i className="fas fa-history"></i>
            Недавние стримы
          </h3>
        </div>
        <div className="recent-streams-empty">
          <i className="fas fa-history"></i>
          <p>Нет недавних стримов</p>
          <small>Завершенные стримы появятся здесь</small>
        </div>
      </div>
    )
  }

  return (
    <div className={`recent-streams-container ${className}`}>
      <div className="recent-streams-header">
        <h3>
          <i className="fas fa-history"></i>
          Недавние стримы
        </h3>
        <div className="recent-streams-count">
          {recentStreams.length} {recentStreams.length === 1 ? 'стрим' : 'стримов'}
        </div>
      </div>

      <div className="recent-streams-list">
        {recentStreams.map((stream) => (
          <div
            key={stream.stream_key}
            className={`recent-stream-item ${selectedStreamKey === stream.stream_key ? 'selected' : ''}`}
            onClick={() => handleStreamClick(stream.stream_key)}
          >
            <div className="stream-thumbnail">
              <div className="thumbnail-placeholder">
                <i className="fas fa-video"></i>
              </div>
              <div className="stream-duration-badge">
                {formatDuration(stream.duration)}
              </div>
              <div className="stream-status-badge">
                {getStatusIcon(stream.status)}
              </div>
            </div>

            <div className="stream-content">
              <div className="stream-header">
                <div className="stream-title">
                  <span className="stream-name">{stream.name}</span>
                  <div className="stream-dates">
                    <div className="stream-started">
                      <i className="fas fa-play"></i>
                      Начат: {formatDate(stream.started_at)}
                    </div>
                    <div className="stream-ended">
                      <i className="fas fa-stop"></i>
                      Завершен: {formatDate(stream.ended_at)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="stream-details">
                <div className="stream-meta">
                  <span className="meta-item">
                    {getStatusIcon(stream.status)}
                    {getStatusText(stream.status)}
                  </span>
                  <span className="meta-item">
                    <i className="fas fa-video"></i>
                    {stream.resolution}
                  </span>
                  <span className="meta-item">
                    <i className="fas fa-tachometer-alt"></i>
                    {stream.fps} FPS
                  </span>
                  <span className="meta-item">
                    <i className="fas fa-film"></i>
                    {stream.total_recordings} {stream.total_recordings === 1 ? 'запись' : 'записей'}
                  </span>
                </div>

                <div className="recordings-info">
                  <span className="recordings-duration">
                    <i className="fas fa-clock"></i>
                    Записи: {formatDuration(stream.total_recordings_duration)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="recent-streams-hint">
        <i className="fas fa-info-circle"></i>
        <span>Выберите стрим для просмотра его записей</span>
      </div>
    </div>
  )
}
