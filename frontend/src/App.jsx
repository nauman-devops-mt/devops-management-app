import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Login from './pages/Login'
import Setup from './pages/Setup'
import Backup from './pages/Backup'
import Projects from './pages/Projects'
import ProjectDetail from './pages/ProjectDetail'
import Layout from './components/Layout'
import api from './api'

function App() {
  const [vaultState, setVaultState] = useState(null)

  useEffect(() => {
    api.get('/auth/status')
      .then(r => setVaultState(r.data.configured ? 'configured' : 'unconfigured'))
      .catch(() => setVaultState('configured'))
  }, [])

  // Inactivity auto-lock
  useEffect(() => {
    const TIMEOUT_MS = 15 * 60 * 1000
    let timer
    const reset = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        api.post('/auth/logout').finally(() => { window.location.href = '/login' })
      }, TIMEOUT_MS)
    }
    window.addEventListener('mousemove', reset)
    window.addEventListener('keydown', reset)
    reset()
    return () => {
      clearTimeout(timer)
      window.removeEventListener('mousemove', reset)
      window.removeEventListener('keydown', reset)
    }
  }, [])

  if (vaultState === null) {
    return <div className="flex items-center justify-center h-screen text-gray-400">Loading...</div>
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/setup" element={vaultState === 'unconfigured' ? <Setup /> : <Navigate to="/login" />} />
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/projects" />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:id" element={<ProjectDetail />} />
          <Route path="backup" element={<Backup />} />
        </Route>
        <Route path="*" element={<Navigate to="/projects" />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
