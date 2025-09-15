import React, { useRef, useEffect, useState } from 'react'

interface SimpleVideoPlayerProps {
  streamUrl?: string
  streamName?: string
  isLoading?: boolean
}

export const SimpleVideoPlayer: React.FC<SimpleVideoPlayerProps> = ({
  streamUrl,
  streamName,
  isLoading = false
}) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)

  useEffect(() => {
    if (videoRef.current && streamUrl) {
      console.log('Setting HTML5 video source:', streamUrl)
      setError(null)
      
      const video = videoRef.current
      video.src = streamUrl
      
      // Обработчики событий
      const handleError = () => {
        console.error('HTML5 video error')
        setError('Ошибка загрузки видео')
      }
      
      const handlePlay = () => setIsPlaying(true)
      const handlePause = () => setIsPlaying(false)
      
      video.addEventListener('error', handleError)
      video.addEventListener('play', handlePlay)
      video.addEventListener('pause', handlePause)
      
      // Попытка автовоспроизведения
      video.play().catch(err => {
        console.warn('HTML5 autoplay prevented:', err)
      })
      
      return () => {
        video.removeEventListener('error', handleError)
        video.removeEventListener('play', handlePlay)  
        video.removeEventListener('pause', handlePause)
      }
    }
  }, [streamUrl])

  const handleRetry = () => {
    if (videoRef.current && streamUrl) {
      setError(null)
      videoRef.current.load()
      videoRef.current.play().catch(err => {
        console.warn('Retry failed:', err)
      })
    }
  }

  return (
    <div className="video-container">
      <video
        ref={videoRef}
        controls
        autoPlay
        muted
        playsInline
        style={{ 
          width: '100%', 
          height: '400px',
          background: '#000'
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

      {streamUrl && !isLoading && (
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
          <div className="loading-text" style={{color: '#ef4444', marginBottom: '1rem'}}>
            {error}
          </div>
          <button className="btn btn-primary" onClick={handleRetry}>
            <i className="fas fa-redo"></i>
            Повторить
          </button>
          <div style={{marginTop: '0.5rem', fontSize: '0.75rem', color: '#64748b'}}>
            URL: {streamUrl}
          </div>
        </div>
      )}

      {!streamUrl && !isLoading && !error && (
        <div className="loading-overlay">
          <div className="loading-text">
            Выберите стрим для просмотра который сейчас доступен 
          </div>
        </div>
      )}
    </div>
  )
} 