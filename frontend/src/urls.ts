const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000'

// Стримы
export const STREAMS_LIST_URL = `${API_BASE_URL}/api/streams/`
export const STREAM_DETAIL_URL = (streamKey: string) => `${API_BASE_URL}/api/streams/${streamKey}/`
export const RECENT_STREAMS_URL = `${API_BASE_URL}/api/streams/recent/`

// Записи стримов
export const RECORDINGS_BASE_URL = `${API_BASE_URL}/api/streams/recordings`
export const STREAM_RECORDINGS_URL = (streamKey: string) => `${RECORDINGS_BASE_URL}/stream/${streamKey}/`
export const RECORDING_DETAIL_URL = (recordingId: string) => `${RECORDINGS_BASE_URL}/${recordingId}/`
export const RECORDING_DOWNLOAD_URL = (recordingId: string) => `${RECORDINGS_BASE_URL}/${recordingId}/download/`
export const RECORDING_FRAMES_URL = (recordingId: string) => `${RECORDINGS_BASE_URL}/${recordingId}/frames/`
export const RECORDING_DOWNLOAD_INFO_URL = (recordingId: string) => `${RECORDINGS_BASE_URL}/${recordingId}/download/info/` 