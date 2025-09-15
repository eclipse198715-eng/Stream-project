import React, { useState, useRef, useCallback } from 'react'
import { LocalVideoPlayer as LocalPlayer } from '../components/LocalVideoPlayer'
import { formatDuration } from '../services/recordings'

interface LocalVideoFile {
  id: string
  name: string
  size: number
  type: string
  url: string
  duration?: number
  fps?: number
  resolution?: string
}

export const LocalVideoPlayer: React.FC = () => {
  const [uploadedFile, setUploadedFile] = useState<LocalVideoFile | null>(null)
  const [isDragOver, setIsDragOver] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Обработка drag & drop
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
    setError(null)

    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) {
      handleFileSelect(files[0])
    }
  }, [])

  // Обработка выбора файла через кнопку
  const handleFileSelect = useCallback((file: File) => {
    setError(null)
    setIsLoading(true)

    // Проверяем тип файла
    if (!file.type.startsWith('video/')) {
      setError('Пожалуйста, выберите видео файл (MP4, AVI, MOV, etc.)')
      setIsLoading(false)
      return
    }

    // Проверяем размер файла (максимум 500MB)
    const maxSize = 500 * 1024 * 1024 // 500MB
    if (file.size > maxSize) {
      setError('Файл слишком большой. Максимальный размер: 500MB')
      setIsLoading(false)
      return
    }

    // Создаем URL для файла
    const fileUrl = URL.createObjectURL(file)
    
    // Анализируем видео для получения метаданных
    const video = document.createElement('video')
    video.preload = 'metadata'
    
    video.onloadedmetadata = () => {
      const localVideo: LocalVideoFile = {
        id: `local_${Date.now()}`,
        name: file.name,
        size: file.size,
        type: file.type,
        url: fileUrl,
        duration: video.duration,
        fps: 30, // По умолчанию, можно попытаться определить точнее
        resolution: `${video.videoWidth}x${video.videoHeight}`
      }
      
      setUploadedFile(localVideo)
      setIsLoading(false)
      console.log('✅ Видео загружено:', localVideo)
    }

    video.onerror = () => {
      setError('Не удалось загрузить видео файл')
      setIsLoading(false)
      URL.revokeObjectURL(fileUrl)
    }

    video.src = fileUrl
  }, [])

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      handleFileSelect(file)
    }
  }, [handleFileSelect])

  const handleBrowseClick = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleRemoveFile = useCallback(() => {
    if (uploadedFile) {
      URL.revokeObjectURL(uploadedFile.url)
      setUploadedFile(null)
    }
    setError(null)
  }, [uploadedFile])

  return (
    <div className="local-video-page">
      <header className="page-header">
        <h1>
          <i className="fas fa-upload"></i>
          Просмотр локального видео
        </h1>
        <p>Загрузите видео файл для покадрового просмотра</p>
      </header>

      <main className="page-content">
        {!uploadedFile ? (
          // Зона загрузки
          <div className="upload-section">
            <div 
              className={`upload-zone ${isDragOver ? 'drag-over' : ''}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <div className="upload-content">
                <div className="upload-icon">
                  <i className="fas fa-cloud-upload-alt"></i>
                </div>
                <h3>Загрузите видео файл</h3>
                <p>Перетащите файл сюда или нажмите кнопку для выбора</p>
                <div className="upload-requirements">
                  <p><strong>Поддерживаемые форматы:</strong> MP4, AVI, MOV, MKV, WebM</p>
                  <p><strong>Максимальный размер:</strong> 500MB</p>
                </div>
                <button 
                  className="btn btn-primary upload-btn"
                  onClick={handleBrowseClick}
                  disabled={isLoading}
                >
                  <i className="fas fa-folder-open"></i>
                  {isLoading ? 'Загрузка...' : 'Выбрать файл'}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*"
                  onChange={handleFileInputChange}
                  style={{ display: 'none' }}
                />
              </div>
            </div>

            {error && (
              <div className="upload-error">
                <i className="fas fa-exclamation-triangle"></i>
                <span>{error}</span>
              </div>
            )}
          </div>
        ) : (
          // Плеер
          <div className="player-section">
            <div className="player-header">
              <div className="file-info">
                <h3>
                  <i className="fas fa-video"></i>
                  {uploadedFile.name}
                </h3>
                <div className="file-details">
                  <span>{formatDuration(uploadedFile.duration || 0)}</span>
                  <span>{uploadedFile.resolution}</span>
                  <span>{uploadedFile.fps} FPS</span>
                  <span>{(uploadedFile.size / 1024 / 1024).toFixed(1)} MB</span>
                </div>
              </div>
              <button 
                className="btn btn-secondary"
                onClick={handleRemoveFile}
                title="Загрузить другое видео"
              >
                <i className="fas fa-times"></i>
                Закрыть
              </button>
            </div>

            <div className="player-container">
              <LocalPlayer
                videoUrl={uploadedFile.url}
                videoName={uploadedFile.name}
                duration={uploadedFile.duration || 0}
                fps={uploadedFile.fps || 30}
                resolution={uploadedFile.resolution || '1920x1080'}
                onClose={handleRemoveFile}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
