export interface StreamListType {
  stream_key: string
  name: string
  is_active: boolean
  started_at: string | null
  ended_at?: string | null
  resolution: string
  fps: number
}

export interface StreamDetailType {
  name: string
  stream_key: string
  resolution: string
  fps: number
  started_at: string | null
  ended_at?: string | null
  description: string
  is_active: boolean
  stream_url?: string
  rtmp_url?: string
  viewer_count?: number
  bitrate?: number
  uptime?: number
}

// Тип для недавних (завершенных) стримов
export interface RecentStreamType {
  stream_key: string
  name: string
  started_at: string
  ended_at: string
  duration: number // Длительность стрима в секундах
  resolution: string
  fps: number
  total_recordings: number // Количество записей этого стрима
  total_recordings_duration: number // Общая длительность записей в секундах
  status: 'completed' | 'failed' // Статус завершения стрима
}

// Типы для записей стримов
export interface StreamRecordingType {
  id: string
  stream_key: string
  stream_name: string
  part_number: number // Номер части (1, 2, 3...)
  total_parts: number // Общее количество частей
  started_at: string
  ended_at: string | null
  duration: number // Длительность в секундах
  file_size: number // Размер файла в байтах
  resolution: string
  fps: number
  recording_url: string | null // URL для просмотра
  download_url: string | null // URL для скачивания
  thumbnail_url?: string | null // Превью кадр
  status: 'processing' | 'ready' | 'failed' | 'deleted' // Статус записи
  bitrate?: number | null // Битрейт в kbps
  codec: string // Видео кодек
  created_at: string
  updated_at: string
}

export interface StreamRecordingsListType {
  stream_key: string
  stream_name: string
  total_recordings: number
  total_duration: number // Общая длительность всех записей
  recordings: StreamRecordingType[]
}

// Типы для плеера записей
export interface RecordingPlayerState {
  isPlaying: boolean
  currentTime: number
  duration: number
  volume: number
  isMuted: boolean
  isFullscreen: boolean
  playbackRate: number
  currentFrame: number
  totalFrames: number
  isFrameByFrame: boolean // Режим покадрового просмотра
}

export interface VideoFrame {
  frameNumber: number
  timestamp: number
  thumbnailUrl?: string
}

export interface APIResponse<T> {
  data: T
  status: number
  message?: string
}

export interface RequestParams {
  url: string
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
  data?: any
  headers?: Record<string, string>
} 