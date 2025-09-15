import { request } from '../utils/request'
import { StreamRecordingsListType, StreamRecordingType, VideoFrame } from '../types'
import { 
  STREAM_RECORDINGS_URL, 
  RECORDING_DETAIL_URL, 
  RECORDING_DOWNLOAD_URL, 
  RECORDING_FRAMES_URL,
  RECORDING_DOWNLOAD_INFO_URL,
  RECORDINGS_BASE_URL 
} from '../urls'

// Мок-данные для разработки (fallback)
const MOCK_RECORDINGS: StreamRecordingType[] = [
  {
    id: 'rec_001',
    stream_key: 'mobile1',
    stream_name: 'Стрим mobile1',
    part_number: 1,
    total_parts: 2,
    started_at: '2024-12-24T10:00:00Z',
    ended_at: '2024-12-24T10:30:00Z',
    duration: 1800, // 30 минут
    file_size: 524288000, // 500MB
    resolution: '1920x1080',
    fps: 30,
    recording_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    download_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    thumbnail_url: 'https://via.placeholder.com/320x180?text=Превью+1',
    status: 'ready',
    bitrate: 2500,
    codec: 'h264',
    created_at: '2024-12-24T10:00:00Z',
    updated_at: '2024-12-24T10:30:00Z'
  },
  {
    id: 'rec_002',
    stream_key: 'mobile1',
    stream_name: 'Стрим mobile1',
    part_number: 2,
    total_parts: 2,
    started_at: '2024-12-24T10:30:00Z',
    ended_at: '2024-12-24T10:45:00Z',
    duration: 900, // 15 минут
    file_size: 262144000, // 250MB
    resolution: '1920x1080',
    fps: 30,
    recording_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    download_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    thumbnail_url: 'https://via.placeholder.com/320x180?text=Превью+2',
    status: 'ready',
    bitrate: 2500,
    codec: 'h264',
    created_at: '2024-12-24T10:30:00Z',
    updated_at: '2024-12-24T10:45:00Z'
  }
]

// Флаг для использования мок-данных в случае ошибки API
const USE_MOCK_FALLBACK = true

// Флаг для отладки
const DEBUG_MODE = true

/**
 * Получить список записей для конкретного стрима
 * @param streamKey - ключ стрима
 * @returns Promise<StreamRecordingsListType | null>
 */
export async function getStreamRecordings(streamKey: string): Promise<StreamRecordingsListType | null> {
  try {
    console.log('🎬 Загружаем записи для стрима:', streamKey)
    
    if (DEBUG_MODE) {
      console.log('🔍 URL запроса:', STREAM_RECORDINGS_URL(streamKey))
    }
    
    const recordings = await request<StreamRecordingsListType>({
      url: STREAM_RECORDINGS_URL(streamKey),
      method: 'GET'
    })
    
    if (DEBUG_MODE) {
      console.log('📊 Ответ API:', recordings)
    }
    
    console.log('✅ Получено записей:', recordings?.total_recordings || 0)
    return recordings
  } catch (error) {
    console.error('❌ Ошибка загрузки записей стрима:', error)
    
    // Возвращаем мок-данные в случае ошибки API
    if (USE_MOCK_FALLBACK) {
      console.log('🔄 Используем мок-данные как fallback для', streamKey)
      
      // Создаём тестовые данные для любого стрима
      const testRecordings: StreamRecordingType[] = [
        {
          id: `rec_001_${streamKey}`,
          stream_key: streamKey,
          stream_name: `Стрим ${streamKey}`,
          part_number: 1,
          total_parts: 3,
          started_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
          ended_at: new Date(Date.now() - 2.5 * 60 * 60 * 1000).toISOString(),
          duration: 1800, // 30 минут
          file_size: 524288000, // 500MB
          resolution: '1920x1080',
          fps: 30,
          recording_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
          download_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
          thumbnail_url: null,
          status: 'ready',
          bitrate: 2500,
          codec: 'h264',
          created_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
          updated_at: new Date(Date.now() - 2.5 * 60 * 60 * 1000).toISOString()
        },
        {
          id: `rec_002_${streamKey}`,
          stream_key: streamKey,
          stream_name: `Стрим ${streamKey}`,
          part_number: 2,
          total_parts: 3,
          started_at: new Date(Date.now() - 2.5 * 60 * 60 * 1000).toISOString(),
          ended_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          duration: 1800, // 30 минут
          file_size: 524288000, // 500MB
          resolution: '1920x1080',
          fps: 30,
          recording_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
          download_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
          thumbnail_url: null,
          status: 'ready',
          bitrate: 2500,
          codec: 'h264',
          created_at: new Date(Date.now() - 2.5 * 60 * 60 * 1000).toISOString(),
          updated_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
        },
        {
          id: `rec_003_${streamKey}`,
          stream_key: streamKey,
          stream_name: `Стрим ${streamKey}`,
          part_number: 3,
          total_parts: 3,
          started_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          ended_at: new Date(Date.now() - 1.75 * 60 * 60 * 1000).toISOString(),
          duration: 900, // 15 минут
          file_size: 262144000, // 250MB
          resolution: '1920x1080',
          fps: 30,
          recording_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
          download_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
          thumbnail_url: null,
          status: 'ready',
          bitrate: 2500,
          codec: 'h264',
          created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          updated_at: new Date(Date.now() - 1.75 * 60 * 60 * 1000).toISOString()
        }
      ]
      
      const mockResponse: StreamRecordingsListType = {
        stream_key: streamKey,
        stream_name: `Стрим ${streamKey}`,
        total_recordings: testRecordings.length,
        total_duration: testRecordings.reduce((sum, rec) => sum + rec.duration, 0),
        recordings: testRecordings
      }
      
      console.log('✅ Возвращаем тестовые данные:', mockResponse)
      return mockResponse
    }
    
    return null
  }
}

/**
 * Получить информацию о конкретной записи
 * @param recordingId - ID записи
 * @returns Promise<StreamRecordingType | null>
 */
export async function getRecordingDetail(recordingId: string): Promise<StreamRecordingType | null> {
  try {
    console.log('📹 Загружаем детали записи:', recordingId)
    
    const recording = await request<StreamRecordingType>({
      url: RECORDING_DETAIL_URL(recordingId),
      method: 'GET'
    })
    
    console.log('✅ Детали записи загружены')
    return recording
  } catch (error) {
    console.error('❌ Ошибка загрузки деталей записи:', error)
    
    // Fallback к мок-данным
    if (USE_MOCK_FALLBACK) {
      const mockRecording = MOCK_RECORDINGS.find(rec => rec.id === recordingId)
      return mockRecording || null
    }
    
    return null
  }
}

/**
 * Получить список всех записей (для админки)
 * @param page - номер страницы
 * @param limit - количество записей на странице
 * @returns Promise<StreamRecordingsListType | null>
 */
export async function getAllRecordings(page: number = 1, limit: number = 20): Promise<StreamRecordingsListType | null> {
  try {
    console.log('🎬 Загружаем все записи, страница:', page)
    
    const recordings = await request<StreamRecordingsListType>({
      url: `${RECORDINGS_BASE_URL}/?page=${page}&limit=${limit}`,
      method: 'GET'
    })
    
    console.log('✅ Получено записей:', recordings?.total_recordings || 0)
    return recordings
  } catch (error) {
    console.error('❌ Ошибка загрузки всех записей:', error)
    
    // Fallback к мок-данным
    if (USE_MOCK_FALLBACK) {
      return {
        stream_key: '',
        stream_name: 'Все записи',
        total_recordings: MOCK_RECORDINGS.length,
        total_duration: MOCK_RECORDINGS.reduce((sum, rec) => sum + rec.duration, 0),
        recordings: MOCK_RECORDINGS
      }
    }
    
    return null
  }
}

/**
 * Скачать запись
 * @param recordingId - ID записи
 * @param fileName - имя файла для скачивания
 */
export async function downloadRecording(recordingId: string, fileName?: string): Promise<void> {
  try {
    console.log('⬇️ Начинаем скачивание записи:', recordingId)
    
    // Используем прямую ссылку на скачивание
    const downloadUrl = RECORDING_DOWNLOAD_URL(recordingId)
    
    // Создаем ссылку для скачивания
    const link = document.createElement('a')
    link.href = downloadUrl
    link.target = '_blank'
    
    if (fileName) {
      link.download = fileName
    }
    
    // Добавляем в DOM, кликаем и удаляем
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    
    console.log('✅ Скачивание начато')
  } catch (error) {
    console.error('❌ Ошибка скачивания записи:', error)
    throw error
  }
}

/**
 * Получить кадры для покадрового просмотра
 * @param recordingId - ID записи
 * @param startTime - начальное время в секундах
 * @param endTime - конечное время в секундах
 * @param frameRate - количество кадров в секунду для извлечения
 * @returns Promise<VideoFrame[]>
 */
export async function getRecordingFrames(
  recordingId: string, 
  startTime: number = 0, 
  endTime?: number,
  frameRate: number = 1
): Promise<VideoFrame[]> {
  try {
    console.log('🎞️ Загружаем кадры для записи:', recordingId)
    
    const params = new URLSearchParams({
      start_time: startTime.toString(),
      frame_rate: frameRate.toString()
    })
    
    if (endTime !== undefined) {
      params.append('end_time', endTime.toString())
    }
    
    const frames = await request<VideoFrame[]>({
      url: `${RECORDING_FRAMES_URL(recordingId)}?${params}`,
      method: 'GET'
    })
    
    console.log('✅ Получено кадров:', frames?.length || 0)
    return frames || []
  } catch (error) {
    console.error('❌ Ошибка загрузки кадров:', error)
    
    // Fallback - генерируем виртуальные кадры
    if (USE_MOCK_FALLBACK) {
      return generateVirtualFrames(startTime, endTime || 30, frameRate)
    }
    
    return []
  }
}

/**
 * Генерирует виртуальные кадры для демо
 */
function generateVirtualFrames(startTime: number, endTime: number, frameRate: number): VideoFrame[] {
  const frames: VideoFrame[] = []
  let currentTime = startTime
  let frameNumber = Math.floor(startTime * 30) // 30 FPS для демо
  
  while (currentTime <= endTime && frames.length < 100) {
    frames.push({
      frameNumber,
      timestamp: currentTime,
      thumbnailUrl: `https://via.placeholder.com/160x90?text=Кадр+${frameNumber}`
    })
    
    currentTime += 1.0 / frameRate
    frameNumber += Math.floor(30 / frameRate)
  }
  
  return frames
}

/**
 * Получить превью кадр для записи
 * @param recordingId - ID записи
 * @param timestamp - время в секундах
 * @returns Promise<string | null> - URL превью изображения
 */
export async function getRecordingThumbnail(recordingId: string, timestamp: number = 0): Promise<string | null> {
  try {
    console.log('🖼️ Загружаем превью для записи:', recordingId, 'время:', timestamp)
    
    const response = await request<{ thumbnail_url: string }>({
      url: `${RECORDINGS_BASE_URL}/${recordingId}/thumbnail/?timestamp=${timestamp}`,
      method: 'GET'
    })
    
    console.log('✅ Превью загружено')
    return response?.thumbnail_url || null
  } catch (error) {
    console.error('❌ Ошибка загрузки превью:', error)
    
    // Fallback - возвращаем placeholder
    if (USE_MOCK_FALLBACK) {
      return `https://via.placeholder.com/320x180?text=Превью+${Math.floor(timestamp)}с`
    }
    
    return null
  }
}

/**
 * Получить информацию о возможности скачивания записи
 * @param recordingId - ID записи
 * @returns Promise<object | null>
 */
export async function getRecordingDownloadInfo(recordingId: string): Promise<any | null> {
  try {
    console.log('💾 Получаем информацию о скачивании записи:', recordingId)
    
    const info = await request({
      url: RECORDING_DOWNLOAD_INFO_URL(recordingId),
      method: 'GET'
    })
    
    console.log('✅ Информация о скачивании получена')
    return info
  } catch (error) {
    console.error('❌ Ошибка получения информации о скачивании:', error)
    return null
  }
}

/**
 * Удалить запись (только для админов)
 * @param recordingId - ID записи
 * @returns Promise<boolean>
 */
export async function deleteRecording(recordingId: string): Promise<boolean> {
  try {
    console.log('🗑️ Удаляем запись:', recordingId)
    
    await request({
      url: `${RECORDINGS_BASE_URL}/${recordingId}/delete/`,
      method: 'DELETE'
    })
    
    console.log('✅ Запись удалена')
    return true
  } catch (error) {
    console.error('❌ Ошибка удаления записи:', error)
    return false
  }
}

/**
 * Форматирование размера файла
 * @param bytes - размер в байтах
 * @returns строка с человекочитаемым размером
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Б'
  
  const k = 1024
  const sizes = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

/**
 * Форматирование длительности
 * @param seconds - длительность в секундах
 * @returns строка в формате ЧЧ:ММ:СС или ММ:СС
 */
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  
  if (hours > 0) {
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
} 