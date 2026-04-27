import { useEffect, useState } from 'react'
import api from '../api'

export function useProjects() {
  const [projects, setProjects] = useState([])

  const load = () =>
    api.get('/projects').then(r => setProjects(r.data)).catch(() => {})

  useEffect(() => { load() }, [])

  return { projects, reload: load }
}
