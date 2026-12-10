// Centralized Axios client for talking to the Laravel /api/v1 backend
import axios from 'axios'

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

const api = axios.create({
  baseURL,
  timeout: 20000,
  headers: {
    Accept: 'application/json',
  },
})

// Attach the Sanctum Bearer token on every outgoing request if signed in
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(response => response, error => {
  const requestUrl = String(error.config?.url || '')
  if (
    error?.response?.status === 401
    && !requestUrl.startsWith('/auth/login')
    && !requestUrl.startsWith('/auth/register')
  ) {
    window.dispatchEvent(new Event('roderick-auth-expired'))
  }
  return Promise.reject(error)
})

export default api
