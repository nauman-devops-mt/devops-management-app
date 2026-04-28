import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Plus, Trash2, Download, ExternalLink,
  Check, X, Pencil, Link, FileText, Shield, StickyNote,
  Eye, EyeOff, Upload, KeyRound,
} from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import Modal from '../components/Modal'
import SidePanel from '../components/SidePanel'
import CopyButton from '../components/CopyButton'
import api from '../api'

const ENV_COLORS = {
  prod:    'bg-red-900/50 text-red-300',
  staging: 'bg-yellow-900/50 text-yellow-300',
  dev:     'bg-green-900/50 text-green-300',
  local:   'bg-blue-900/50 text-blue-300',
}
const REPO_LABELS = ['frontend', 'backend', 'mobile', 'infra', 'docs', 'monorepo', 'other']
const ENVS = ['dev', 'staging', 'prod', 'local', 'other']
const APP_TYPES = ['frontend', 'backend', 'app', 'api', 'worker', 'mobile', 'other']

const APP_TYPE_COLORS = {
  frontend: 'bg-purple-900/50 text-purple-300',
  backend:  'bg-indigo-900/50 text-indigo-300',
  app:      'bg-cyan-900/50 text-cyan-300',
  api:      'bg-orange-900/50 text-orange-300',
  worker:   'bg-pink-900/50 text-pink-300',
  mobile:   'bg-teal-900/50 text-teal-300',
  other:    'bg-gray-700 text-gray-300',
}

function SectionHeader({ icon: Icon, label, count, onAdd, addLabel }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wide flex items-center gap-2">
        <Icon size={14} /> {label}
        {count !== undefined && <span className="text-gray-500 normal-case font-normal">({count})</span>}
      </h2>
      {onAdd && (
        <button onClick={onAdd} className="flex items-center gap-1 text-xs text-vault-500 hover:text-vault-400 transition-colors">
          <Plus size={12} /> {addLabel}
        </button>
      )}
    </div>
  )
}

const EMPTY_PW = { title: '', username: '', password: '', url: '', notes: '' }

export default function ProjectDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [project, setProject] = useState(null)
  const [loading, setLoading] = useState(true)

  /* repo editing */
  const [editingRepos, setEditingRepos] = useState(false)
  const [draftRepos, setDraftRepos] = useState([])

  /* env upload + view + filter */
  const [envModal, setEnvModal] = useState(false)
  const [envEnv, setEnvEnv] = useState('dev')
  const [envAppType, setEnvAppType] = useState('frontend')
  const [envFile, setEnvFile] = useState(null)
  const [envUploading, setEnvUploading] = useState(false)
  const [envView, setEnvView] = useState(null)
  const [envFilterEnv, setEnvFilterEnv] = useState('')
  const [envFilterType, setEnvFilterType] = useState('')
  const envInputRef = useRef()

  /* pem upload + filter */
  const [pemModal, setPemModal] = useState(false)
  const [pemEnv, setPemEnv] = useState('')
  const [pemAppType, setPemAppType] = useState('backend')
  const [pemFile, setPemFile] = useState(null)
  const [pemUploading, setPemUploading] = useState(false)
  const [pemFilterEnv, setPemFilterEnv] = useState('')
  const [pemFilterType, setPemFilterType] = useState('')
  const pemInputRef = useRef()

  /* notes */
  const [noteModal, setNoteModal] = useState(null)
  const [noteForm, setNoteForm] = useState({ title: '', body: '' })
  const [editNoteId, setEditNoteId] = useState(null)
  const [viewNote, setViewNote] = useState(null)

  /* passwords */
  const [pwModal, setPwModal] = useState(false)
  const [pwForm, setPwForm] = useState(EMPTY_PW)
  const [editPwId, setEditPwId] = useState(null)
  const [revealed, setRevealed] = useState({})   // id -> { password, notes }
  const [showPw, setShowPw] = useState({})        // id -> bool

  const load = () => {
    setLoading(true)
    api.get(`/projects/${id}`)
      .then(r => { setProject(r.data); setLoading(false) })
      .catch(() => navigate('/projects'))
  }

  useEffect(() => { load() }, [id])

  /* ── repo helpers ── */
  const startEditRepos = () => {
    setDraftRepos(project.repo_urls.length ? [...project.repo_urls] : [{ label: 'frontend', url: '' }])
    setEditingRepos(true)
  }
  const saveRepos = async () => {
    await api.put(`/projects/${id}`, { repo_urls: draftRepos.filter(r => r.url.trim()) })
    setEditingRepos(false); load()
  }
  const addRepo = () => setDraftRepos(d => [...d, { label: 'other', url: '' }])
  const removeRepo = i => setDraftRepos(d => d.filter((_, idx) => idx !== i))
  const updateRepo = (i, field, val) => setDraftRepos(d => d.map((r, idx) => idx === i ? { ...r, [field]: val } : r))

  /* ── file helpers ── */
  const downloadFile = async (type, fileId, filename) => {
    const { data } = await api.get(`/${type}/${fileId}/download`, { responseType: 'blob' })
    const url = URL.createObjectURL(data)
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click()
    URL.revokeObjectURL(url)
  }
  const deleteFile = async (type, fileId) => {
    if (!confirm('Delete this file?')) return
    await api.delete(`/${type}/${fileId}`); load()
  }

  /* ── env view ── */
  const viewEnvFile = async (f) => {
    const { data } = await api.get(`/envfiles/${f.id}/download`, { responseType: 'blob' })
    const text = await data.text()
    setEnvView({ filename: f.filename, environment: f.environment, app_type: f.app_type, content: text })
  }

  /* ── env upload ── */
  const openEnvModal = () => { setEnvFile(null); setEnvEnv('dev'); setEnvAppType('frontend'); setEnvModal(true) }
  const uploadEnv = async () => {
    if (!envFile) return
    setEnvUploading(true)
    const fd = new FormData()
    fd.append('project', project.name)
    fd.append('environment', envEnv)
    fd.append('app_type', envAppType)
    fd.append('file', envFile)
    await api.post('/envfiles', fd)
    setEnvModal(false); setEnvFile(null); setEnvUploading(false); load()
  }

  /* ── pem upload + view ── */
  const openPemModal = () => { setPemFile(null); setPemEnv(''); setPemAppType('backend'); setPemModal(true) }
  const uploadPem = async () => {
    if (!pemFile) return
    setPemUploading(true)
    const fd = new FormData()
    fd.append('project', project.name)
    fd.append('environment', pemEnv)
    fd.append('app_type', pemAppType)
    fd.append('file', pemFile)
    await api.post('/pemfiles', fd)
    setPemModal(false); setPemFile(null); setPemUploading(false); load()
  }
  const viewPemFile = async (f) => {
    const { data } = await api.get(`/pemfiles/${f.id}/download`, { responseType: 'blob' })
    const text = await data.text()
    setEnvView({ filename: f.filename, environment: f.environment, app_type: f.app_type, content: text })
  }

  /* ── note helpers ── */
  const openViewNote = async (n) => {
    const { data } = await api.get(`/notes/${n.id}`)
    setViewNote(data); setNoteModal('view')
  }
  const openAddNote = () => { setNoteForm({ title: '', body: '' }); setEditNoteId(null); setNoteModal('form') }
  const openEditNote = async (n) => {
    const { data } = await api.get(`/notes/${n.id}`)
    setNoteForm({ title: data.title, body: data.body }); setEditNoteId(data.id); setNoteModal('form')
  }
  const saveNote = async () => {
    if (!noteForm.title) return
    if (editNoteId) await api.put(`/notes/${editNoteId}`, { ...noteForm, project: project.name })
    else await api.post('/notes', { ...noteForm, project: project.name })
    setNoteModal(null); load()
  }
  const deleteNote = async (noteId) => {
    if (!confirm('Delete this note?')) return
    await api.delete(`/notes/${noteId}`); load()
  }

  /* ── password helpers ── */
  const openAddPw = () => { setPwForm(EMPTY_PW); setEditPwId(null); setPwModal(true) }
  const openEditPw = (pw) => {
    setPwForm({ title: pw.title, username: pw.username, password: '', url: pw.url, notes: '' })
    setEditPwId(pw.id); setPwModal(true)
  }
  const savePw = async () => {
    if (!pwForm.title) return
    if (editPwId) {
      const payload = Object.fromEntries(Object.entries(pwForm).filter(([, v]) => v !== ''))
      await api.put(`/passwords/${editPwId}`, payload)
    } else {
      await api.post('/passwords', { ...pwForm, project: project.name })
    }
    setPwModal(false); load()
  }
  const deletePw = async (pwId) => {
    if (!confirm('Delete this password?')) return
    await api.delete(`/passwords/${pwId}`); load()
  }
  const reveal = async (pwId) => {
    if (revealed[pwId]) {
      setRevealed(r => { const n = { ...r }; delete n[pwId]; return n })
      setShowPw(s => { const n = { ...s }; delete n[pwId]; return n })
      return
    }
    const { data } = await api.get(`/passwords/${pwId}/reveal`)
    setRevealed(r => ({ ...r, [pwId]: data }))
    setShowPw(s => ({ ...s, [pwId]: false }))
  }

  if (loading) return <div className="text-gray-500 text-sm py-10 text-center">Loading...</div>
  if (!project) return null

  return (
    <div className="max-w-3xl">
      {/* Header */}
      <button onClick={() => navigate('/projects')} className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-100 mb-5 transition-colors">
        <ArrowLeft size={15} /> Back to Projects
      </button>
      <div className="mb-7">
        <h1 className="text-2xl font-bold text-gray-100">{project.name}</h1>
        {project.description && <p className="text-gray-400 text-sm mt-1">{project.description}</p>}
        <p className="text-xs text-gray-600 mt-1">
          Created {new Date(project.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* ── Repositories ── */}
      <section className="mb-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wide flex items-center gap-2">
            <Link size={14} /> Repositories
          </h2>
          {!editingRepos && (
            <button onClick={startEditRepos} className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-100 transition-colors">
              <Pencil size={12} /> {project.repo_urls.length ? 'Edit' : 'Add repos'}
            </button>
          )}
        </div>
        {editingRepos ? (
          <div className="bg-gray-900 border border-gray-700 rounded-xl p-4 space-y-2">
            {draftRepos.map((r, i) => (
              <div key={i} className="flex items-center gap-2">
                <select value={r.label} onChange={e => updateRepo(i, 'label', e.target.value)}
                  className="bg-gray-800 border border-gray-700 rounded-lg px-2 py-1.5 text-xs text-gray-100 focus:outline-none focus:border-vault-500 w-28 shrink-0">
                  {REPO_LABELS.map(l => <option key={l} value={l}>{l}</option>)}
                </select>
                <input placeholder="https://github.com/org/repo" value={r.url}
                  onChange={e => updateRepo(i, 'url', e.target.value)}
                  autoComplete="off" spellCheck="false"
                  className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-gray-100 focus:outline-none focus:border-vault-500 font-mono" />
                <button onClick={() => removeRepo(i)} className="text-gray-500 hover:text-red-400 p-1 transition-colors"><X size={14} /></button>
              </div>
            ))}
            <button onClick={addRepo} className="flex items-center gap-1.5 text-xs text-vault-500 hover:text-vault-400 mt-1 transition-colors">
              <Plus size={12} /> Add repo
            </button>
            <div className="flex gap-2 pt-2 border-t border-gray-800 mt-2">
              <button onClick={saveRepos} className="flex items-center gap-1.5 text-xs bg-vault-600 hover:bg-vault-700 text-white px-3 py-1.5 rounded-lg transition-colors">
                <Check size={12} /> Save
              </button>
              <button onClick={() => setEditingRepos(false)} className="flex items-center gap-1.5 text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-1.5 rounded-lg transition-colors">
                <X size={12} /> Cancel
              </button>
            </div>
          </div>
        ) : project.repo_urls.length === 0 ? (
          <p className="text-gray-600 text-sm">No repositories linked yet.</p>
        ) : (
          <div className="space-y-1.5">
            {project.repo_urls.map((r, i) => (
              <div key={i} className="flex items-center gap-3 bg-gray-900 border border-gray-800 rounded-lg px-3 py-2">
                <span className="text-xs font-medium text-gray-400 w-20 shrink-0 capitalize">{r.label}</span>
                <a href={r.url} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-sm text-vault-500 hover:text-vault-400 hover:underline font-mono truncate">
                  {r.url}<ExternalLink size={11} className="shrink-0" />
                </a>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── Passwords ── */}
      <section className="mb-8">
        <SectionHeader icon={KeyRound} label="Passwords" count={project.passwords.length} onAdd={openAddPw} addLabel="Add" />
        {project.passwords.length === 0
          ? <p className="text-gray-600 text-sm">No passwords yet.</p>
          : (
            <div className="space-y-2">
              {project.passwords.map(pw => (
                <div key={pw.id} className="bg-gray-900 border border-gray-800 rounded-xl px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-100 text-sm">{pw.title}</p>
                      {pw.username && <p className="text-xs text-gray-400 mt-0.5">{pw.username}</p>}
                      {pw.url && (
                        <a href={pw.url} target="_blank" rel="noopener noreferrer"
                          className="text-xs text-vault-500 hover:underline">{pw.url}</a>
                      )}
                      {revealed[pw.id] && (
                        <div className="mt-2 flex items-center gap-2">
                          <span className="font-mono text-sm text-green-300 select-all">
                            {showPw[pw.id]
                              ? revealed[pw.id].password
                              : '•'.repeat(Math.min(revealed[pw.id].password.length, 16))}
                          </span>
                          <button onClick={() => setShowPw(s => ({ ...s, [pw.id]: !s[pw.id] }))}
                            className="text-gray-400 hover:text-gray-100 transition-colors">
                            {showPw[pw.id] ? <EyeOff size={13} /> : <Eye size={13} />}
                          </button>
                          <CopyButton getValue={() => revealed[pw.id].password} />
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => reveal(pw.id)} title={revealed[pw.id] ? 'Hide' : 'Reveal'}
                        className="p-1.5 text-gray-400 hover:text-gray-100 transition-colors">
                        {revealed[pw.id] ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                      <button onClick={() => openEditPw(pw)} className="p-1.5 text-gray-400 hover:text-gray-100 transition-colors"><Pencil size={15} /></button>
                      <button onClick={() => deletePw(pw.id)} className="p-1.5 text-gray-400 hover:text-red-400 transition-colors"><Trash2 size={15} /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
      </section>

      {/* ── .env Files ── */}
      <section className="mb-8">
        <SectionHeader icon={FileText} label=".env Files" count={project.env_files.length} onAdd={openEnvModal} addLabel="Upload" />
        {project.env_files.length > 0 && (
          <div className="flex gap-2 mb-3 flex-wrap">
            <select value={envFilterType} onChange={e => setEnvFilterType(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-xs text-gray-300 focus:outline-none focus:border-vault-500">
              <option value="">All app types</option>
              {APP_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={envFilterEnv} onChange={e => setEnvFilterEnv(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-xs text-gray-300 focus:outline-none focus:border-vault-500">
              <option value="">All environments</option>
              {[...new Set(project.env_files.map(f => f.environment).filter(Boolean))].map(e => (
                <option key={e} value={e}>{e}</option>
              ))}
            </select>
            {(envFilterType || envFilterEnv) && (
              <button onClick={() => { setEnvFilterType(''); setEnvFilterEnv('') }}
                className="text-xs text-gray-500 hover:text-gray-300 transition-colors px-1">
                <X size={12} /> Clear
              </button>
            )}
          </div>
        )}
        {project.env_files.length === 0
          ? <p className="text-gray-600 text-sm">No .env files yet.</p>
          : (() => {
              const filtered = project.env_files.filter(f =>
                (!envFilterType || f.app_type === envFilterType) &&
                (!envFilterEnv || f.environment === envFilterEnv)
              )
              return filtered.length === 0
                ? <p className="text-gray-600 text-sm">No files match the selected filters.</p>
                : (
                  <div className="space-y-2">
                    {filtered.map(f => (
                      <div key={f.id} className="bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-gray-100">{f.filename}</span>
                            {f.app_type && (
                              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${APP_TYPE_COLORS[f.app_type] || APP_TYPE_COLORS.other}`}>
                                {f.app_type}
                              </span>
                            )}
                            {f.environment && (
                              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ENV_COLORS[f.environment] || 'bg-gray-700 text-gray-300'}`}>
                                {f.environment}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">{new Date(f.created_at).toLocaleDateString()}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={() => viewEnvFile(f)} className="p-1.5 text-gray-400 hover:text-blue-400 transition-colors" title="View"><Eye size={15} /></button>
                          <button onClick={() => downloadFile('envfiles', f.id, f.filename)} className="p-1.5 text-gray-400 hover:text-green-400 transition-colors" title="Download"><Download size={15} /></button>
                          <button onClick={() => deleteFile('envfiles', f.id)} className="p-1.5 text-gray-400 hover:text-red-400 transition-colors" title="Delete"><Trash2 size={15} /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
            })()
        }
      </section>

      {/* ── PEM / Certs ── */}
      <section className="mb-8">
        <SectionHeader icon={Shield} label="PEM / Certs" count={project.pem_files.length} onAdd={openPemModal} addLabel="Upload" />
        {project.pem_files.length > 0 && (
          <div className="flex gap-2 mb-3 flex-wrap">
            <select value={pemFilterType} onChange={e => setPemFilterType(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-xs text-gray-300 focus:outline-none focus:border-vault-500">
              <option value="">All app types</option>
              {APP_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={pemFilterEnv} onChange={e => setPemFilterEnv(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-xs text-gray-300 focus:outline-none focus:border-vault-500">
              <option value="">All environments</option>
              {[...new Set(project.pem_files.map(f => f.environment).filter(Boolean))].map(e => (
                <option key={e} value={e}>{e}</option>
              ))}
            </select>
            {(pemFilterType || pemFilterEnv) && (
              <button onClick={() => { setPemFilterType(''); setPemFilterEnv('') }}
                className="text-xs text-gray-500 hover:text-gray-300 transition-colors px-1">
                <X size={12} /> Clear
              </button>
            )}
          </div>
        )}
        {project.pem_files.length === 0
          ? <p className="text-gray-600 text-sm">No PEM files yet.</p>
          : (() => {
              const filtered = project.pem_files.filter(f =>
                (!pemFilterType || f.app_type === pemFilterType) &&
                (!pemFilterEnv || f.environment === pemFilterEnv)
              )
              return filtered.length === 0
                ? <p className="text-gray-600 text-sm">No files match the selected filters.</p>
                : (
                  <div className="space-y-2">
                    {filtered.map(f => (
                      <div key={f.id} className="bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-gray-100">{f.filename}</span>
                            {f.app_type && (
                              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${APP_TYPE_COLORS[f.app_type] || APP_TYPE_COLORS.other}`}>
                                {f.app_type}
                              </span>
                            )}
                            {f.environment && (
                              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ENV_COLORS[f.environment] || 'bg-gray-700 text-gray-300'}`}>
                                {f.environment}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">{new Date(f.created_at).toLocaleDateString()}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={() => viewPemFile(f)} className="p-1.5 text-gray-400 hover:text-blue-400 transition-colors" title="View"><Eye size={15} /></button>
                          <button onClick={() => downloadFile('pemfiles', f.id, f.filename)} className="p-1.5 text-gray-400 hover:text-green-400 transition-colors" title="Download"><Download size={15} /></button>
                          <button onClick={() => deleteFile('pemfiles', f.id)} className="p-1.5 text-gray-400 hover:text-red-400 transition-colors" title="Delete"><Trash2 size={15} /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
            })()
        }
      </section>

      {/* ── Secret Notes ── */}
      <section>
        <SectionHeader icon={StickyNote} label="Secret Notes" count={project.notes.length} onAdd={openAddNote} addLabel="Add note" />
        {project.notes.length === 0
          ? <p className="text-gray-600 text-sm">No notes yet.</p>
          : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {project.notes.map(n => (
                <div key={n.id} onClick={() => openViewNote(n)}
                  className="bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 cursor-pointer hover:border-gray-600 transition-colors">
                  <div className="flex items-start justify-between">
                    <p className="font-medium text-gray-100 text-sm truncate">{n.title}</p>
                    <div className="flex items-center gap-0.5 shrink-0 ml-2" onClick={e => e.stopPropagation()}>
                      <button onClick={() => openViewNote(n)} className="p-1 text-gray-400 hover:text-gray-100"><Eye size={13} /></button>
                      <button onClick={() => openEditNote(n)} className="p-1 text-gray-400 hover:text-gray-100"><Pencil size={13} /></button>
                      <button onClick={() => deleteNote(n.id)} className="p-1 text-gray-400 hover:text-red-400"><Trash2 size={13} /></button>
                    </div>
                  </div>
                  <p className="text-xs text-gray-600 mt-1">{new Date(n.updated_at).toLocaleDateString()}</p>
                </div>
              ))}
            </div>
          )}
      </section>

      {/* ── Add/edit password modal ── */}
      {pwModal && (
        <Modal title={editPwId ? 'Edit Password' : 'Add Password'} onClose={() => setPwModal(false)}>
          <div className="space-y-3">
            {['title', 'username', 'url'].map(field => (
              <input key={field} placeholder={field.charAt(0).toUpperCase() + field.slice(1)}
                value={pwForm[field]} onChange={e => setPwForm(f => ({ ...f, [field]: e.target.value }))}
                autoComplete="off" autoCorrect="off" spellCheck="false"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500" />
            ))}
            <input type="password"
              placeholder={editPwId ? 'New password (leave blank to keep current)' : 'Password'}
              value={pwForm.password} onChange={e => setPwForm(f => ({ ...f, password: e.target.value }))}
              autoComplete="new-password" autoCorrect="off" autoCapitalize="off" spellCheck="false"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500" />
            <textarea placeholder="Notes (optional)" value={pwForm.notes}
              onChange={e => setPwForm(f => ({ ...f, notes: e.target.value }))}
              autoComplete="off" spellCheck="false" rows={3}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500 resize-none" />
            <div className="flex gap-2">
              <button onClick={savePw} className="flex-1 bg-vault-600 hover:bg-vault-700 text-white text-sm font-medium py-2 rounded-lg transition-colors">
                {editPwId ? 'Update' : 'Save'}
              </button>
              <button onClick={() => setPwModal(false)} className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium py-2 rounded-lg transition-colors">Cancel</button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── View file side panel (env + pem) ── */}
      {envView && (
        <SidePanel
          title={envView.filename}
          subtitle={[envView.app_type, envView.environment].filter(Boolean).join(' · ') || undefined}
          onClose={() => setEnvView(null)}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex gap-2 flex-wrap">
              {envView.app_type && (
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${APP_TYPE_COLORS[envView.app_type] || APP_TYPE_COLORS.other}`}>
                  {envView.app_type}
                </span>
              )}
              {envView.environment && (
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ENV_COLORS[envView.environment] || 'bg-gray-700 text-gray-300'}`}>
                  {envView.environment}
                </span>
              )}
            </div>
            <CopyButton getValue={() => envView.content} />
          </div>
          <pre className="bg-gray-800 rounded-lg p-4 text-xs text-green-300 font-mono whitespace-pre-wrap break-all leading-relaxed">
            {envView.content}
          </pre>
        </SidePanel>
      )}

      {/* ── Upload .env modal ── */}
      {envModal && (
        <Modal title="Upload .env File" onClose={() => setEnvModal(false)}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-gray-400 mb-1 block">App type</label>
                <input list="app-type-list" value={envAppType} onChange={e => setEnvAppType(e.target.value)}
                  placeholder="frontend" autoComplete="off"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500" />
                <datalist id="app-type-list">{APP_TYPES.map(t => <option key={t} value={t} />)}</datalist>
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Environment</label>
                <input list="env-list" value={envEnv} onChange={e => setEnvEnv(e.target.value)}
                  placeholder="dev" autoComplete="off"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500" />
                <datalist id="env-list">{ENVS.map(e => <option key={e} value={e} />)}</datalist>
              </div>
            </div>
            <div onClick={() => envInputRef.current?.click()}
              className="border-2 border-dashed border-gray-700 rounded-lg p-6 text-center cursor-pointer hover:border-vault-500 transition-colors">
              <Upload className="mx-auto text-gray-500 mb-2" size={24} />
              <p className="text-sm text-gray-400">{envFile ? envFile.name : 'Click to select .env file'}</p>
              <input ref={envInputRef} type="file" className="hidden" onChange={e => setEnvFile(e.target.files[0])} />
            </div>
            <div className="flex gap-2">
              <button onClick={uploadEnv} disabled={envUploading || !envFile}
                className="flex-1 bg-vault-600 hover:bg-vault-700 text-white text-sm font-medium py-2 rounded-lg transition-colors disabled:opacity-50">
                {envUploading ? 'Uploading...' : 'Upload'}
              </button>
              <button onClick={() => setEnvModal(false)} className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium py-2 rounded-lg transition-colors">Cancel</button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── Upload PEM modal ── */}
      {pemModal && (
        <Modal title="Upload PEM / Certificate" onClose={() => setPemModal(false)}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-gray-400 mb-1 block">App type</label>
                <input list="pem-app-type-list" value={pemAppType} onChange={e => setPemAppType(e.target.value)}
                  placeholder="backend" autoComplete="off"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500" />
                <datalist id="pem-app-type-list">{APP_TYPES.map(t => <option key={t} value={t} />)}</datalist>
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Environment</label>
                <input list="pem-env-list" value={pemEnv} onChange={e => setPemEnv(e.target.value)}
                  placeholder="prod" autoComplete="off"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500" />
                <datalist id="pem-env-list">{ENVS.map(e => <option key={e} value={e} />)}</datalist>
              </div>
            </div>
            <div onClick={() => pemInputRef.current?.click()}
              className="border-2 border-dashed border-gray-700 rounded-lg p-6 text-center cursor-pointer hover:border-vault-500 transition-colors">
              <Upload className="mx-auto text-gray-500 mb-2" size={24} />
              <p className="text-sm text-gray-400">{pemFile ? pemFile.name : 'Click to select PEM / cert file'}</p>
              <input ref={pemInputRef} type="file" className="hidden" accept=".pem,.key,.crt,.cer,.p12,.pfx" onChange={e => setPemFile(e.target.files[0])} />
            </div>
            <div className="flex gap-2">
              <button onClick={uploadPem} disabled={pemUploading || !pemFile}
                className="flex-1 bg-vault-600 hover:bg-vault-700 text-white text-sm font-medium py-2 rounded-lg transition-colors disabled:opacity-50">
                {pemUploading ? 'Uploading...' : 'Upload'}
              </button>
              <button onClick={() => setPemModal(false)} className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium py-2 rounded-lg transition-colors">Cancel</button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── View note modal ── */}
      {noteModal === 'view' && viewNote && (
        <Modal title={viewNote.title} onClose={() => setNoteModal(null)}>
          <div className="flex justify-end mb-2">
            <CopyButton getValue={() => viewNote.body} />
          </div>
          <div className="prose prose-invert prose-sm max-w-none max-h-96 overflow-y-auto bg-gray-800 rounded-lg p-4 text-gray-200">
            <ReactMarkdown>{viewNote.body}</ReactMarkdown>
          </div>
        </Modal>
      )}

      {/* ── Add/edit note modal ── */}
      {noteModal === 'form' && (
        <Modal title={editNoteId ? 'Edit Note' : 'New Note'} onClose={() => setNoteModal(null)}>
          <div className="space-y-3">
            <input placeholder="Title" value={noteForm.title}
              onChange={e => setNoteForm(f => ({ ...f, title: e.target.value }))}
              autoComplete="off" spellCheck="false"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500" />
            <textarea placeholder="Content (Markdown supported)" value={noteForm.body}
              onChange={e => setNoteForm(f => ({ ...f, body: e.target.value }))}
              autoComplete="off" spellCheck="false" rows={8}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500 resize-none font-mono" />
            <div className="flex gap-2">
              <button onClick={saveNote} className="flex-1 bg-vault-600 hover:bg-vault-700 text-white text-sm font-medium py-2 rounded-lg transition-colors">
                {editNoteId ? 'Update' : 'Save'}
              </button>
              <button onClick={() => setNoteModal(null)} className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium py-2 rounded-lg transition-colors">Cancel</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
