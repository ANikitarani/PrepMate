import { useEffect, useState } from 'react'
import { getHealth } from '../services/api.js'

export function useBackendHealth() {
  const [status, setStatus] = useState({ state: 'checking', message: 'Checking backend…' })

  useEffect(() => {
    let active = true
    getHealth()
      .then((data) => {
        if (active) setStatus({ state: 'online', message: data.message })
      })
      .catch(() => {
        if (active) setStatus({ state: 'offline', message: 'Backend is unavailable. Start the server to connect.' })
      })
    return () => { active = false }
  }, [])

  return status
}
