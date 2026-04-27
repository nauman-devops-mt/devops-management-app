import { useEffect, useState } from 'react'
import { CloudUpload, RotateCcw, RefreshCw } from 'lucide-react'
import api from '../api'

export default function Backup() {
  const [snapshots, setSnapshots] = useState([])
  const [loading, setLoading] = useState(false)
  const [pushing, setPushing] = useState(false)
  const [restoring, setRestoring] = useState(null)
  const [msg, setMsg] = useState('')

  const loadList = () => {
    setLoading(true)
    api.get('/backup/s3/list')
      .then(r => setSnapshots(r.data))
      .catch(e => setMsg(e.response?.data?.detail || 'Failed to list backups'))
      .finally(() => setLoading(false))
  }
  useEffect(() => { loadList() }, [])

  const pushBackup = async () => {
    setPushing(true)
    setMsg('')
    try {
      const { data } = await api.post('/backup/s3')
      setMsg(`Backup pushed: ${data.key}`)
      loadList()
    } catch (e) {
      setMsg(e.response?.data?.detail || 'Backup failed')
    } finally {
      setPushing(false)
    }
  }

  const restore = async (key) => {
    if (!confirm(`Restore from "${key}"? Current data will be replaced. You will be logged out.`)) return
    setRestoring(key)
    try {
      await api.post(`/backup/s3/restore?key=${encodeURIComponent(key)}`)
      setMsg('Restore complete. Redirecting to login...')
      setTimeout(() => { window.location.href = '/login' }, 2000)
    } catch (e) {
      setMsg(e.response?.data?.detail || 'Restore failed')
    } finally {
      setRestoring(null)
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-100 mb-5">Backup & Restore</h1>

      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={pushBackup}
          disabled={pushing}
          className="flex items-center gap-2 bg-vault-600 hover:bg-vault-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
        >
          <CloudUpload size={15} />
          {pushing ? 'Pushing to S3...' : 'Backup Now to S3'}
        </button>
        <button
          onClick={loadList}
          disabled={loading}
          className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium px-3 py-2 rounded-lg transition-colors"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {msg && (
        <div className={`mb-4 text-sm px-4 py-3 rounded-lg border ${msg.includes('failed') || msg.includes('Failed') ? 'bg-red-900/30 border-red-700 text-red-300' : 'bg-green-900/30 border-green-700 text-green-300'}`}>
          {msg}
        </div>
      )}

      <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wide mb-3">S3 Snapshots</h2>
      {snapshots.length === 0 && !loading && <p className="text-gray-500 text-sm">No snapshots found in S3.</p>}
      <div className="space-y-2">
        {snapshots.map(snap => (
          <div key={snap.key} className="bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-mono text-gray-100">{snap.key.replace('backups/', '')}</p>
              <p className="text-xs text-gray-500 mt-0.5">{new Date(snap.last_modified).toLocaleString()} · {(snap.size / 1024).toFixed(1)} KB</p>
            </div>
            <button
              onClick={() => restore(snap.key)}
              disabled={restoring === snap.key}
              className="flex items-center gap-1.5 text-xs bg-yellow-700 hover:bg-yellow-600 text-white px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
            >
              <RotateCcw size={12} />
              {restoring === snap.key ? 'Restoring...' : 'Restore'}
            </button>
          </div>
        ))}
      </div>

      <div className="mt-8 p-4 bg-gray-900 border border-gray-800 rounded-xl">
        <h3 className="text-sm font-semibold text-gray-300 mb-2">Migrating to a New Server</h3>
        <ol className="text-sm text-gray-400 space-y-1 list-decimal list-inside">
          <li>On the new server: clone the repo, configure <code className="text-gray-200 bg-gray-800 px-1 rounded">.env</code> with the same AWS credentials</li>
          <li>Run <code className="text-gray-200 bg-gray-800 px-1 rounded">docker compose up</code></li>
          <li>Open this page → select the latest snapshot → click Restore</li>
          <li>Login with your master password — all data is back</li>
        </ol>
      </div>
    </div>
  )
}
