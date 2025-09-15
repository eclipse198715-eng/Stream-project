import React, { useRef, useEffect, useState } from 'react'

interface WorkingVideoPlayerProps {
  streamUrl?: string
  streamName?: string
  isLoading?: boolean
}

export const WorkingVideoPlayer: React.FC<WorkingVideoPlayerProps> = ({
  streamUrl,
  streamName,
  isLoading = false
}) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [canPlay, setCanPlay] = useState(false)

  useEffect(() => {
    if (!videoRef.current || !streamUrl) return

    console.log('Loading stream:', streamUrl)
    setError(null)
    setCanPlay(false)
    
    const video = videoRef.current
    
    // Сбрасываем все обработчики
    const newVideo = video.cloneNode() as HTMLVideoElement
    video.parentNode?.replaceChild(newVideo, video)
    
    // Устанавливаем новый ref
    if (videoRef.current) {
      videoRef.current = newVideo
    }
    
    // Настраиваем видео
    newVideo.crossOrigin = 'anonymous'
    newVideo.controls = true
    newVideo.autoplay = true
    newVideo.muted = true
    newVideo.playsInline = true
    
    // Обработчики событий
    const handleCanPlay = () => {
      console.log('Video can play')
      setCanPlay(true)
      setError(null)
    }
    
    const handlePlay = () => {
      console.log('Video playing')
      setIsPlaying(true)
    }
    
    const handlePause = () => {
      console.log('Video paused')
      setIsPlaying(false)
    }
    
    const handleError = (e: Event) => {
      console.error('Video error:', e)
      const videoElement = e.target as HTMLVideoElement
      const errorCode = videoElement.error?.code || 0
      const errorMessage = videoElement.error?.message || 'Unknown error'
      
      let friendlyMessage = 'Ошибка воспроизведения видео'
      switch (errorCode) {
        case 1:
          friendlyMessage = 'Загрузка видео прервана'
          break
        case 2:
          friendlyMessage = 'Ошибка сети'
          break
        case 3:
          friendlyMessage = 'Ошибка декодирования видео'
          break
        case 4:
          friendlyMessage = 'Формат видео не поддерживается'
          break
      }
      
      setError(`${friendlyMessage} (${errorCode}: ${errorMessage})`)
    }
    
    const handleLoadStart = () => {
      console.log('Video load started')
    }
    
    // Добавляем обработчики
    newVideo.addEventListener('canplay', handleCanPlay)
    newVideo.addEventListener('play', handlePlay)
    newVideo.addEventListener('pause', handlePause)
    newVideo.addEventListener('error', handleError)
    newVideo.addEventListener('loadstart', handleLoadStart)
    
    // Устанавливаем источник
    newVideo.src = streamUrl
    
    // Попытка воспроизведения
    const playPromise = newVideo.play()
    if (playPromise !== undefined) {
      playPromise.catch(err => {
        console.warn('Autoplay prevented:', err)
      })
    }
    
    return () => {
      newVideo.removeEventListener('canplay', handleCanPlay)
      newVideo.removeEventListener('play', handlePlay)
      newVideo.removeEventListener('pause', handlePause)
      newVideo.removeEventListener('error', handleError)
      newVideo.removeEventListener('loadstart', handleLoadStart)
    }
  }, [streamUrl])

  const handleRetry = () => {
    if (videoRef.current && streamUrl) {
      setError(null)
      console.log('Manual retry')
      videoRef.current.load()
      videoRef.current.play().catch(err => {
        console.warn('Retry play failed:', err)
      })
    }
  }

  return (
    <div className="video-container">
      <video
        ref={videoRef}
        style={{ 
          width: '100%', 
          height: '400px',
          background: '#000',
          borderRadius: '8px'
        }}
      />
      
      {isLoading && (
        <div className="loading-overlay">
          <div className="loading-spinner">
            <i className="fas fa-spinner fa-spin loading"></i>
          </div>
          <div className="loading-text">Загрузка стрима...</div>
        </div>
      )}

      {streamUrl && !isLoading && canPlay && (
        <div className="stream-info">
          <div className="info-item">
            <i className="fas fa-broadcast-tower"></i>
            <span>Live</span>
          </div>
          {streamName && (
            <div className="info-item">
              <i className="fas fa-video"></i>
              <span>{streamName}</span>
            </div>
          )}
          <div className="info-item">
            <i className={`fas fa-${isPlaying ? 'play' : 'pause'}`}></i>
            <span>{isPlaying ? 'Воспроизведение' : 'Пауза'}</span>
          </div>
        </div>
      )}

      {error && (
        <div className="loading-overlay">
          <div className="loading-text" style={{color: '#ef4444', marginBottom: '1rem', textAlign: 'center'}}>
            {error}
          </div>
          <div style={{display: 'flex', gap: '0.5rem', justifyContent: 'center'}}>
            <button className="btn btn-primary" onClick={handleRetry}>
              <i className="fas fa-redo"></i>
              Повторить
            </button>
          </div>
          <div style={{marginTop: '0.5rem', fontSize: '0.75rem', color: '#64748b', textAlign: 'center'}}>
            URL: {streamUrl}
          </div>
        </div>
      )}

      {!streamUrl && !isLoading && (
        <div className="loading-overlay">
          <div className="loading-text">
            Выберите стрим для просмотра который сейчас доступен 
          </div>
        </div>
      )}
    </div>
  )
} 