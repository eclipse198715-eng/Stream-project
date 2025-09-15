import React, { useRef, useEffect, useState, useCallback } from 'react'
import { formatDuration } from '../services/recordings'

interface LocalVideoPlayerProps {
  videoUrl: string
  videoName: string
  duration: number
  fps: number
  resolution: string
  onClose: () => void
}

export const LocalVideoPlayer: React.FC<LocalVideoPlayerProps> = ({
  videoUrl,
  videoName,
  duration,
  fps,
  resolution,
  onClose
}) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [volume, setVolume] = useState(0.7)
  const [isMuted, setIsMuted] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [isFrameByFrame, setIsFrameByFrame] = useState(false)
  const [currentFrame, setCurrentFrame] = useState(0)
  const [totalFrames, setTotalFrames] = useState(0)
  const [showControls, setShowControls] = useState(true)
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const [navigationMode, setNavigationMode] = useState<'frame' | 'second' | 'five_seconds'>('frame')

  // Вычисляем общее количество кадров
  useEffect(() => {
    setTotalFrames(Math.floor(duration * fps))
  }, [duration, fps])

  // Обработчики видео
  useEffect(() => {
    if (!videoRef.current) return

    const video = videoRef.current
    video.src = videoUrl
    video.volume = volume
    video.muted = isMuted
    video.playbackRate = playbackRate

    const handleTimeUpdate = () => {
      if (!isFrameByFrame) {
        const newTime = video.currentTime
        setCurrentTime(newTime)
        setCurrentFrame(Math.floor(newTime * fps))
      }
    }

    const handlePlay = () => setIsPlaying(true)
    const handlePause = () => setIsPlaying(false)
    const handleLoadedMetadata = () => {
      setCurrentTime(0)
      setCurrentFrame(0)
    }

    video.addEventListener('timeupdate', handleTimeUpdate)
    video.addEventListener('play', handlePlay)
    video.addEventListener('pause', handlePause)
    video.addEventListener('loadedmetadata', handleLoadedMetadata)

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate)
      video.removeEventListener('play', handlePlay)
      video.removeEventListener('pause', handlePause)
      video.removeEventListener('loadedmetadata', handleLoadedMetadata)
    }
  }, [videoUrl, volume, isMuted, playbackRate, isFrameByFrame, fps])

  // Покадровая навигация
  const seekToFrame = useCallback((frameNumber: number) => {
    if (!videoRef.current) return

    const clampedFrame = Math.max(0, Math.min(frameNumber, totalFrames - 1))
    const timePosition = (clampedFrame + 0.5) / fps // Точное позиционирование в середине кадра
    
    videoRef.current.currentTime = timePosition
    setCurrentFrame(clampedFrame)
    setCurrentTime(timePosition)
  }, [fps, totalFrames])

  const nextFrame = useCallback(() => {
    if (currentFrame < totalFrames - 1) {
      seekToFrame(currentFrame + 1)
    }
  }, [currentFrame, totalFrames, seekToFrame])

  const prevFrame = useCallback(() => {
    if (currentFrame > 0) {
      seekToFrame(currentFrame - 1)
    }
  }, [currentFrame, seekToFrame])

  // Навигация в зависимости от режима
  const navigate = useCallback((direction: number) => {
    if (!videoRef.current) return

    switch (navigationMode) {
      case 'frame':
        if (direction > 0) {
          nextFrame()
        } else {
          prevFrame()
        }
        break
      case 'second':
        videoRef.current.currentTime += direction * 1
        break
      case 'five_seconds':
        videoRef.current.currentTime += direction * 5
        break
    }
  }, [navigationMode, nextFrame, prevFrame])

  // Управление воспроизведением
  const togglePlay = () => {
    if (!videoRef.current) return

    if (isPlaying) {
      videoRef.current.pause()
    } else {
      videoRef.current.play()
    }
  }

  const toggleMute = () => {
    if (!videoRef.current) return
    const newMuted = !isMuted
    videoRef.current.muted = newMuted
    setIsMuted(newMuted)
  }

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!videoRef.current) return
    const newVolume = parseFloat(e.target.value)
    videoRef.current.volume = newVolume
    setVolume(newVolume)
    setIsMuted(newVolume === 0)
  }

  const changePlaybackRate = (rate: number) => {
    if (!videoRef.current) return
    videoRef.current.playbackRate = rate
    setPlaybackRate(rate)
  }

  const toggleFrameByFrame = () => {
    setIsFrameByFrame(!isFrameByFrame)
    if (isPlaying) {
      videoRef.current?.pause()
    }
  }

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!videoRef.current || !progressRef.current) return

    const rect = progressRef.current.getBoundingClientRect()
    const clickX = e.clientX - rect.left
    const percentage = clickX / rect.width
    
    if (isFrameByFrame) {
      const targetFrame = Math.floor(percentage * totalFrames)
      seekToFrame(targetFrame)
    } else {
      const targetTime = percentage * duration
      videoRef.current.currentTime = targetTime
    }
  }

  const toggleFullscreen = () => {
    if (!containerRef.current) return

    if (!isFullscreen) {
      if (containerRef.current.requestFullscreen) {
        containerRef.current.requestFullscreen()
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen()
      }
    }
  }

  // Обработка полноэкранного режима
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  // Обработка клавиатуры
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'Space':
          e.preventDefault()
          togglePlay()
          break
        case 'ArrowLeft':
          e.preventDefault()
          navigate(-1)
          break
        case 'ArrowRight':
          e.preventDefault()
          navigate(1)
          break
        case 'KeyF':
          e.preventDefault()
          toggleFullscreen()
          break
        case 'KeyM':
          e.preventDefault()
          toggleMute()
          break
        case 'KeyV':
          e.preventDefault()
          toggleFrameByFrame()
          break
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [navigate])

  // Очистка таймера при размонтировании
  useEffect(() => {
    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current)
      }
    }
  }, [])

  // Автоматическое скрытие контролов
  const handleMouseMove = useCallback(() => {
    setShowControls(true)
    
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current)
    }
    
    controlsTimeoutRef.current = setTimeout(() => {
      if (!isFullscreen) {
        setShowControls(false)
      }
    }, 3000)
  }, [isFullscreen])

  const handleMouseLeave = useCallback(() => {
    if (!isFullscreen) {
      setShowControls(false)
    }
  }, [isFullscreen])

  return (
    <div 
      ref={containerRef}
      className={`local-video-player-container ${isFullscreen ? 'fullscreen' : ''}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {/* Информация о видео */}
      <div className="video-info">
        <div className="video-title">
          <span className="title">{videoName}</span>
        </div>
        <div className="video-meta">
          <span>{resolution}</span>
          <span>{fps} FPS</span>
          <span>{formatDuration(duration)}</span>
        </div>
      </div>

      {/* Видео плеер */}
      <div className="player-wrapper">
        <video
          ref={videoRef}
          className="local-video"
          playsInline
          preload="metadata"
          crossOrigin="anonymous"
          onClick={togglePlay}
          onDoubleClick={toggleFullscreen}
        />

        {/* Контролы */}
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
                  width: duration > 0 
                    ? `${(currentTime / duration) * 100}%` 
                    : '0%' 
                }}
              />
              <div 
                className="progress-thumb"
                style={{ 
                  left: duration > 0 
                    ? `${(currentTime / duration) * 100}%` 
                    : '0%' 
                }}
              />
            </div>
            
            {/* Информация о времени и кадрах */}
            <div className="time-info">
              <span className="current-time">{formatDuration(currentTime)}</span>
              {isFrameByFrame && (
                <span className="frame-info">
                  Кадр {currentFrame + 1} / {totalFrames}
                </span>
              )}
              <span className="duration">{formatDuration(duration)}</span>
            </div>
          </div>

          {/* Основные контролы */}
          <div className="controls-row">
            {/* Навигация */}
            <div className="navigation-controls">
              <button 
                className="btn btn-sm"
                onClick={() => navigate(-1)}
                title={`${navigationMode === 'frame' ? 'Предыдущий кадр' : 
                       navigationMode === 'second' ? 'Назад 1 секунда' : 
                       'Назад 5 секунд'} (←)`}
              >
                <i className="fas fa-step-backward"></i>
              </button>
              <button 
                className="btn btn-sm"
                onClick={() => navigate(1)}
                title={`${navigationMode === 'frame' ? 'Следующий кадр' : 
                       navigationMode === 'second' ? 'Вперед 1 секунда' : 
                       'Вперед 5 секунд'} (→)`}
              >
                <i className="fas fa-step-forward"></i>
              </button>
            </div>

            {/* Режим навигации */}
            <div className="navigation-mode">
              <span>Навигация:</span>
              <button
                className={`btn btn-sm ${navigationMode === 'frame' ? 'active' : ''}`}
                onClick={() => setNavigationMode('frame')}
                title="Покадровая навигация"
              >
                Кадр
              </button>
              <button
                className={`btn btn-sm ${navigationMode === 'second' ? 'active' : ''}`}
                onClick={() => setNavigationMode('second')}
                title="Навигация по секундам"
              >
                1с
              </button>
              <button
                className={`btn btn-sm ${navigationMode === 'five_seconds' ? 'active' : ''}`}
                onClick={() => setNavigationMode('five_seconds')}
                title="Навигация по 5 секундам"
              >
                5с
              </button>
            </div>

            {/* Воспроизведение */}
            <button 
              className="btn play-btn"
              onClick={togglePlay}
              disabled={isFrameByFrame}
              title={isPlaying ? 'Пауза (Space)' : 'Воспроизведение (Space)'}
            >
              <i className={`fas fa-${isPlaying ? 'pause' : 'play'}`}></i>
            </button>

            {/* Режим покадрового просмотра */}
            <button 
              className={`btn ${isFrameByFrame ? 'active' : ''}`}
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
                  className={`btn btn-sm ${playbackRate === rate ? 'active' : ''}`}
                  onClick={() => changePlaybackRate(rate)}
                  disabled={isFrameByFrame}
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
                title={isMuted ? 'Включить звук (M)' : 'Выключить звук (M)'}
              >
                <i className={`fas fa-volume-${isMuted ? 'mute' : 'up'}`}></i>
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="volume-slider"
              />
            </div>

            {/* Действия */}
            <div className="action-controls">
              <button 
                className="btn"
                onClick={onClose}
                title="Закрыть плеер"
              >
                <i className="fas fa-times"></i>
              </button>
              <button 
                className="btn"
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Выйти из полноэкранного режима (F)' : 'Полноэкранный режим (F)'}
              >
                <i className={`fas fa-${isFullscreen ? 'compress' : 'expand'}`}></i>
              </button>
            </div>
          </div>
        </div>
      </div>


    </div>
  )
}
