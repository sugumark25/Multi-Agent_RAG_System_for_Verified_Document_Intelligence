import api from './api'

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  full_name: string
  email: string
  password: string
}

export async function login(payload: LoginRequest) {
  const response = await api.post('/api/auth/login', payload)
  return response.data
}

export async function register(payload: RegisterRequest) {
  const response = await api.post('/api/auth/register', payload)
  return response.data
}
