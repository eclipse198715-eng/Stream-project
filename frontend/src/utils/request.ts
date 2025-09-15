import axios, { AxiosResponse } from 'axios'
import { RequestParams } from '../types'

const apiClient = axios.create({
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error.response?.data || error.message)
    return Promise.reject(error)
  }
)

export async function request<T>(params: RequestParams): Promise<T> {
  try {
    const response: AxiosResponse<T> = await apiClient({
      url: params.url,
      method: params.method,
      data: params.data,
      headers: params.headers,
    })
    
    return response.data
  } catch (error) {
    console.error(`Request failed for ${params.url}:`, error)
    throw error
  }
} 