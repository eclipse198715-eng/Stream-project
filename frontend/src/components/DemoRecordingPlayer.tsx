import React, { useState, useEffect } from 'react'
import { StreamRecordingType, RecordingPlayerState } from '../types'
import { formatDuration } from '../services/recordings'

interface DemoRecordingPlayerProps {
  recording?: StreamRecordingType | null
  className?: string
}

export const DemoRecordingPlayer: React.FC<DemoRecordingPlayerProps> = ({
  recording,
  className = ''
}) => {
  const [playerState, setPlayerState] = useState<RecordingPlayerState>({
    isPlaying: false,
    currentTime: 0,
    duration: recording?.duration || 1800,
    volume: 0.7,
    isMuted: false,
    isFullscreen: false,
    playbackRate: 1,
    currentFrame: 0,
    totalFrames: recording ? Math.floor(recording.duration * recording.fps) : 54000,
    isFrameByFrame: false
  })

  const [showControls, setShowControls] = useState(true)

  // Симуляция воспроизведения
  useEffect(() => {
    if (!playerState.isPlaying || !recording) return

    const interval = setInterval(() => {
      setPlayerState(prev => {
        const newTime = Math.min(prev.currentTime + 1, prev.duration)
        const newFrame = Math.floor(newTime * recording.fps)
        
        if (newTime >= prev.duration) {
          return { ...prev, currentTime: newTime, currentFrame: newFrame, isPlaying: false }
        }
        
        return { ...prev, currentTime: newTime, currentFrame: newFrame }
      })
    }, 1000 / playerState.playbackRate)

    return () => clearInterval(interval)
  }, [playerState.isPlaying, playerState.playbackRate, recording])

  const togglePlay = () => {
    setPlayerState(prev => ({ ...prev, isPlaying: !prev.isPlaying }))
  }

  const seekToFrame = (frameNumber: number) => {
    if (!recording) return
    const clampedFrame = Math.max(0, Math.min(frameNumber, playerState.totalFrames - 1))
    const timePosition = clampedFrame / recording.fps
    
    setPlayerState(prev => ({
      ...prev,
      currentFrame: clampedFrame,
      currentTime: timePosition
    }))
  }

  const nextFrame = () => {
    if (playerState.currentFrame < playerState.totalFrames - 1) {
      seekToFrame(playerState.currentFrame + 1)
    }
  }

  const prevFrame = () => {
    if (playerState.currentFrame > 0) {
      seekToFrame(playerState.currentFrame - 1)
    }
  }

  const toggleFrameByFrame = () => {
    setPlayerState(prev => ({
      ...prev,
      isFrameByFrame: !prev.isFrameByFrame,
      isPlaying: false
    }))
  }

  const changePlaybackRate = (rate: number) => {
    setPlayerState(prev => ({ ...prev, playbackRate: rate }))
  }

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!recording) return
    
    const rect = e.currentTarget.getBoundingClientRect()
    const clickX = e.clientX - rect.left
    const percentage = clickX / rect.width
    
    if (playerState.isFrameByFrame) {
      const targetFrame = Math.floor(percentage * playerState.totalFrames)
      seekToFrame(targetFrame)
    } else {
      const targetTime = percentage * playerState.duration
      setPlayerState(prev => ({ ...prev, currentTime: targetTime }))
    }
  }

  if (!recording) {
    return (
      <div className={`recording-player-container ${className}`}>
        <div className="player-empty">
          <i className="fas fa-film"></i>
          <p>Выберите запись для просмотра</p>
          <small>Демо-плеер с полным функционалом</small>
        </div>
      </div>
    )
  }

  return (
    <div className={`recording-player-container ${className}`}>
      {/* Информация о записи */}
      <div className="recording-info">
        <div className="recording-title">
          <span className="title">{recording.stream_name}</span>
          {recording.total_parts > 1 && (
            <span className="part">Часть {recording.part_number}/{recording.total_parts}</span>
          )}
        </div>
        <div className="recording-meta">
          <span>{new Date(recording.started_at).toLocaleString('ru-RU')}</span>
          <span>{recording.resolution}</span>
          <span>{recording.fps} FPS</span>
          <span>{formatDuration(recording.duration)}</span>
        </div>
      </div>

      {/* Демо-плеер */}
      <div className="player-wrapper">
        <div className="demo-video-area" onClick={togglePlay}>
          <div className="demo-video-content">
            <div className="demo-icon">
              {playerState.isPlaying ? '⏸️' : '▶️'}
            </div>
            <div className="demo-text">
              <h3>Демо-плеер записей</h3>
              <p>В продакшене здесь будет видео запись</p>
              <p>Время: {formatDuration(playerState.currentTime)} / {formatDuration(playerState.duration)}</p>
              {playerState.isFrameByFrame && (
                <p>Кадр: {playerState.currentFrame + 1} / {playerState.totalFrames}</p>
              )}
            </div>
          </div>
        </div>

        {/* Контролы */}
        <div className={`player-controls ${showControls ? 'visible' : ''}`}>
          {/* Прогресс бар */}
          <div className="progress-container" onClick={handleSeek}>
            <div className="progress-track">
              <div 
                className="progress-filled"
                style={{ 
                  width: playerState.duration > 0 
                    ? `${(playerState.currentTime / playerState.duration) * 100}%` 
                    : '0%' 
                }}
              />
              <div 
                className="progress-thumb"
                style={{ 
                  left: playerState.duration > 0 
                    ? `${(playerState.currentTime / playerState.duration) * 100}%` 
                    : '0%' 
                }}
              />
            </div>
            
            <div className="time-info">
              <span className="current-time">{formatDuration(playerState.currentTime)}</span>
              {playerState.isFrameByFrame && (
                <span className="frame-info">
                  Кадр {playerState.currentFrame + 1} / {playerState.totalFrames}
                </span>
              )}
              <span className="duration">{formatDuration(playerState.duration)}</span>
            </div>
          </div>

          {/* Основные контролы */}
          <div className="controls-row">
            {/* Покадровые контролы */}
            {playerState.isFrameByFrame && (
              <div className="frame-controls">
                <button 
                  className="btn btn-sm"
                  onClick={prevFrame}
                  disabled={playerState.currentFrame === 0}
                  title="Предыдущий кадр (←)"
                >
                  <i className="fas fa-step-backward"></i>
                </button>
                <button 
                  className="btn btn-sm"
                  onClick={nextFrame}
                  disabled={playerState.currentFrame >= playerState.totalFrames - 1}
                  title="Следующий кадр (→)"
                >
                  <i className="fas fa-step-forward"></i>
                </button>
              </div>
            )}

            {/* Воспроизведение */}
            <button 
              className="btn play-btn"
              onClick={togglePlay}
              disabled={playerState.isFrameByFrame}
              title={playerState.isPlaying ? 'Пауза (Space)' : 'Воспроизведение (Space)'}
            >
              <i className={`fas fa-${playerState.isPlaying ? 'pause' : 'play'}`}></i>
            </button>

            {/* Режим покадрового просмотра */}
            <button 
              className={`btn ${playerState.isFrameByFrame ? 'active' : ''}`}
              onClick={toggleFrameByFrame}
              title="Покадровый режим (V)"
            >
              <i className="fas fa-film"></i>
            </button>

            {/* Скорость воспроизведения */}
            <div className="speed-controls">
              <span>Скорость:</span>
              {[0.25, 0.5, 1, 1.5, 2].map(rate => (
                <button
                  key={rate}
                  className={`btn btn-sm ${playerState.playbackRate === rate ? 'active' : ''}`}
                  onClick={() => changePlaybackRate(rate)}
                  disabled={playerState.isFrameByFrame}
                >
                  {rate}x
                </button>
              ))}
            </div>

            {/* Действия */}
            <div className="action-controls">
              <button 
                className="btn"
                onClick={() => alert('Демо: функция скачивания')}
                title="Скачать запись"
              >
                <i className="fas fa-download"></i>
              </button>
            </div>
          </div>
        </div>
      </div>


    </div>
  )
}
