import React from 'react'
import { StreamListType, StreamDetailType } from '../types'
import { StreamDuration } from './StreamDuration'

interface SidebarStatsProps {
  streams: StreamListType[]
  activeStream?: StreamDetailType | null
}

export const SidebarStats: React.FC<SidebarStatsProps> = ({ 
  streams, 
  activeStream 
}) => {
  const activeStreamsCount = streams.filter(stream => stream.is_active).length
  const totalStreamsCount = streams.length

  return (
    <div className="panel">
      <h3>
        <i className="fas fa-chart-line"></i>
        Статистика
      </h3>
      
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">
            <i className="fas fa-broadcast-tower"></i>
          </div>
          <div className="stat-content">
            <div className="stat-number">{activeStreamsCount}</div>
            <div className="stat-text">Активные</div>
          </div>
        </div>
        
        <div className="stat-card">
          <div className="stat-icon">
            <i className="fas fa-video"></i>
          </div>
          <div className="stat-content">
            <div className="stat-number">{totalStreamsCount}</div>
            <div className="stat-text">Всего</div>
          </div>
        </div>
        
        {activeStream && (
          <>
            <div className="stat-card">
              <div className="stat-icon">
                <i className="fas fa-users"></i>
              </div>
              <div className="stat-content">
                <div className="stat-number">{activeStream.viewer_count || 0}</div>
                <div className="stat-text">Зрители</div>
              </div>
            </div>
            
            <div className="stat-card">
              <div className="stat-icon">
                <i className="fas fa-tachometer-alt"></i>
              </div>
              <div className="stat-content">
                <div className="stat-number">
                  {activeStream.bitrate ? `${Math.round(activeStream.bitrate / 1000)}k` : '0'}
                </div>
                <div className="stat-text">Битрейт</div>
              </div>
            </div>

            {/* Новая карточка с uptime */}
            {activeStream.is_active && (
              <div className="stat-card">
                <div className="stat-icon">
                  <i className="fas fa-clock"></i>
                </div>
                <div className="stat-content">
                  <div className="stat-number" style={{ fontSize: '1rem' }}>
                    <StreamDuration startedAt={activeStream.started_at} isActive={activeStream.is_active} />
                  </div>
                  <div className="stat-text">В эфире</div>
                </div>
              </div>
            )}

            {/* Live индикатор */}
            {activeStream.is_active && (
              <div className="stat-card" style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)' }}>
                <div className="stat-icon">
                  <i className="fas fa-circle" style={{ color: 'white', animation: 'pulse 2s infinite' }}></i>
                </div>
                <div className="stat-content">
                  <div className="stat-number" style={{ color: 'white' }}>LIVE</div>
                  <div className="stat-text" style={{ color: 'rgba(255,255,255,0.8)' }}>Прямой эфир</div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      
      {activeStream && (
        <div className="stream-details-info" style={{marginTop: '1rem'}}>
          <h4 style={{fontSize: '0.875rem', marginBottom: '0.5rem', color: 'var(--text-secondary)'}}>
            Текущий стрим
          </h4>
          <div style={{fontSize: '0.875rem', marginBottom: '0.25rem'}}>
            <strong>{activeStream.name}</strong>
            {activeStream.is_active && (
              <span style={{ 
                marginLeft: '0.5rem', 
                padding: '2px 6px', 
                background: '#ef4444', 
                color: 'white', 
                fontSize: '0.675rem', 
                borderRadius: '4px',
                fontWeight: 'bold'
              }}>
                LIVE
              </span>
            )}
          </div>
          <div style={{fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.5rem'}}>
            {activeStream.resolution} • {activeStream.fps} FPS
          </div>
          
          {/* Детальная информация о времени */}
          {activeStream.is_active && activeStream.started_at && (
            <div style={{fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.5rem'}}>
              <div>⏰ Начало: {new Date(activeStream.started_at).toLocaleString('ru-RU')}</div>
              <div>🕒 В эфире: <StreamDuration startedAt={activeStream.started_at} isActive={activeStream.is_active} /></div>
            </div>
          )}
          
          {activeStream.description && (
            <div style={{fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.5rem'}}>
              {activeStream.description}
            </div>
          )}
        </div>
      )}

      {/* CSS для анимации pulse */}
      <style>{`
        @keyframes pulse {
          0% { opacity: 1; }
          50% { opacity: 0.5; }
          100% { opacity: 1; }
        }
      `}</style>
    </div>
  )
} 