import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:8000/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export default api

export const chatApi = {
  createChat: (title?: string) => api.post('/chat/new', { title }),
  listChats: () => api.get('/chat'),
  getMessages: (chatId: string) => api.get(`/chat/${chatId}/messages`),
  query: (chatId: string, question: string) => api.post('/chat/query', { chat_id: chatId, question }),
}
