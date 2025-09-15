import React, { useEffect, useRef, useState, useCallback } from 'react'
import videojs from 'video.js'
import 'video.js/dist/video-js.css'

interface VideoPlayerProps {
  streamUrl?: string
  streamName?: string
  isLoading?: boolean
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({ 
  streamUrl, 
  streamName,
  isLoading = false 
}) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const playerRef = useRef<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [playerReady, setPlayerReady] = useState(false)
  const [isInitialized, setIsInitialized] = useState(false)

  // Инициализация плеера только один раз
  useEffect(() => {
    if (!videoRef.current || isInitialized) return

    console.log('Initializing video.js player...')
    
    try {
      const player = videojs(videoRef.current, {
        controls: true,
        responsive: true,
        fluid: true,
        preload: 'auto',
        autoplay: 'muted',
        html5: {
          hls: {
            enableLowInitialPlaylist: true,
            smoothQualityChange: true,
            overrideNative: true
          }
        },
        techOrder: ['html5'],
        liveui: true
      })

      playerRef.current = player
      setIsInitialized(true)

      // Событие готовности плеера
      player.ready(() => {
        console.log('Video.js player ready')
        setPlayerReady(true)
      })

      // Обработка ошибок
      player.on('error', () => {
        const playerError = player.error()
        console.error('Video.js error:', playerError)
        setError(`Ошибка воспроизведения: ${playerError?.message || 'Неизвестная ошибка'}`)
      })

      // Событие успешной загрузки
      player.on('loadeddata', () => {
        console.log('Video loaded successfully')
        setError(null)
      })

    } catch (err) {
      console.error('Failed to initialize video.js:', err)
      setError('Ошибка инициализации плеера')
    }

    // Cleanup только при размонтировании компонента
    return () => {
      if (playerRef.current && isInitialized) {
        console.log('Disposing video.js player')
        try {
          playerRef.current.dispose()
        } catch (err) {
          console.warn('Error disposing player:', err)
        }
        playerRef.current = null
        setPlayerReady(false)
        setIsInitialized(false)
      }
    }
  }, [isInitialized]) // Зависимость только от isInitialized

  // Обновление источника видео без переинициализации плеера
  const updateVideoSource = useCallback((url: string) => {
    if (!playerRef.current || !playerReady) {
      console.log('Player not ready, skipping source update')
      return
    }

    console.log('Updating video source:', url)
    setError(null)
    
    try {
      // Останавливаем текущее воспроизведение
      if (!playerRef.current.paused()) {
        playerRef.current.pause()
      }

      // Устанавливаем новый источник
      playerRef.current.src({
        src: url,
        type: 'application/x-mpegURL'
      })

      // Загружаем и воспроизводим
      playerRef.current.load()
      
      setTimeout(() => {
        if (playerRef.current) {
          playerRef.current.play().catch((err: Error) => {
            console.warn('Autoplay prevented:', err)
          })
        }
      }, 500)

    } catch (err) {
      console.error('Error updating video source:', err)
      setError('Ошибка обновления источника видео')
    }
  }, [playerReady])

  // Эффект для обновления URL стрима
  useEffect(() => {
    if (streamUrl && playerReady) {
      const timeoutId = setTimeout(() => {
        updateVideoSource(streamUrl)
      }, 200) // Небольшая задержка для стабильности

      return () => clearTimeout(timeoutId)
    }
  }, [streamUrl, playerReady, updateVideoSource])

  const handleRetry = useCallback(() => {
    if (streamUrl) {
      console.log('Manual retry triggered')
      setError(null)
      updateVideoSource(streamUrl)
    }
  }, [streamUrl, updateVideoSource])

  const handleForceReload = useCallback(() => {
    setIsInitialized(false)
    setPlayerReady(false)
    setError(null)
  }, [])

  return (
    <div className="video-container">
      <video
        ref={videoRef}
        className="video-js vjs-default-skin"
        playsInline
        data-setup="{}"
        style={{ width: '100%', height: '400px' }}
      />
      
      {isLoading && (
        <div className="loading-overlay">
          <div className="loading-spinner">
            <i className="fas fa-spinner fa-spin loading"></i>
          </div>
          <div className="loading-text">Загрузка стрима...</div>
        </div>
      )}

      {streamUrl && !isLoading && playerReady && (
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
            <i className="fas fa-signal"></i>
            <span>{isInitialized ? 'Подключен' : 'Подключение...'}</span>
          </div>
        </div>
      )}

      {error && (
        <div className="loading-overlay">
          <div className="loading-text" style={{color: '#ef4444', marginBottom: '1rem'}}>
            {error}
          </div>
          <div style={{display: 'flex', gap: '0.5rem'}}>
            <button className="btn btn-primary" onClick={handleRetry}>
              <i className="fas fa-redo"></i>
              Повторить
            </button>
            <button className="btn btn-secondary" onClick={handleForceReload}>
              <i className="fas fa-refresh"></i>
              Перезагрузить плеер
            </button>
          </div>
          {streamUrl && (
            <div style={{marginTop: '0.5rem', fontSize: '0.75rem', color: '#64748b'}}>
              URL: {streamUrl}
            </div>
          )}
        </div>
      )}

      {!streamUrl && !isLoading && !error && (
        <div className="loading-overlay">
          <div className="loading-text">
            Выберите стрим для просмотра который сейчас доступен 
          </div>
        </div>
      )}

      {!playerReady && !error && !isLoading && (
        <div className="loading-overlay">
          <div className="loading-spinner">
            <i className="fas fa-cog fa-spin loading"></i>
          </div>
          <div className="loading-text">Инициализация плеера...</div>
        </div>
      )}
    </div>
  )
} 