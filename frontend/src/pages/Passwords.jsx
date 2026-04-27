import { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, Eye, EyeOff } from 'lucide-react'
import Modal from '../components/Modal'
import CopyButton from '../components/CopyButton'
import ProjectSelect from '../components/ProjectSelect'
import { useProjects } from '../hooks/useProjects'
import api from '../api'

const EMPTY_FORM = { project: '', title: '', username: '', password: '', url: '', notes: '' }

export default function Passwords() {
  const [entries, setEntries] = useState([])
  const [filter, setFilter] = useState('')
  const [modal, setModal] = useState(null) // null | 'add' | 'edit'
  const [form, setForm] = useState(EMPTY_FORM)
  const [editId, setEditId] = useState(null)
  const [revealed, setRevealed] = useState({}) // id -> { password, notes }
  const [showPw, setShowPw] = useState({}) // id -> bool

  const { projects } = useProjects()
  const load = () => api.get('/passwords').then(r => setEntries(r.data))
  useEffect(() => { load() }, [])

  const filtered = entries.filter(e =>
    !filter || e.project.toLowerCase().includes(filter.toLowerCase()) || e.title.toLowerCase().includes(filter.toLowerCase())
  )

  const reveal = async (id) => {
    if (revealed[id]) {
      setRevealed(r => { const n = { ...r }; delete n[id]; return n })
      setShowPw(s => { const n = { ...s }; delete n[id]; return n })
      return
    }
    const { data } = await api.get(`/passwords/${id}/reveal`)
    setRevealed(r => ({ ...r, [id]: data }))
    setShowPw(s => ({ ...s, [id]: false }))
  }

  const openAdd = () => { setForm(EMPTY_FORM); setEditId(null); setModal('form') }
  const openEdit = (e) => {
    setForm({ project: e.project, title: e.title, username: e.username, password: '', url: e.url, notes: '' })
    setEditId(e.id)
    setModal('form')
  }

  const save = async () => {
    if (!form.title) return
    if (editId) {
      const payload = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== ''))
      await api.put(`/passwords/${editId}`, payload)
    } else {
      await api.post('/passwords', form)
    }
    setModal(null)
    load()
  }

  const del = async (id) => {
    if (!confirm('Delete this entry?')) return
    await api.delete(`/passwords/${id}`)
    load()
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-2xl font-bold text-gray-100">Passwords</h1>
        <button onClick={openAdd} className="flex items-center gap-2 bg-vault-600 hover:bg-vault-700 text-white text-sm font-medium px-3 py-2 rounded-lg transition-colors">
          <Plus size={15} /> Add
        </button>
      </div>
      <input
        placeholder="Filter by project or title..."
        value={filter}
        onChange={e => setFilter(e.target.value)}
        autoComplete="off"
        className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 mb-4 focus:outline-none focus:border-vault-500"
      />
      <div className="space-y-2">
        {filtered.map(e => (
          <div key={e.id} className="bg-gray-900 border border-gray-800 rounded-xl px-4 py-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-gray-100 text-sm truncate">{e.title}</span>
                  {e.project && <span className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded-full shrink-0">{e.project}</span>}
                </div>
                {e.username && <p className="text-xs text-gray-400 mt-0.5">{e.username}</p>}
                {e.url && <a href={e.url} target="_blank" rel="noopener noreferrer" className="text-xs text-vault-500 hover:underline">{e.url}</a>}
                {revealed[e.id] && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="font-mono text-sm text-green-300 select-all">
                      {showPw[e.id] ? revealed[e.id].password : '•'.repeat(Math.min(revealed[e.id].password.length, 16))}
                    </span>
                    <button onClick={() => setShowPw(s => ({ ...s, [e.id]: !s[e.id] }))} className="text-gray-400 hover:text-gray-100">
                      {showPw[e.id] ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                    <CopyButton getValue={() => revealed[e.id].password} />
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => reveal(e.id)} title={revealed[e.id] ? 'Hide' : 'Reveal'} className="p-1.5 text-gray-400 hover:text-gray-100 transition-colors">
                  {revealed[e.id] ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
                <button onClick={() => openEdit(e)} className="p-1.5 text-gray-400 hover:text-gray-100 transition-colors"><Pencil size={15} /></button>
                <button onClick={() => del(e.id)} className="p-1.5 text-gray-400 hover:text-red-400 transition-colors"><Trash2 size={15} /></button>
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && <p className="text-gray-500 text-sm text-center py-10">No entries yet.</p>}
      </div>

      {modal === 'form' && (
        <Modal title={editId ? 'Edit Password' : 'Add Password'} onClose={() => setModal(null)}>
          <div className="space-y-3">
            <ProjectSelect
              value={form.project}
              onChange={val => setForm(f => ({ ...f, project: val }))}
              projects={projects}
              className="w-full"
            />
            {['title', 'username', 'url'].map(field => (
              <input
                key={field}
                placeholder={field.charAt(0).toUpperCase() + field.slice(1)}
                value={form[field]}
                onChange={e => setForm(f => ({ ...f, [field]: e.target.value }))}
                autoComplete="off"
                autoCorrect="off"
                spellCheck="false"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500"
              />
            ))}
            <input
              type="password"
              placeholder={editId ? 'New password (leave blank to keep current)' : 'Password'}
              value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              autoComplete="new-password"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck="false"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500"
            />
            <textarea
              placeholder="Notes (optional)"
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              autoComplete="off"
              spellCheck="false"
              rows={3}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500 resize-none"
            />
            <div className="flex gap-2 pt-1">
              <button onClick={save} className="flex-1 bg-vault-600 hover:bg-vault-700 text-white text-sm font-medium py-2 rounded-lg transition-colors">
                {editId ? 'Update' : 'Save'}
              </button>
              <button onClick={() => setModal(null)} className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium py-2 rounded-lg transition-colors">
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
