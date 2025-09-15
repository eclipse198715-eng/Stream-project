import React, { useRef, useEffect, useState, useCallback } from 'react'
import { StreamRecordingType, RecordingPlayerState, VideoFrame } from '../types'
import { getRecordingFrames, downloadRecording, formatDuration } from '../services/recordings'

interface RecordingPlayerProps {
  recording?: StreamRecordingType | null
  isLoading?: boolean
  className?: string
  onRefreshRecordings?: () => void
}

export const RecordingPlayer: React.FC<RecordingPlayerProps> = ({
  recording,
  isLoading = false,
  className = '',
  onRefreshRecordings
}) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const frameTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  
  const [playerState, setPlayerState] = useState<RecordingPlayerState>({
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 0.7,
    isMuted: false,
    isFullscreen: false,
    playbackRate: 1,
    currentFrame: 0,
    totalFrames: 0,
    isFrameByFrame: false
  })
  
  const [showControls, setShowControls] = useState(true)
  const [frames, setFrames] = useState<VideoFrame[]>([])
  const [isLoadingFrames, setIsLoadingFrames] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Загрузка кадров при изменении записи
  useEffect(() => {
    if (recording) {
      loadFrames()
    } else {
      setFrames([])
    }
  }, [recording])

  const loadFrames = async () => {
    if (!recording) return

    setIsLoadingFrames(true)
    try {
      const recordingFrames = await getRecordingFrames(recording.id, 0, recording.duration, recording.fps)
      setFrames(recordingFrames)
      setPlayerState(prev => ({
        ...prev,
        totalFrames: recordingFrames.length
      }))
    } catch (error) {
      console.error('Ошибка загрузки кадров:', error)
    } finally {
      setIsLoadingFrames(false)
    }
  }

  // Инициализация плеера
  useEffect(() => {
    if (!videoRef.current || !recording) return

    const video = videoRef.current
    
    // Сбрасываем предыдущие ошибки
    setError(null)
    
    if (!recording.recording_url) {
      setError('Запись недоступна. Возможно, файл записи еще не создан или обрабатывается.')
      return
    }

    console.log('🎬 Загружаем видео:', recording.recording_url)
    
    video.src = recording.recording_url
    video.volume = playerState.volume
    video.muted = playerState.isMuted
    video.playbackRate = playerState.playbackRate

    const handleLoadedMetadata = () => {
      setPlayerState(prev => ({
        ...prev,
        duration: video.duration,
        totalFrames: Math.floor(video.duration * recording.fps)
      }))
      setError(null)
    }

    const handleTimeUpdate = () => {
      if (!playerState.isFrameByFrame) {
        // В обычном режиме - обновляем и время и кадр
        const currentFrame = Math.floor(video.currentTime * recording.fps)
        setPlayerState(prev => ({
          ...prev,
          currentTime: video.currentTime,
          currentFrame
        }))
      } else {
        // В покадровом режиме - только время
        setPlayerState(prev => ({
          ...prev,
          currentTime: video.currentTime
        }))
      }
    }

    const handlePlay = () => {
      setPlayerState(prev => ({ ...prev, isPlaying: true }))
    }

    const handlePause = () => {
      setPlayerState(prev => ({ ...prev, isPlaying: false }))
    }

    const handleError = (e: Event) => {
      const videoElement = e.target as HTMLVideoElement
      const errorMessage = videoElement?.error?.message || 'Неизвестная ошибка'
      
      console.error('Ошибка загрузки видео:', errorMessage, 'URL:', recording.recording_url)
      
      if (!recording.recording_url) {
        setError('URL записи не найден')
      } else if (recording.recording_url.includes('sample-videos.com') || 
                 recording.recording_url.includes('commondatastorage.googleapis.com')) {
        setError('Демо-видео временно недоступно. В продакшене здесь будет реальная запись.')
      } else {
        setError(`Ошибка загрузки видео: ${errorMessage}`)
      }
    }

    video.addEventListener('loadedmetadata', handleLoadedMetadata)
    video.addEventListener('timeupdate', handleTimeUpdate)
    video.addEventListener('play', handlePlay)
    video.addEventListener('pause', handlePause)
    video.addEventListener('error', handleError)

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata)
      video.removeEventListener('timeupdate', handleTimeUpdate)
      video.removeEventListener('play', handlePlay)
      video.removeEventListener('pause', handlePause)
      video.removeEventListener('error', handleError)
    }
  }, [recording, playerState.volume, playerState.isMuted, playerState.playbackRate, playerState.isFrameByFrame])

  // Покадровая навигация - точная до 1/fps секунды
  const seekToFrame = useCallback((frameNumber: number) => {
    if (!videoRef.current || !recording) return

    const clampedFrame = Math.max(0, Math.min(frameNumber, playerState.totalFrames - 1))
    // Более точное позиционирование: учитываем что кадр находится в середине временного интервала
    const timePosition = (clampedFrame + 0.5) / recording.fps
    
    videoRef.current.currentTime = timePosition
    setPlayerState(prev => ({
      ...prev,
      currentFrame: clampedFrame,
      currentTime: timePosition
    }))
  }, [recording, playerState.totalFrames])

  const nextFrame = useCallback(() => {
    if (playerState.currentFrame < playerState.totalFrames - 1) {
      seekToFrame(playerState.currentFrame + 1)
    }
  }, [playerState.currentFrame, playerState.totalFrames, seekToFrame])

  const prevFrame = useCallback(() => {
    if (playerState.currentFrame > 0) {
      seekToFrame(playerState.currentFrame - 1)
    }
  }, [playerState.currentFrame, seekToFrame])

  // Функции для перемещения на несколько кадров
  const moveFrames = useCallback((frameCount: number) => {
    const newFrame = playerState.currentFrame + frameCount
    const clampedFrame = Math.max(0, Math.min(newFrame, playerState.totalFrames - 1))
    seekToFrame(clampedFrame)
  }, [playerState.currentFrame, playerState.totalFrames, seekToFrame])

  const moveToSecond = useCallback((direction: number) => {
    // Перемещение на FPS кадров вперед/назад (1 секунда)
    if (!recording) return
    moveFrames(direction * recording.fps)
  }, [recording, moveFrames])

  // Управление воспроизведением
  const togglePlay = () => {
    if (!videoRef.current) return

    if (playerState.isPlaying) {
      videoRef.current.pause()
    } else {
      videoRef.current.play()
    }
  }

  const toggleMute = () => {
    if (!videoRef.current) return

    const newMuted = !playerState.isMuted
    videoRef.current.muted = newMuted
    setPlayerState(prev => ({ ...prev, isMuted: newMuted }))
  }

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!videoRef.current) return

    const newVolume = parseFloat(e.target.value)
    videoRef.current.volume = newVolume
    setPlayerState(prev => ({ 
      ...prev, 
      volume: newVolume,
      isMuted: newVolume === 0
    }))
  }

  const changePlaybackRate = (rate: number) => {
    if (!videoRef.current) return

    videoRef.current.playbackRate = rate
    setPlayerState(prev => ({ ...prev, playbackRate: rate }))
  }

  const toggleFrameByFrame = () => {
    setPlayerState(prev => {
      const newFrameMode = !prev.isFrameByFrame
      
      if (newFrameMode && videoRef.current) {
        // Переходим в покадровый режим - ставим на паузу
        videoRef.current.pause()
      }
      
      return { ...prev, isFrameByFrame: newFrameMode, isPlaying: false }
    })
  }

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!videoRef.current || !recording || !progressRef.current) return

    const rect = progressRef.current.getBoundingClientRect()
    const clickX = e.clientX - rect.left
    const percentage = clickX / rect.width
    
    if (playerState.isFrameByFrame) {
      // В покадровом режиме переходим к конкретному кадру
      const targetFrame = Math.floor(percentage * playerState.totalFrames)
      seekToFrame(targetFrame)
    } else {
      // В обычном режиме переходим ко времени
      const targetTime = percentage * playerState.duration
      videoRef.current.currentTime = targetTime
    }
  }

  const toggleFullscreen = () => {
    if (!containerRef.current) return

    if (!playerState.isFullscreen) {
      if (containerRef.current.requestFullscreen) {
        containerRef.current.requestFullscreen()
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen()
      }
    }
  }

  const handleDownload = async () => {
    if (!recording) return

    try {
      await downloadRecording(recording.id)
    } catch (error) {
      console.error('Ошибка скачивания:', error)
    }
  }

  // Обработка полноэкранного режима
  useEffect(() => {
    const handleFullscreenChange = () => {
      setPlayerState(prev => ({ 
        ...prev, 
        isFullscreen: !!document.fullscreenElement 
      }))
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  // Обработка клавиатуры
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!recording) return

      switch (e.code) {
        case 'Space':
          e.preventDefault()
          togglePlay()
          break
        case 'KeyF':
          e.preventDefault()
          toggleFullscreen()
          break
        case 'KeyM':
          e.preventDefault()
          toggleMute()
          break
        case 'ArrowLeft':
          e.preventDefault()
          if (playerState.isFrameByFrame) {
            if (e.shiftKey) {
              moveToSecond(-1) // Shift + ← = -1 секунда
            } else if (e.ctrlKey || e.metaKey) {
              moveFrames(-10) // Ctrl/Cmd + ← = -10 кадров
            } else {
              prevFrame() // ← = -1 кадр
            }
          } else {
            videoRef.current!.currentTime -= 5
          }
          break
        case 'ArrowRight':
          e.preventDefault()
          if (playerState.isFrameByFrame) {
            if (e.shiftKey) {
              moveToSecond(1) // Shift + → = +1 секунда
            } else if (e.ctrlKey || e.metaKey) {
              moveFrames(10) // Ctrl/Cmd + → = +10 кадров
            } else {
              nextFrame() // → = +1 кадр
            }
          } else {
            videoRef.current!.currentTime += 5
          }
          break
        case 'KeyV':
          e.preventDefault()
          toggleFrameByFrame()
          break
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [recording, playerState.isFrameByFrame, nextFrame, prevFrame])

  if (!recording) {
    return (
      <div className={`recording-player-container ${className}`}>
        <div className="player-empty">
          <i className="fas fa-film"></i>
          <p>Выберите запись для просмотра</p>
          <small>Плеер поддерживает покадровую навигацию и расширенные возможности</small>
        </div>
      </div>
    )
  }

  return (
    <div 
      ref={containerRef}
      className={`recording-player-container ${playerState.isFullscreen ? 'fullscreen' : ''} ${className}`}
    >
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

      {/* Видео плеер */}
      <div className="player-wrapper">
        <video
          ref={videoRef}
          className="recording-video"
          playsInline
          preload="metadata"
          crossOrigin="anonymous"
          onClick={togglePlay}
          onDoubleClick={toggleFullscreen}
        />

        {(isLoading || (recording && !error && playerState.duration === 0)) && (
          <div className="player-loading">
            <div className="loading-spinner">
              <i className="fas fa-spinner fa-spin"></i>
            </div>
            <div className="loading-text">
              {isLoading ? 'Загрузка записи...' : 'Загрузка видео...'}
            </div>
          </div>
        )}

        {error && (
          <div className="player-error">
            <div className="error-icon">🎬</div>
            <div className="error-text">{error}</div>
            <div className="demo-info">
              <p>
                {error.includes('URL записи не найден') || error.includes('Запись недоступна') 
                  ? 'Файл записи отсутствует на сервере. В продакшене здесь будут реальные записи стримов.'
                  : 'В демо-режиме показан интерфейс плеера записей. В продакшене здесь будут реальные записи стримов.'
                }
              </p>
              <p>Попробуйте выбрать другую запись или обновить список записей.</p>
            </div>
            <div className="error-actions">
              {onRefreshRecordings && (
                <button className="btn btn-secondary" onClick={onRefreshRecordings}>
                  <i className="fas fa-sync-alt"></i>
                  Обновить записи
                </button>
              )}
              <button className="btn btn-primary" onClick={() => setError(null)}>
                Закрыть
              </button>
            </div>
          </div>
        )}

        {/* Контролы */}
        {!error && (
          <div className={`player-controls ${showControls ? 'visible' : ''}`}>
            {/* Прогресс бар */}
            <div 
              ref={progressRef}
              className="progress-container"
              onClick={handleSeek}
            >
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
              
              {/* Информация о времени и кадрах */}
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
                    onClick={() => moveToSecond(-1)}
                    disabled={playerState.currentFrame === 0}
                    title="Назад на 1 секунду (Shift+←)"
                  >
                    <i className="fas fa-fast-backward"></i>
                    <span>1с</span>
                  </button>
                  <button 
                    className="btn btn-sm"
                    onClick={() => moveFrames(-10)}
                    disabled={playerState.currentFrame < 10}
                    title="Назад на 10 кадров (Ctrl+←)"
                  >
                    <i className="fas fa-backward"></i>
                    <span>10</span>
                  </button>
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
                  <button 
                    className="btn btn-sm"
                    onClick={() => moveFrames(10)}
                    disabled={playerState.currentFrame >= playerState.totalFrames - 10}
                    title="Вперед на 10 кадров (Ctrl+→)"
                  >
                    <i className="fas fa-forward"></i>
                    <span>10</span>
                  </button>
                  <button 
                    className="btn btn-sm"
                    onClick={() => moveToSecond(1)}
                    disabled={playerState.currentFrame >= playerState.totalFrames - 1}
                    title="Вперед на 1 секунду (Shift+→)"
                  >
                    <i className="fas fa-fast-forward"></i>
                    <span>1с</span>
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

              {/* Звук */}
              <div className="audio-controls">
                <button 
                  className="btn"
                  onClick={toggleMute}
                  title={playerState.isMuted ? 'Включить звук (M)' : 'Выключить звук (M)'}
                >
                  <i className={`fas fa-volume-${playerState.isMuted ? 'mute' : 'up'}`}></i>
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={playerState.isMuted ? 0 : playerState.volume}
                  onChange={handleVolumeChange}
                  className="volume-slider"
                />
              </div>

              {/* Действия */}
              <div className="action-controls">
                <button 
                  className="btn"
                  onClick={handleDownload}
                  title="Скачать запись"
                >
                  <i className="fas fa-download"></i>
                </button>
                <button 
                  className="btn"
                  onClick={toggleFullscreen}
                  title={playerState.isFullscreen ? 'Выйти из полноэкранного режима (F)' : 'Полноэкранный режим (F)'}
                >
                  <i className={`fas fa-${playerState.isFullscreen ? 'compress' : 'expand'}`}></i>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>


    </div>
  )
} 