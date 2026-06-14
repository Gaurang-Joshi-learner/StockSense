import axios from 'axios'
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000', timeout: 60000 })
api.interceptors.request.use(cfg => {
  const t = localStorage.getItem('access_token')
  if (t) cfg.headers.Authorization = `Bearer ${t}`
  return cfg
})
api.interceptors.response.use(res => res, async err => {
  const orig = err.config
  if (err.response?.status === 401 && !orig._retry) {
    orig._retry = true
    try {
      const r = localStorage.getItem('refresh_token')
      if (!r) throw new Error('no refresh')
      const { data } = await axios.post(
        `${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/auth/refresh`,
        { refresh_token: r }
      )
      localStorage.setItem('access_token', data.access_token)
      localStorage.setItem('refresh_token', data.refresh_token)
      orig.headers.Authorization = `Bearer ${data.access_token}`
      return api(orig)
    } catch {
      localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token')
      window.location.href = '/login'
    }
  }
  return Promise.reject(err)
})
export default api
