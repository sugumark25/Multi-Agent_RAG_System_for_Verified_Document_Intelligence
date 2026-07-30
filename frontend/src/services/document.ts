import api from './api'

export interface DocumentMetadata {
  id: number
  filename: string
  created_at: string
}

export async function uploadDocuments(files: File[]) {
  const formData = new FormData()
  files.forEach((file) => formData.append('files', file))
  const response = await api.post('/upload', formData)
  return response.data
}

export async function listDocuments() {
  const response = await api.get('/upload/list')
  return response.data as DocumentMetadata[]
}
