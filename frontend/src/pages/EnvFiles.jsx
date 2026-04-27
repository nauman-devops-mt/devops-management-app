import { useEffect, useRef, useState } from 'react'
import { Plus, Download, Trash2, Upload } from 'lucide-react'
import Modal from '../components/Modal'
import ProjectSelect from '../components/ProjectSelect'
import { useProjects } from '../hooks/useProjects'
import api from '../api'

const ENVS = ['dev', 'staging', 'prod', 'local', 'other']

export default function EnvFiles() {
  const [files, setFiles] = useState([])
  const [modal, setModal] = useState(false)
  const [project, setProject] = useState('')
  const [environment, setEnvironment] = useState('dev')
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const inputRef = useRef()

  const { projects } = useProjects()
  const load = () => api.get('/envfiles').then(r => setFiles(r.data))
  useEffect(() => { load() }, [])

  // Group by project
  const grouped = files.reduce((acc, f) => {
    const k = f.project || '(no project)'
    if (!acc[k]) acc[k] = []
    acc[k].push(f)
    return acc
  }, {})

  const upload = async () => {
    if (!file || !project) return
    setUploading(true)
    const fd = new FormData()
    fd.append('project', project)
    fd.append('environment', environment)
    fd.append('file', file)
    await api.post('/envfiles', fd)
    setModal(false)
    setFile(null)
    setProject('')
    load()
    setUploading(false)
  }

  const download = async (id, filename) => {
    const { data } = await api.get(`/envfiles/${id}/download`, { responseType: 'blob' })
    const url = URL.createObjectURL(data)
    const a = document.createElement('a')
    a.href = url; a.download = filename; a.click()
    URL.revokeObjectURL(url)
  }

  const del = async (id) => {
    if (!confirm('Delete this file?')) return
    await api.delete(`/envfiles/${id}`)
    load()
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-2xl font-bold text-gray-100">.env Files</h1>
        <button onClick={() => setModal(true)} className="flex items-center gap-2 bg-vault-600 hover:bg-vault-700 text-white text-sm font-medium px-3 py-2 rounded-lg transition-colors">
          <Plus size={15} /> Upload
        </button>
      </div>

      {Object.keys(grouped).length === 0 && <p className="text-gray-500 text-sm text-center py-10">No .env files yet.</p>}

      {Object.entries(grouped).map(([project, items]) => (
        <div key={project} className="mb-6">
          <h2 className="text-sm font-semibold text-gray-300 mb-2 uppercase tracking-wide">{project}</h2>
          <div className="space-y-2">
            {items.map(f => (
              <div key={f.id} className="bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 flex items-center justify-between">
                <div>
                  <span className="text-sm font-medium text-gray-100">{f.filename}</span>
                  {f.environment && (
                    <span className={`ml-2 text-xs px-2 py-0.5 rounded-full font-medium ${
                      f.environment === 'prod' ? 'bg-red-900/50 text-red-300' :
                      f.environment === 'staging' ? 'bg-yellow-900/50 text-yellow-300' :
                      'bg-green-900/50 text-green-300'
                    }`}>{f.environment}</span>
                  )}
                  <p className="text-xs text-gray-500 mt-0.5">{new Date(f.created_at).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => download(f.id, f.filename)} className="p-1.5 text-gray-400 hover:text-green-400 transition-colors" title="Download">
                    <Download size={15} />
                  </button>
                  <button onClick={() => del(f.id)} className="p-1.5 text-gray-400 hover:text-red-400 transition-colors" title="Delete">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {modal && (
        <Modal title="Upload .env File" onClose={() => setModal(false)}>
          <div className="space-y-3">
            <ProjectSelect
              value={project}
              onChange={setProject}
              projects={projects}
              className="w-full"
            />
            <select
              value={environment}
              onChange={e => setEnvironment(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500"
            >
              {ENVS.map(env => <option key={env} value={env}>{env}</option>)}
            </select>
            <div
              onClick={() => inputRef.current?.click()}
              className="border-2 border-dashed border-gray-700 rounded-lg p-6 text-center cursor-pointer hover:border-vault-500 transition-colors"
            >
              <Upload className="mx-auto text-gray-500 mb-2" size={24} />
              <p className="text-sm text-gray-400">{file ? file.name : 'Click to select .env file'}</p>
              <input ref={inputRef} type="file" className="hidden" onChange={e => setFile(e.target.files[0])} />
            </div>
            <div className="flex gap-2 pt-1">
              <button onClick={upload} disabled={uploading || !file || !project} className="flex-1 bg-vault-600 hover:bg-vault-700 text-white text-sm font-medium py-2 rounded-lg transition-colors disabled:opacity-50">
                {uploading ? 'Uploading...' : 'Upload'}
              </button>
              <button onClick={() => setModal(false)} className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium py-2 rounded-lg transition-colors">
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
