import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { KeyRound, FileText, Shield, StickyNote } from 'lucide-react'
import api from '../api'

export default function Dashboard() {
  const [counts, setCounts] = useState({ passwords: 0, envfiles: 0, pemfiles: 0, notes: 0 })

  useEffect(() => {
    Promise.all([
      api.get('/passwords'),
      api.get('/envfiles'),
      api.get('/pemfiles'),
      api.get('/notes'),
    ]).then(([p, e, pem, n]) => {
      setCounts({ passwords: p.data.length, envfiles: e.data.length, pemfiles: pem.data.length, notes: n.data.length })
    }).catch(() => {})
  }, [])

  const cards = [
    { to: '/passwords', label: 'Passwords', count: counts.passwords, icon: KeyRound, color: 'text-blue-400' },
    { to: '/envfiles', label: '.env Files', count: counts.envfiles, icon: FileText, color: 'text-green-400' },
    { to: '/pemfiles', label: 'PEM / Certs', count: counts.pemfiles, icon: Shield, color: 'text-yellow-400' },
    { to: '/notes', label: 'Secret Notes', count: counts.notes, icon: StickyNote, color: 'text-purple-400' },
  ]

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-100 mb-6">Dashboard</h1>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(({ to, label, count, icon: Icon, color }) => (
          <Link
            key={to}
            to={to}
            className="bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-gray-600 transition-colors"
          >
            <Icon className={`${color} mb-3`} size={24} />
            <p className="text-3xl font-bold text-gray-100">{count}</p>
            <p className="text-sm text-gray-400 mt-1">{label}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
