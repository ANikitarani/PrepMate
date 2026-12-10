import axios from 'axios'

const api = axios.create({ baseURL: '/api', timeout: 5000 })

export async function getHealth() {
  const { data } = await api.get('/health')
  return data
}

export default api
