import { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import Modal from '../components/Modal'
import CopyButton from '../components/CopyButton'
import ProjectSelect from '../components/ProjectSelect'
import { useProjects } from '../hooks/useProjects'
import api from '../api'

const EMPTY = { project: '', title: '', body: '' }

export default function Notes() {
  const { projects } = useProjects()
  const [notes, setNotes] = useState([])
  const [modal, setModal] = useState(null) // null | 'form' | 'view'
  const [form, setForm] = useState(EMPTY)
  const [editId, setEditId] = useState(null)
  const [viewNote, setViewNote] = useState(null)

  const load = () => api.get('/notes').then(r => setNotes(r.data))
  useEffect(() => { load() }, [])

  const openAdd = () => { setForm(EMPTY); setEditId(null); setModal('form') }

  const openView = async (n) => {
    const { data } = await api.get(`/notes/${n.id}`)
    setViewNote(data)
    setModal('view')
  }

  const openEdit = async (n) => {
    const { data } = await api.get(`/notes/${n.id}`)
    setForm({ project: data.project, title: data.title, body: data.body })
    setEditId(data.id)
    setModal('form')
  }

  const save = async () => {
    if (!form.title) return
    if (editId) {
      await api.put(`/notes/${editId}`, form)
    } else {
      await api.post('/notes', form)
    }
    setModal(null)
    load()
  }

  const del = async (id) => {
    if (!confirm('Delete this note?')) return
    await api.delete(`/notes/${id}`)
    load()
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-2xl font-bold text-gray-100">Secret Notes</h1>
        <button onClick={openAdd} className="flex items-center gap-2 bg-vault-600 hover:bg-vault-700 text-white text-sm font-medium px-3 py-2 rounded-lg transition-colors">
          <Plus size={15} /> Add
        </button>
      </div>

      {notes.length === 0 && <p className="text-gray-500 text-sm text-center py-10">No notes yet.</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {notes.map(n => (
          <div key={n.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 cursor-pointer hover:border-gray-600 transition-colors" onClick={() => openView(n)}>
            <div className="flex items-start justify-between">
              <div className="min-w-0">
                <p className="font-medium text-gray-100 text-sm truncate">{n.title}</p>
                {n.project && <span className="text-xs text-gray-500">{n.project}</span>}
              </div>
              <div className="flex items-center gap-0.5 shrink-0 ml-2" onClick={e => e.stopPropagation()}>
                <button onClick={() => openEdit(n)} className="p-1.5 text-gray-400 hover:text-gray-100"><Pencil size={13} /></button>
                <button onClick={() => del(n.id)} className="p-1.5 text-gray-400 hover:text-red-400"><Trash2 size={13} /></button>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-2">{new Date(n.updated_at).toLocaleDateString()}</p>
          </div>
        ))}
      </div>

      {modal === 'view' && viewNote && (
        <Modal title={viewNote.title} onClose={() => setModal(null)}>
          <div className="flex justify-end mb-2">
            <CopyButton getValue={() => viewNote.body} />
          </div>
          <div className="prose prose-invert prose-sm max-w-none max-h-96 overflow-y-auto bg-gray-800 rounded-lg p-4 text-gray-200">
            <ReactMarkdown>{viewNote.body}</ReactMarkdown>
          </div>
          {viewNote.project && <p className="text-xs text-gray-500 mt-3">Project: {viewNote.project}</p>}
        </Modal>
      )}

      {modal === 'form' && (
        <Modal title={editId ? 'Edit Note' : 'New Note'} onClose={() => setModal(null)}>
          <div className="space-y-3">
            <ProjectSelect
              value={form.project}
              onChange={val => setForm(f => ({ ...f, project: val }))}
              projects={projects}
              className="w-full"
            />
            <input
              placeholder="Title"
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              autoComplete="off"
              spellCheck="false"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500"
            />
            <textarea
              placeholder="Content (Markdown supported)"
              value={form.body}
              onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
              autoComplete="off"
              spellCheck="false"
              rows={8}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500 resize-none font-mono"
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
