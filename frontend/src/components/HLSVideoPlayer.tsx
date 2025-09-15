import React, { useRef, useEffect, useState, useCallback } from 'react'
import Hls from 'hls.js'

interface HLSVideoPlayerProps {
  streamUrl?: string
  streamName?: string
  streamStartedAt?: string | null
  isLoading?: boolean
  isActive?: boolean // Добавляем флаг активности стрима
}

export const HLSVideoPlayer: React.FC<HLSVideoPlayerProps> = ({
  streamUrl,
  streamName,
  streamStartedAt,
  isLoading = false,
  isActive = true
}) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const hlsRef = useRef<Hls | null>(null)
  const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  
  const [error, setError] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [canPlay, setCanPlay] = useState(false)
  const [needsUserInteraction, setNeedsUserInteraction] = useState(false)
  const [volume, setVolume] = useState(() => {
    const saved = localStorage.getItem('hlsplayer_volume')
    return saved ? parseFloat(saved) : 0.7
  })
  const [isMuted, setIsMuted] = useState(() => {
    const saved = localStorage.getItem('hlsplayer_muted')
    return saved ? JSON.parse(saved) : false
  })
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isRetrying, setIsRetrying] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false)

  // Сохранение настроек в localStorage
  const saveSettings = useCallback(() => {
    localStorage.setItem('hlsplayer_volume', volume.toString())
    localStorage.setItem('hlsplayer_muted', JSON.stringify(isMuted))
  }, [volume, isMuted])

  useEffect(() => {
    saveSettings()
  }, [saveSettings])

  // Управление показом контролов
  const handleMouseMove = useCallback(() => {
    setShowControls(true)
    
    // Показываем курсор в полноэкранном режиме
    if (isFullscreen && containerRef.current) {
      containerRef.current.classList.add('show-cursor')
    }
    
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current)
    }
    
    // Скрываем контролы через 3 секунды неактивности (только в полноэкранном режиме)
    if (isFullscreen) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false)
        // Скрываем курсор в полноэкранном режиме
        if (containerRef.current) {
          containerRef.current.classList.remove('show-cursor')
        }
      }, 3000)
    }
  }, [isFullscreen])

  const handleMouseLeave = useCallback(() => {
    if (isFullscreen) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false)
        // Скрываем курсор в полноэкранном режиме
        if (containerRef.current) {
          containerRef.current.classList.remove('show-cursor')
        }
      }, 1000)
    }
  }, [isFullscreen])

  // Очистка ресурсов
  const cleanup = useCallback(() => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current)
      retryTimeoutRef.current = null
    }
    
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current)
      controlsTimeoutRef.current = null
    }
    
    if (hlsRef.current) {
      try {
        hlsRef.current.destroy()
      } catch (e) {
        console.warn('Error destroying HLS:', e)
      }
      hlsRef.current = null
    }
  }, [])

  // Инициализация HLS плеера
  const initializeHLS = useCallback(() => {
    if (!videoRef.current || !streamUrl) return

    console.log('🚀 Инициализация HLS для:', streamUrl)
    cleanup()
    setError(null)
    setCanPlay(false)
    setIsRetrying(false)
    setNeedsUserInteraction(false)
    
    const video = videoRef.current

    // Восстанавливаем настройки звука
    video.volume = volume
    video.muted = isMuted

    if (Hls.isSupported()) {
      console.log('✅ HLS.js поддерживается')
      
      const hls = new Hls({
        startLevel: -1,
        liveSyncDurationCount: 1,
        liveMaxLatencyDurationCount: 3,
        manifestLoadingTimeOut: 15000,
        manifestLoadingMaxRetry: 5,
        levelLoadingTimeOut: 15000,
        levelLoadingMaxRetry: 5,
        fragLoadingTimeOut: 20000,
        fragLoadingMaxRetry: 10,
        lowLatencyMode: false,
        enableWorker: true,
        debug: false,
        // Улучшенные настройки для стабильности
        maxBufferLength: 30,
        maxMaxBufferLength: 60,
        maxBufferSize: 60 * 1000 * 1000,
        maxBufferHole: 0.5
      })

      hlsRef.current = hls

      // Обработка ошибок
      hls.on(Hls.Events.ERROR, (event, data) => {
        console.error('🔥 HLS Error:', data.type, data.details, data.fatal)
        
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              console.log('🔄 Сетевая ошибка, пытаемся восстановить...')
              // Не пытаемся переподключиться если стрим неактивен
              if (!isActive) {
                setError('Стрим завершен')
                return
              }
              setError('Проблемы с сетью. Переподключение...')
              setTimeout(() => {
                if (hlsRef.current && isActive) {
                  hls.startLoad()
                }
              }, 1000)
              break
            case Hls.ErrorTypes.MEDIA_ERROR:
              console.log('🔄 Медиа ошибка, восстанавливаем...')
              if (!isActive) {
                setError('Стрим завершен')
                return
              }
              try {
                hls.recoverMediaError()
              } catch (e) {
                console.error('Не удалось восстановить медиа:', e)
                setError('Ошибка воспроизведения медиа')
                // Используем setTimeout для вызова attemptReconnect после рендера
                if (isActive) {
                  setTimeout(() => attemptReconnect(), 100)
                }
              }
              break
            default:
              if (!isActive) {
                setError('Стрим завершен')
                return
              }
              setError('Критическая ошибка плеера')
              // Используем setTimeout для вызова attemptReconnect после рендера
              setTimeout(() => attemptReconnect(), 100)
              break
          }
        } else {
          // Не критические ошибки - логируем, но не показываем пользователю
          console.warn('🟡 HLS предупреждение:', data.details)
        }
      })

      // События загрузки
      hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
        console.log('📋 Манифест загружен, уровней:', data.levels.length)
        setCanPlay(true)
        setError(null)
        
        // Начинаем с live позиции
        hls.startLoad(-1)
        
        // Пробуем автовоспроизведение
        video.play().catch(err => {
          console.warn('🔇 Автовоспроизведение заблокировано:', err)
          if (err.name === 'NotAllowedError') {
            setNeedsUserInteraction(true)
          }
        })
      })

      // Загружаем манифест
      hls.loadSource(streamUrl)
      hls.attachMedia(video)

    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      // Safari нативная поддержка
      console.log('🍎 Safari нативный HLS')
      video.src = streamUrl
      setCanPlay(true)
      
      video.play().catch(err => {
        console.warn('🔇 Автовоспроизведение заблокировано:', err)
        if (err.name === 'NotAllowedError') {
          setNeedsUserInteraction(true)
        }
      })
    } else {
      setError('HLS не поддерживается в этом браузере')
    }

    // Обработчики видео
    const handlePlay = () => {
      console.log('▶️ Воспроизведение началось')
      setIsPlaying(true)
      setError(null)
      setNeedsUserInteraction(false)
    }
    
    const handlePause = () => {
      console.log('⏸️ Воспроизведение остановлено')
      setIsPlaying(false)
    }
    
    const handleCanPlay = () => {
      console.log('✅ Видео готово к воспроизведению')
      setCanPlay(true)
    }
    
    const handleError = (e: Event) => {
      console.error('❌ Ошибка видео элемента:', e)
      const videoError = (e.target as HTMLVideoElement).error
      if (videoError) {
        switch (videoError.code) {
          case 1: // MEDIA_ERR_ABORTED
            console.log('Загрузка прервана пользователем')
            break
          case 2: // MEDIA_ERR_NETWORK
            setError('Ошибка сети при загрузке')
            break
          case 3: // MEDIA_ERR_DECODE
            setError('Ошибка декодирования')
            break
          case 4: // MEDIA_ERR_SRC_NOT_SUPPORTED
            setError('Формат не поддерживается')
            break
          default:
            setError('Неизвестная ошибка воспроизведения')
        }
      }
    }

    // Добавляем слушатели
    video.addEventListener('play', handlePlay)
    video.addEventListener('pause', handlePause)
    video.addEventListener('canplay', handleCanPlay)
    video.addEventListener('error', handleError)

    return () => {
      video.removeEventListener('play', handlePlay)
      video.removeEventListener('pause', handlePause)
      video.removeEventListener('canplay', handleCanPlay)
      video.removeEventListener('error', handleError)
    }
  }, [streamUrl, cleanup, isActive]) // Убираем attemptReconnect из зависимостей

  // Повторное подключение
  const attemptReconnect = useCallback(() => {
    if (isRetrying || !isActive) return
    
    console.log('🔄 Попытка переподключения...')
    setIsRetrying(true)
    setError('Переподключение...')
    
    retryTimeoutRef.current = setTimeout(() => {
      initializeHLS()
    }, 3000)
  }, [isRetrying, isActive, initializeHLS])

  // Инициализация при изменении URL
  useEffect(() => {
    if (streamUrl && isActive) {
      initializeHLS()
    } else {
      cleanup()
      setCanPlay(false)
      if (!streamUrl) {
        setError(null) // Сбрасываем ошибку если URL пропал
      }
    }

    return cleanup
  }, [streamUrl, isActive, initializeHLS, cleanup])

  // Синхронизация настроек звука с видео элементом (отдельно от HLS)
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume
      videoRef.current.muted = isMuted
    }
  }, [volume, isMuted])

  // Обработка изменения активности стрима
  useEffect(() => {
    if (!isActive) {
      console.log('⏹️ Стрим неактивен, очищаем плеер')
      cleanup()
      setCanPlay(false)
      setIsPlaying(false)
      setError('Стрим завершен')
    }
  }, [isActive, cleanup])

  // Контрольные функции
  const togglePlay = () => {
    if (!videoRef.current) return
    
    if (isPlaying) {
      videoRef.current.pause()
    } else {
      videoRef.current.play().then(() => {
        setNeedsUserInteraction(false)
      }).catch(err => {
        console.error('Ошибка воспроизведения:', err)
        if (err.name === 'NotAllowedError') {
          setNeedsUserInteraction(true)
        } else {
          setError('Не удалось запустить воспроизведение')
        }
      })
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

  const handleRetry = () => {
    console.log('🔄 Ручная перезагрузка')
    initializeHLS()
  }

  // Обработчик полноэкранного режима
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isNowFullscreen = !!document.fullscreenElement
      setIsFullscreen(isNowFullscreen)
      
      // Показываем контролы при входе/выходе из полноэкранного режима
      setShowControls(true)
      
      // В обычном режиме контролы всегда видны
      if (!isNowFullscreen) {
        if (controlsTimeoutRef.current) {
          clearTimeout(controlsTimeoutRef.current)
        }
        if (containerRef.current) {
          containerRef.current.classList.remove('show-cursor')
        }
      }
    }
    
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  // Обработка клавиатуры
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Обрабатываем клавиши только когда видео в фокусе или в полноэкранном режиме
      if (!canPlay || needsUserInteraction || error) return
      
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
        case 'KeyH':
          if (isFullscreen) {
            e.preventDefault()
            setShowKeyboardHelp(!showKeyboardHelp)
          }
          break
        case 'Escape':
          if (isFullscreen) {
            e.preventDefault()
            if (showKeyboardHelp) {
              setShowKeyboardHelp(false)
            } else {
              toggleFullscreen()
            }
          }
          break
        case 'ArrowUp':
          e.preventDefault()
          if (videoRef.current) {
            const newVolume = Math.min(1, volume + 0.1)
            videoRef.current.volume = newVolume
            setVolume(newVolume)
            setIsMuted(false)
          }
          break
        case 'ArrowDown':
          e.preventDefault()
          if (videoRef.current) {
            const newVolume = Math.max(0, volume - 0.1)
            videoRef.current.volume = newVolume
            setVolume(newVolume)
            setIsMuted(newVolume === 0)
          }
          break
      }
    }

    // Добавляем слушатель только когда компонент активен
    if (canPlay) {
      document.addEventListener('keydown', handleKeyDown)
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [canPlay, needsUserInteraction, error, isFullscreen, volume, showKeyboardHelp, togglePlay, toggleMute, toggleFullscreen])

  // Показываем подсказки при входе в полноэкранный режим
  useEffect(() => {
    if (isFullscreen && canPlay && !needsUserInteraction && !error) {
      const timer = setTimeout(() => {
        setShowKeyboardHelp(true)
        setTimeout(() => {
          setShowKeyboardHelp(false)
        }, 4000) // Показываем на 4 секунды
      }, 1000) // Показываем через 1 секунду после входа в полноэкранный режим

      return () => clearTimeout(timer)
    }
  }, [isFullscreen, canPlay, needsUserInteraction, error])

  // Обработчик клика по видео для паузы/воспроизведения
  const handleVideoClick = () => {
    if (canPlay && !needsUserInteraction && !error) {
      togglePlay()
    }
  }

  // Обработчик двойного клика для полноэкранного режима
  const handleVideoDoubleClick = () => {
    if (canPlay && !needsUserInteraction && !error) {
      toggleFullscreen()
    }
  }

  return (
    <div 
      ref={containerRef}
      className={`video-container ${isFullscreen ? 'fullscreen' : ''}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <div className="video-wrapper" style={{ position: 'relative' }}>
        <video
          ref={videoRef}
          muted={isMuted}
          playsInline
          controls={false} // Убираем стандартные контролы
          onClick={handleVideoClick}
          onDoubleClick={handleVideoDoubleClick}
          style={{ 
            width: '100%', 
            height: isFullscreen ? '100vh' : 'auto',
            background: '#000',
            borderRadius: isFullscreen ? '0' : '8px',
            display: 'block',
            cursor: canPlay && !needsUserInteraction && !error ? 'pointer' : 'default',
            objectFit: isFullscreen ? 'contain' : 'cover'
          }}
        />
        
        {/* Центральная кнопка Play */}
        {needsUserInteraction && canPlay && !isLoading && (
          <div 
            style={{
              position: 'absolute',
              top: '0',
              left: '0',
              right: '0',
              bottom: '0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(0, 0, 0, 0.6)',
              cursor: 'pointer',
              borderRadius: isFullscreen ? '0' : '8px',
              zIndex: 20
            }}
            onClick={togglePlay}
          >
            <div style={{
              width: isFullscreen ? '120px' : '80px',
              height: isFullscreen ? '120px' : '80px',
              background: 'rgba(255, 255, 255, 0.9)',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
              transition: 'transform 0.2s ease, background 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.1)'
              e.currentTarget.style.background = 'rgba(255, 255, 255, 1)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1)'
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.9)'
            }}
            >
              <i className="fas fa-play" style={{ 
                fontSize: isFullscreen ? '48px' : '32px', 
                color: '#333',
                marginLeft: '4px'
              }}></i>
            </div>
          </div>
        )}
        
        {/* Кастомные контролы */}
        {canPlay && !error && !needsUserInteraction && (
          <div 
            className={`video-controls ${showControls ? 'visible' : 'hidden'}`}
            style={{
              position: 'absolute',
              bottom: '0',
              left: '0',
              right: '0',
              background: 'linear-gradient(transparent, rgba(0,0,0,0.8))',
              padding: isFullscreen ? '20px 30px' : '15px',
              borderRadius: isFullscreen ? '0' : '0 0 8px 8px',
              color: 'white',
              transition: 'opacity 0.3s ease, transform 0.3s ease',
              opacity: showControls ? 1 : 0,
              transform: showControls ? 'translateY(0)' : 'translateY(20px)',
              zIndex: 30
            }}
          >
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: isFullscreen ? '20px' : '15px'
            }}>
              {/* Play/Pause */}
              <button
                onClick={togglePlay}
                title={isPlaying ? 'Пауза (Пробел)' : 'Воспроизведение (Пробел)'}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'white',
                  fontSize: isFullscreen ? '28px' : '20px',
                  cursor: 'pointer',
                  padding: '8px',
                  borderRadius: '8px',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'
                  e.currentTarget.style.transform = 'scale(1.1)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'none'
                  e.currentTarget.style.transform = 'scale(1)'
                }}
              >
                <i className={`fas fa-${isPlaying ? 'pause' : 'play'}`}></i>
              </button>
              
              {/* LIVE индикатор */}
              {streamName && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  fontSize: isFullscreen ? '18px' : '14px',
                  fontWeight: '600'
                }}>
                  <div style={{
                    width: isFullscreen ? '12px' : '8px',
                    height: isFullscreen ? '12px' : '8px',
                    background: '#ef4444',
                    borderRadius: '50%',
                    animation: 'pulse 2s infinite'
                  }}></div>
                  <span>{streamName}</span>
                </div>
              )}
              
              {/* Spacer */}
              <div style={{ flex: 1 }}></div>
              
              {/* Keyboard Help Button - только в полноэкранном режиме */}
              {isFullscreen && (
                <button
                  onClick={() => setShowKeyboardHelp(!showKeyboardHelp)}
                  title="Горячие клавиши (H)"
                  style={{
                    background: showKeyboardHelp ? 'rgba(255, 255, 255, 0.2)' : 'none',
                    border: 'none',
                    color: 'white',
                    fontSize: '20px',
                    cursor: 'pointer',
                    padding: '8px',
                    borderRadius: '8px',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'
                    e.currentTarget.style.transform = 'scale(1.1)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = showKeyboardHelp ? 'rgba(255, 255, 255, 0.2)' : 'none'
                    e.currentTarget.style.transform = 'scale(1)'
                  }}
                >
                  <i className="fas fa-keyboard"></i>
                </button>
              )}
              
              {/* Звук */}
              <button
                onClick={toggleMute}
                title={isMuted ? 'Включить звук (M)' : 'Выключить звук (M)'}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'white',
                  fontSize: isFullscreen ? '24px' : '16px',
                  cursor: 'pointer',
                  padding: '8px',
                  borderRadius: '8px',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'
                  e.currentTarget.style.transform = 'scale(1.1)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'none'
                  e.currentTarget.style.transform = 'scale(1)'
                }}
              >
                <i className={`fas fa-volume-${isMuted ? 'mute' : 'up'}`}></i>
              </button>
              
              {/* Громкость */}
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                title="Громкость (↑/↓)"
                style={{
                  width: isFullscreen ? '120px' : '80px',
                  height: isFullscreen ? '6px' : '4px',
                  background: 'rgba(255, 255, 255, 0.3)',
                  borderRadius: '3px',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              />
              
              {/* Полноэкранный режим */}
              <button
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Выйти из полноэкранного режима (F или Esc)' : 'Полноэкранный режим (F)'}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'white',
                  fontSize: isFullscreen ? '24px' : '16px',
                  cursor: 'pointer',
                  padding: '8px',
                  borderRadius: '8px',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'
                  e.currentTarget.style.transform = 'scale(1.1)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'none'
                  e.currentTarget.style.transform = 'scale(1)'
                }}
              >
                <i className={`fas fa-${isFullscreen ? 'compress' : 'expand'}`}></i>
              </button>
            </div>
          </div>
        )}
        
        {/* Подсказки горячих клавиш - только в полноэкранном режиме */}
        {isFullscreen && showKeyboardHelp && (
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              background: 'rgba(0, 0, 0, 0.9)',
              backdropFilter: 'blur(10px)',
              borderRadius: '12px',
              padding: '30px',
              color: 'white',
              fontSize: '16px',
              fontFamily: 'var(--font-family)',
              maxWidth: '400px',
              zIndex: 40,
              animation: 'fadeIn 0.3s ease',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.3)'
            }}
          >
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              marginBottom: '20px',
              justifyContent: 'space-between'
            }}>
              <h3 style={{ 
                margin: 0, 
                fontSize: '18px', 
                fontWeight: '600',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <i className="fas fa-keyboard" style={{ color: 'var(--primary-color)' }}></i>
                Горячие клавиши
              </h3>
              <button
                onClick={() => setShowKeyboardHelp(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'rgba(255, 255, 255, 0.7)',
                  fontSize: '20px',
                  cursor: 'pointer',
                  padding: '4px',
                  borderRadius: '4px',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = 'white'
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'rgba(255, 255, 255, 0.7)'
                  e.currentTarget.style.background = 'none'
                }}
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: '1fr 1fr',
              gap: '15px 20px',
              fontSize: '14px',
              lineHeight: '1.5'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <kbd style={{ 
                  background: 'rgba(255, 255, 255, 0.1)', 
                  padding: '4px 8px', 
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontFamily: 'monospace',
                  minWidth: '24px',
                  textAlign: 'center'
                }}>Space</kbd>
                <span style={{ color: 'rgba(255, 255, 255, 0.9)' }}>Пауза/Воспроизведение</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <kbd style={{ 
                  background: 'rgba(255, 255, 255, 0.1)', 
                  padding: '4px 8px', 
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontFamily: 'monospace',
                  minWidth: '24px',
                  textAlign: 'center'
                }}>F</kbd>
                <span style={{ color: 'rgba(255, 255, 255, 0.9)' }}>Полный экран</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <kbd style={{ 
                  background: 'rgba(255, 255, 255, 0.1)', 
                  padding: '4px 8px', 
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontFamily: 'monospace',
                  minWidth: '24px',
                  textAlign: 'center'
                }}>M</kbd>
                <span style={{ color: 'rgba(255, 255, 255, 0.9)' }}>Звук вкл/выкл</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <kbd style={{ 
                  background: 'rgba(255, 255, 255, 0.1)', 
                  padding: '4px 8px', 
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontFamily: 'monospace',
                  minWidth: '24px',
                  textAlign: 'center'
                }}>H</kbd>
                <span style={{ color: 'rgba(255, 255, 255, 0.9)' }}>Это меню</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <kbd style={{ 
                  background: 'rgba(255, 255, 255, 0.1)', 
                  padding: '4px 8px', 
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontFamily: 'monospace',
                  minWidth: '24px',
                  textAlign: 'center'
                }}>↑/↓</kbd>
                <span style={{ color: 'rgba(255, 255, 255, 0.9)' }}>Громкость</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <kbd style={{ 
                  background: 'rgba(255, 255, 255, 0.1)', 
                  padding: '4px 8px', 
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontFamily: 'monospace',
                  minWidth: '24px',
                  textAlign: 'center'
                }}>Esc</kbd>
                <span style={{ color: 'rgba(255, 255, 255, 0.9)' }}>Выход</span>
              </div>
            </div>
            <div style={{ 
              marginTop: '20px',
              padding: '10px',
              background: 'rgba(59, 130, 246, 0.1)',
              borderRadius: '6px',
              fontSize: '12px',
              color: 'rgba(255, 255, 255, 0.8)',
              textAlign: 'center'
            }}>
              <i className="fas fa-info-circle" style={{ marginRight: '6px', color: 'var(--primary-color)' }}></i>
              Дважды кликните по видео для перехода в полноэкранный режим
            </div>
          </div>
        )}
      </div>
      
      {isLoading && (
        <div className="loading-overlay">
          <div className="loading-spinner">
            <i className="fas fa-spinner fa-spin loading"></i>
          </div>
          <div className="loading-text">Загрузка...</div>
        </div>
      )}

      {error && !isRetrying && (
        <div className="loading-overlay">
          <div className="loading-text" style={{color: '#ef4444', marginBottom: '1rem', textAlign: 'center'}}>
            ❌ {error}
          </div>
          <button className="btn btn-primary" onClick={handleRetry}>
            <i className="fas fa-redo"></i>
            Повторить
          </button>
        </div>
      )}

      {isRetrying && (
        <div className="loading-overlay">
          <div className="loading-spinner">
            <i className="fas fa-spinner fa-spin loading"></i>
          </div>
          <div className="loading-text">Переподключение...</div>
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