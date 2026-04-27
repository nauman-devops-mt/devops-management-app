import { useState } from 'react'
import { Plus, Pencil, Trash2, Check, X, FolderOpen } from 'lucide-react'
import { useProjects } from '../hooks/useProjects'
import api from '../api'

export default function Projects() {
  const { projects, reload } = useProjects()
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [adding, setAdding] = useState(false)
  const [editId, setEditId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [error, setError] = useState('')

  const create = async () => {
    if (!newName.trim()) return
    setError('')
    try {
      await api.post('/projects', { name: newName.trim(), description: newDesc.trim() })
      setNewName('')
      setNewDesc('')
      setAdding(false)
      reload()
    } catch (e) {
      setError(e.response?.data?.detail || 'Failed to create project')
    }
  }

  const startEdit = (p) => {
    setEditId(p.id)
    setEditName(p.name)
    setEditDesc(p.description)
    setError('')
  }

  const saveEdit = async (id) => {
    setError('')
    try {
      await api.put(`/projects/${id}`, { name: editName.trim(), description: editDesc.trim() })
      setEditId(null)
      reload()
    } catch (e) {
      setError(e.response?.data?.detail || 'Failed to update project')
    }
  }

  const del = async (id, name) => {
    if (!confirm(`Delete project "${name}"? Existing entries tagged with this project will not be deleted, but will show the project name as plain text.`)) return
    await api.delete(`/projects/${id}`)
    reload()
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-2xl font-bold text-gray-100">Projects</h1>
        <button
          onClick={() => { setAdding(true); setError('') }}
          className="flex items-center gap-2 bg-vault-600 hover:bg-vault-700 text-white text-sm font-medium px-3 py-2 rounded-lg transition-colors"
        >
          <Plus size={15} /> New Project
        </button>
      </div>

      {error && <p className="text-red-400 text-sm mb-3">{error}</p>}

      {adding && (
        <div className="bg-gray-900 border border-vault-500 rounded-xl px-4 py-3 mb-3 space-y-2">
          <input
            autoFocus
            placeholder="Project name"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') create(); if (e.key === 'Escape') setAdding(false) }}
            autoComplete="off"
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500"
          />
          <input
            placeholder="Description (optional)"
            value={newDesc}
            onChange={e => setNewDesc(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') create(); if (e.key === 'Escape') setAdding(false) }}
            autoComplete="off"
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500"
          />
          <div className="flex gap-2">
            <button onClick={create} className="flex items-center gap-1.5 bg-vault-600 hover:bg-vault-700 text-white text-sm px-3 py-1.5 rounded-lg transition-colors">
              <Check size={13} /> Create
            </button>
            <button onClick={() => setAdding(false)} className="flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm px-3 py-1.5 rounded-lg transition-colors">
              <X size={13} /> Cancel
            </button>
          </div>
        </div>
      )}

      {projects.length === 0 && !adding && (
        <div className="text-center py-16 text-gray-500">
          <FolderOpen className="mx-auto mb-3 opacity-30" size={40} />
          <p className="text-sm">No projects yet. Create one to get started.</p>
        </div>
      )}

      <div className="space-y-2">
        {projects.map(p => (
          <div key={p.id} className="bg-gray-900 border border-gray-800 rounded-xl px-4 py-3">
            {editId === p.id ? (
              <div className="space-y-2">
                <input
                  autoFocus
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') saveEdit(p.id); if (e.key === 'Escape') setEditId(null) }}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-gray-100 focus:outline-none focus:border-vault-500"
                />
                <input
                  value={editDesc}
                  onChange={e => setEditDesc(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') saveEdit(p.id); if (e.key === 'Escape') setEditId(null) }}
                  placeholder="Description"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-gray-100 focus:outline-none focus:border-vault-500"
                />
                <div className="flex gap-2">
                  <button onClick={() => saveEdit(p.id)} className="flex items-center gap-1 text-xs bg-vault-600 hover:bg-vault-700 text-white px-2.5 py-1 rounded-lg transition-colors">
                    <Check size={11} /> Save
                  </button>
                  <button onClick={() => setEditId(null)} className="flex items-center gap-1 text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-2.5 py-1 rounded-lg transition-colors">
                    <X size={11} /> Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-100 text-sm">{p.name}</p>
                  {p.description && <p className="text-xs text-gray-400 mt-0.5">{p.description}</p>}
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => startEdit(p)} className="p-1.5 text-gray-400 hover:text-gray-100 transition-colors"><Pencil size={14} /></button>
                  <button onClick={() => del(p.id, p.name)} className="p-1.5 text-gray-400 hover:text-red-400 transition-colors"><Trash2 size={14} /></button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
