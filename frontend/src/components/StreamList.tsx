import React from 'react'
import { StreamListType } from '../types'
import { StreamDuration } from './StreamDuration'

interface StreamListProps {
  streams: StreamListType[]
  activeStreamKey?: string
  onStreamSelect: (streamKey: string) => void
  isLoading?: boolean
  onRefresh?: () => void
}

export const StreamList: React.FC<StreamListProps> = ({
  streams,
  activeStreamKey,
  onStreamSelect,
  isLoading = false,
  onRefresh
}) => {

  if (isLoading) {
    return (
      <div className="panel">
        <h3>
          <i className="fas fa-list"></i>
          Стримы
        </h3>
        <div className="loading-overlay" style={{position: 'relative', height: '200px'}}>
          <div className="loading-spinner">
            <i className="fas fa-spinner fa-spin loading"></i>
          </div>
          <div className="loading-text">Загрузка стримов...</div>
        </div>
      </div>
    )
  }

  if (!streams || streams.length === 0) {
    return (
      <div className="panel">
        <h3>
          <i className="fas fa-list"></i>
          Стримы
        </h3>
        <div className="no-streams">
          <i className="fas fa-video-slash"></i>
          <p>Нет доступных стримов</p>
          <small>Стримы появятся здесь, когда будут активны</small>
        </div>
      </div>
    )
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <h3>
          <i className="fas fa-list"></i>
          Стримы
        </h3>
        {onRefresh && (
          <button 
            className="btn btn-sm refresh-btn"
            onClick={onRefresh}
            title="Обновить список стримов"
          >
            <i className="fas fa-sync-alt"></i>
          </button>
        )}
      </div>
      
      <div className="stream-list">
        {streams.map((stream) => (
          <div
            key={stream.stream_key}
            className={`stream-item ${activeStreamKey === stream.stream_key ? 'active' : ''}`}
            onClick={() => onStreamSelect(stream.stream_key)}
          >
            <div className="stream-header">
              <div className="stream-name">
                {stream.name}
                {stream.started_at && (
                  <div style={{ 
                    fontSize: '0.75rem', 
                    color: 'var(--text-muted)', 
                    marginTop: '0.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}>
                    <i className="fas fa-clock" style={{ fontSize: '0.6rem' }}></i>
                    <StreamDuration 
                      startedAt={stream.started_at} 
                      endedAt={stream.ended_at}
                      isActive={stream.is_active} 
                    />
                  </div>
                )}
              </div>
              <div className={`stream-status ${stream.is_active ? 'active' : 'inactive'}`}>
                {stream.is_active ? (
                  <i className="fas fa-circle live-indicator"></i>
                ) : (
                  <i className="fas fa-circle offline-indicator"></i>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
} 