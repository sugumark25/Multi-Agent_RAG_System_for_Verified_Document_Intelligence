import api from './api'

export interface ChatRequest {
  query: string
}

export interface ChatResponse {
  query: string
  answer: string
  sources: Array<{ source_text: string; citation: string; confidence: number }>
  confidence: number
  verified: boolean
}

export async function sendChatQuery(payload: ChatRequest) {
  const response = await api.post('/chat/query', payload)
  return response.data as ChatResponse
}
