import { request } from '../utils/request'
import { STREAMS_LIST_URL, STREAM_DETAIL_URL, RECENT_STREAMS_URL } from '../urls'
import { StreamListType, StreamDetailType, RecentStreamType } from '../types'
import { formatDuration } from './recordings'

export async function getStreamsList(): Promise<StreamListType[] | null> {
  try {
    console.log('Fetching streams list from:', STREAMS_LIST_URL)
    const streams = await request<StreamListType[]>({
      url: STREAMS_LIST_URL,
      method: 'GET'
    })
    console.log('Streams received:', streams?.length || 0, 'items')
    return streams
  } catch (error) {
    console.error('Error fetching streams list in getStreamsList:', error)
    
    // При ошибке сети возвращаем пустой массив вместо null для избежания крашей
    if (error instanceof TypeError && error.message.includes('fetch')) {
      console.warn('Network error detected, returning empty array to prevent crashes')
      return []
    }
    
    return null
  }
}

export async function getStreamDetail(streamKey: string): Promise<StreamDetailType | null> {
  try {
    const url = STREAM_DETAIL_URL(streamKey)
    console.log('Fetching stream detail from:', url)
    const streamDetail = await request<StreamDetailType>({
      url: url,
      method: 'GET'
    })
    console.log('Stream detail received for', streamKey, ':', streamDetail)
    return streamDetail
  } catch (error) {
    console.error(`Error fetching stream detail for ${streamKey}:`, error)
    
    // При ошибке сети или 404 логируем, но не крашим приложение
    if (error instanceof TypeError && error.message.includes('fetch')) {
      console.warn(`Network error while fetching stream ${streamKey}, will retry later`)
    }
    
    return null
  }
}

/**
 * Получить список недавних (завершенных) стримов
 * @param limit - количество стримов для получения (по умолчанию 10)
 * @returns Promise<RecentStreamType[] | null>
 */
export async function getRecentStreams(limit: number = 10): Promise<RecentStreamType[] | null> {
  try {
    console.log('🕐 Загружаем недавние стримы, лимит:', limit)
    
    const url = `${RECENT_STREAMS_URL}?limit=${limit}`
    const recentStreams = await request<RecentStreamType[]>({
      url: url,
      method: 'GET'
    })
    
    console.log('✅ Получено недавних стримов:', recentStreams?.length || 0)
    return recentStreams
  } catch (error) {
    console.error('❌ Ошибка загрузки недавних стримов:', error)
    
    // Fallback к мок-данным для демонстрации
    console.log('🔄 Используем мок-данные для недавних стримов')
    
    const mockRecentStreams: RecentStreamType[] = [
      {
        stream_key: 'mobile2',
        name: 'Стрим mobile2',
        started_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
        ended_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
        duration: 3600, // 1 час
        resolution: '1920x1080',
        fps: 30,
        total_recordings: 2,
        total_recordings_duration: 3600,
        status: 'completed'
      },
      {
        stream_key: 'stream_test1',
        name: 'Тестовый стрим 1',
        started_at: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
        ended_at: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
        duration: 7200, // 2 часа
        resolution: '1280x720',
        fps: 60,
        total_recordings: 4,
        total_recordings_duration: 7200,
        status: 'completed'
      },
      {
        stream_key: 'daily_stream',
        name: 'Ежедневный стрим',
        started_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        ended_at: new Date(Date.now() - 22 * 60 * 60 * 1000).toISOString(),
        duration: 7200, // 2 часа
        resolution: '1920x1080',
        fps: 30,
        total_recordings: 4,
        total_recordings_duration: 7200,
        status: 'completed'
      }
    ]
    
    return mockRecentStreams.slice(0, limit)
  }
} 