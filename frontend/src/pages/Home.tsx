import React, { useState, useEffect } from 'react'
import { HLSVideoPlayer } from '../components/HLSVideoPlayer'
import { StreamList } from '../components/StreamList'
import { StreamDuration } from '../components/StreamDuration'
import { RecordingsList } from '../components/RecordingsList'
import { RecordingPlayer } from '../components/RecordingPlayer'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { getStreamsList, getStreamDetail } from '../services/streams'
import { StreamListType, StreamDetailType, StreamRecordingType } from '../types'

export const Home: React.FC = () => {
  const [streams, setStreams] = useState<StreamListType[]>([])
  const [activeStreamKey, setActiveStreamKey] = useState<string | null>(null)
  const [activeStreamDetail, setActiveStreamDetail] = useState<StreamDetailType | null>(null)
  const [isLoadingStreams, setIsLoadingStreams] = useState(true)
  const [isLoadingStream, setIsLoadingStream] = useState(false)

  // Состояние для записей
  const [selectedRecording, setSelectedRecording] = useState<StreamRecordingType | null>(null)
  const [showRecordingPlayer, setShowRecordingPlayer] = useState(false)

  // Состояние для вкладок
  const [activeTab, setActiveTab] = useState<'live' | 'recent'>('live')
  const [selectedRecentStreamKey, setSelectedRecentStreamKey] = useState<string | null>(null)

  // Базовая фильтрация - убираем дублированные и технические стримы
  const filterBaseStreams = (streams: StreamListType[]): StreamListType[] => {
    return streams.filter(stream => {
      // Исключаем стримы с дублированными названиями типа "mobile1_live_live_live..."
      const isDuplicated = stream.stream_key.includes('_live_live_') || 
                          stream.stream_key.split('_live').length > 2
      
      // Исключаем слишком длинные ключи (больше 15 символов)  
      const isTooLong = stream.stream_key.length > 15
      
      // Исключаем стримы без ended_at и без активности (технические)
      const isTechnical = !stream.is_active && !stream.ended_at
      
      return !isDuplicated && !isTooLong && !isTechnical
    })
  }

  // Фильтрация для активных стримов (вкладка "Живые")
  const filterActiveStreams = (streams: StreamListType[]): StreamListType[] => {
    return filterBaseStreams(streams).filter(stream => stream.is_active)
  }

  // Фильтрация для недавних стримов (вкладка "Недавние")  
  const filterRecentStreams = (streams: StreamListType[]): StreamListType[] => {
    return filterBaseStreams(streams).filter(stream => !stream.is_active && stream.ended_at)
  }

  // Исправляем URL стрима для работы с CORS
  const fixStreamUrl = (url: string | undefined): string | undefined => {
    if (!url) return undefined
    
    // Если URL уже полный, оставляем как есть
    if (url.startsWith('http')) {
      return url
    }
    
    // Получаем базовый URL SRS из переменной окружения или используем localhost для разработки
    const srsBaseUrl = process.env.REACT_APP_SRS_BASE_URL || 'http://localhost:8080'
    
    // Для относительных URL добавляем базовый домен
    return `${srsBaseUrl}${url}`
  }

  // Функция загрузки списка стримов
  const loadStreams = async (showLoading: boolean = false) => {
    if (showLoading) {
      setIsLoadingStreams(true)
    }
    
    try {
      console.log('🔄 Загружаем список стримов...')
      const streamsData = await getStreamsList()
      
      if (streamsData) {
        // Фильтруем стримы в зависимости от активной вкладки
        const validStreams = activeTab === 'live' 
          ? filterActiveStreams(streamsData)
          : filterRecentStreams(streamsData)
          
        console.log(`✅ Получено стримов для вкладки ${activeTab}:`, validStreams.length, 'из', streamsData.length)
        
        // Проверяем, изменились ли стримы
        const hasChanges = JSON.stringify(validStreams) !== JSON.stringify(streams)
        
        if (hasChanges) {
          console.log('📝 Обнаружены изменения в списке стримов')
          setStreams(validStreams)
          
          if (activeTab === 'live') {
            // Логика для живых стримов
            const currentStreamInNewList = validStreams.find(stream => 
              stream.stream_key === activeStreamKey
            )
            
            // Если текущий стрим больше не активен или его нет в списке - сбрасываем
            if (activeStreamKey && (!currentStreamInNewList || !currentStreamInNewList.is_active)) {
              console.log('❌ Текущий стрим больше не активен, сбрасываем выбор')
              setActiveStreamKey(null)
              setActiveStreamDetail(null)
            }
            
            // Автоматически выбираем первый активный стрим только при первой загрузке
            const firstActiveStream = validStreams.find(stream => stream.is_active)
            if (firstActiveStream && !activeStreamKey) {
              console.log('🎯 Автовыбор активного стрима:', firstActiveStream.stream_key)
              setActiveStreamKey(firstActiveStream.stream_key)
            }
          }
        } else {
          console.log('👌 Изменений в списке стримов нет')
        }
      }
    } catch (error) {
      console.error('❌ Ошибка загрузки стримов:', error)
    } finally {
      if (showLoading) {
        setIsLoadingStreams(false)
      }
    }
  }

  // Загрузка списка стримов - быстрое обновление каждые 10 секунд
  useEffect(() => {
    // Первая загрузка с индикатором
    loadStreams(true)
    
    // Частое автообновление каждые 5 секунд для быстрого реагирования на изменения
    const streamsInterval = setInterval(() => {
      loadStreams(false) // Без показа загрузки для автообновления
    }, 5000) // 5 секунд
    
    console.log('⏰ Запущено автообновление стримов каждые 5 секунд')
    
    return () => {
      clearInterval(streamsInterval)
      console.log('🛑 Остановлено автообновление стримов')
    }
  }, [activeTab]) // Добавляем activeTab для перезапуска при смене вкладки

  // Загрузка деталей выбранного стрима - быстрое обновление каждые 15 секунд
  useEffect(() => {
    if (!activeStreamKey) {
      setActiveStreamDetail(null)
      return
    }

    const loadStreamDetail = async (showLoading: boolean = false) => {
      if (showLoading) {
        setIsLoadingStream(true)
      }
      
      try {
        console.log('🔄 Загружаем детали стрима:', activeStreamKey)
        const streamDetail = await getStreamDetail(activeStreamKey)
        
        if (streamDetail) {
          // Исправляем URL стрима
          const fixedStreamDetail = {
            ...streamDetail,
            stream_url: fixStreamUrl(streamDetail.stream_url)
          }
          
          // Проверяем, если стрим больше не активен - сбрасываем все
          if (!streamDetail.is_active) {
            console.log('⏹️ Стрим больше не активен, сбрасываем:', activeStreamKey)
            setActiveStreamKey(null) // Сначала сбрасываем ключ
            setActiveStreamDetail(null) // Затем детали
            return
          }
          
          // Проверяем, изменились ли детали
          const hasChanges = JSON.stringify(fixedStreamDetail) !== JSON.stringify(activeStreamDetail)
          
          if (hasChanges) {
            console.log('📝 Обновлены детали стрима:', activeStreamKey)
            setActiveStreamDetail(fixedStreamDetail)
          }
        } else {
          console.warn('⚠️ Стрим не найден:', activeStreamKey)
          setActiveStreamDetail(null)
          setActiveStreamKey(null) // Сбрасываем выбор несуществующего стрима
        }
      } catch (error) {
        console.error('❌ Ошибка загрузки деталей стрима:', error)
        // Не сбрасываем стрим при ошибке сети, может быть временная проблема
      } finally {
        if (showLoading) {
          setIsLoadingStream(false)
        }
      }
    }

    // Первая загрузка с индикатором
    loadStreamDetail(true)
    
    // Частое автообновление деталей каждые 5 секунд
    const detailsInterval = setInterval(() => {
      // Проверяем активность стрима перед обновлением
      const currentStream = streams.find(s => s.stream_key === activeStreamKey)
      if (currentStream && currentStream.is_active) {
        loadStreamDetail(false) // Без показа загрузки для автообновления
      } else {
        console.log('🛑 Остановка обновления деталей - стрим неактивен')
        setActiveStreamKey(null)
        setActiveStreamDetail(null)
      }
    }, 5000) // 5 секунд
    
    console.log('⏰ Запущено автообновление деталей стрима каждые 5 секунд')
    
    return () => {
      clearInterval(detailsInterval)
      console.log('🛑 Остановлено автообновление деталей стрима')
    }
  }, [activeStreamKey, streams]) // Добавляем streams в зависимости

  const handleStreamSelect = (streamKey: string) => {
    console.log('👆 Пользователь выбрал стрим:', streamKey)
    setActiveStreamKey(streamKey)
    // Сбрасываем выбранную запись при смене стрима
    setSelectedRecording(null)
    setShowRecordingPlayer(false)
    console.log('📡 ActiveStreamKey установлен:', streamKey)
  }

  const handleRecordingSelect = (recording: StreamRecordingType) => {
    console.log('🎬 Пользователь выбрал запись:', recording.id)
    setSelectedRecording(recording)
    setShowRecordingPlayer(true)
  }

  const handleCloseRecordingPlayer = () => {
    setSelectedRecording(null)
    setShowRecordingPlayer(false)
  }

  const handleForceReset = () => {
    console.log('🔄 Принудительный сброс состояния стримов')
    setActiveStreamKey(null)
    setActiveStreamDetail(null)
    setSelectedRecording(null)
    setShowRecordingPlayer(false)
    loadStreams(true) // Перезагружаем список
  }

  const handleTabChange = (tab: 'live' | 'recent') => {
    setActiveTab(tab)
    // Сбрасываем выбранные элементы при смене вкладки
    setSelectedRecording(null)
    setShowRecordingPlayer(false)
    
    if (tab === 'recent') {
      // При переходе на вкладку недавних стримов сбрасываем текущий активный стрим
      setActiveStreamKey(null)
      setActiveStreamDetail(null)
    } else {
      // При переходе на живые стримы сбрасываем выбранный недавний стрим
      setSelectedRecentStreamKey(null)
    }
    
    // Перезагружаем список стримов для новой вкладки
    loadStreams(true)
  }

  const handleRecentStreamSelect = (streamKey: string) => {
    console.log('🕐 Пользователь выбрал недавний стрим:', streamKey)
    setSelectedRecentStreamKey(streamKey)
    // Сбрасываем выбранную запись при смене стрима
    setSelectedRecording(null)
    setShowRecordingPlayer(false)
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>
          <i className="fas fa-play-circle"></i>
          Live Stream
        </h1>
        <button 
          className="btn btn-sm reset-btn"
          onClick={handleForceReset}
          title="Сбросить все и обновить"
        >
          <i className="fas fa-redo"></i>
          Сброс
        </button>
      </header>

      <main className="main-content">
        <div className="video-section">
          {/* Live Stream Player */}
          <ErrorBoundary fallback={
            <div className="loading-overlay">
              <div className="loading-text" style={{color: '#ef4444', marginBottom: '1rem'}}>
                ❌ Ошибка видеоплеера
              </div>
              <button className="btn btn-primary" onClick={() => window.location.reload()}>
                <i className="fas fa-refresh"></i>
                Перезагрузить страницу
              </button>
            </div>
          }>
            <HLSVideoPlayer
              streamUrl={activeStreamDetail?.stream_url}
              streamName={activeStreamDetail?.name}
              streamStartedAt={activeStreamDetail?.started_at}
              isLoading={isLoadingStream}
              isActive={activeStreamDetail?.is_active ?? false}
            />
          </ErrorBoundary>

          {/* Recordings Section */}
          <div className="recordings-section">
            {!showRecordingPlayer ? (
              // Список записей
              <RecordingsList
                streamKey={(activeTab === 'live' ? activeStreamKey : selectedRecentStreamKey) || undefined}
                streamName={activeTab === 'live' ? activeStreamDetail?.name : 
                  selectedRecentStreamKey ? `Стрим ${selectedRecentStreamKey}` : undefined}
                onRecordingSelect={handleRecordingSelect}
                className="recordings-list-container"
              />
            ) : (
              // Плеер записей
              <div className="recording-player-section">
                <div className="recording-player-header">
                  <button 
                    className="btn btn-secondary"
                    onClick={handleCloseRecordingPlayer}
                    title="Вернуться к списку записей"
                  >
                    <i className="fas fa-arrow-left"></i>
                    Назад к записям
                  </button>
                  <h4>Просмотр записи</h4>
                </div>
                <RecordingPlayer
                  recording={selectedRecording}
                  className="recording-player-container"
                  onRefreshRecordings={() => loadStreams(true)}
                />
              </div>
            )}
          </div>
        </div>

        <div className="sidebar">
          {/* Вкладки */}
          <div className="sidebar-tabs">
            <button 
              className={`tab-button ${activeTab === 'live' ? 'active' : ''}`}
              onClick={() => handleTabChange('live')}
            >
              <i className="fas fa-broadcast-tower"></i>
              Живые стримы
            </button>
            <button 
              className={`tab-button ${activeTab === 'recent' ? 'active' : ''}`}
              onClick={() => handleTabChange('recent')}
            >
              <i className="fas fa-history"></i>
              Недавние
            </button>
          </div>

          {/* Содержимое вкладок */}
          <StreamList
            streams={streams}
            activeStreamKey={activeTab === 'live' ? (activeStreamKey || undefined) : (selectedRecentStreamKey || undefined)}
            onStreamSelect={activeTab === 'live' ? handleStreamSelect : handleRecentStreamSelect}
            isLoading={isLoadingStreams}
            onRefresh={() => loadStreams(true)}
          />
        </div>
      </main>
    </div>
  )
} 