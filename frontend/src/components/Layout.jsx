import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { KeyRound, FileText, Shield, StickyNote, Database, LayoutDashboard, LogOut, FolderOpen } from 'lucide-react'
import api from '../api'

const nav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/projects', label: 'Projects', icon: FolderOpen },
  { to: '/passwords', label: 'Passwords', icon: KeyRound },
  { to: '/envfiles', label: '.env Files', icon: FileText },
  { to: '/pemfiles', label: 'PEM / Certs', icon: Shield },
  { to: '/notes', label: 'Secret Notes', icon: StickyNote },
  { to: '/backup', label: 'Backup & Restore', icon: Database },
]

export default function Layout() {
  const navigate = useNavigate()

  const logout = async () => {
    await api.post('/auth/logout')
    navigate('/login')
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-56 bg-gray-900 border-r border-gray-800 flex flex-col shrink-0">
        <div className="px-5 py-5 border-b border-gray-800">
          <span className="text-vault-500 font-bold text-lg tracking-tight">DevVault</span>
        </div>
        <nav className="flex-1 py-4 space-y-1 px-2">
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-vault-600 text-white'
                    : 'text-gray-400 hover:bg-gray-800 hover:text-gray-100'
                }`
              }
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="px-2 pb-4">
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-400 hover:bg-gray-800 hover:text-red-400 transition-colors"
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto bg-gray-950 p-6">
        <Outlet />
      </main>
    </div>
  )
}
