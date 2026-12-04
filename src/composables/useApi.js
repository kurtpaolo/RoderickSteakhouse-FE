// Centralized Axios client for talking to the Laravel /api/v1 backend
import axios from 'axios'

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

const api = axios.create({
  baseURL,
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

export default api
