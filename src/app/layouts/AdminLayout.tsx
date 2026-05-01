import { NavLink, Outlet } from 'react-router-dom'
import { NotificationBell } from '@/features/notifications/components/NotificationBell'
import { useInstallPrompt } from '@/shared/hooks/useInstallPrompt'
import { supabase } from '@/lib/supabase'
import upNextLogo from '@/assets/up_next.webp'

const navItems = [
  { to: '/admin/roster', label: 'Roster' },
  { to: '/admin/members', label: 'Members' },
  { to: '/admin/tally', label: 'Tally' },
  { to: '/admin/songs', label: 'Songs' },
  { to: '/admin/settings', label: 'Settings' },
]

export function AdminLayout() {
  const { isInstallable, prompt } = useInstallPrompt()

  const signOut = () => {
    void supabase.auth.signOut()
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <img src={upNextLogo} alt="BW Next Up logo" className="h-8 w-auto" />
            <span className="font-bold text-slate-900">BW Next Up</span>
          </div>
          <div className="order-3 w-full overflow-x-auto md:order-none md:w-auto md:overflow-visible">
            <div className="flex min-w-max gap-4 pr-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `text-sm font-medium ${isActive ? 'text-blue-600' : 'text-slate-600 hover:text-slate-900'}`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>
          <div className="ml-auto flex items-center gap-3 md:ml-auto">
            {isInstallable && (
              <button
                onClick={() => void prompt()}
                className="text-sm text-slate-500 hover:text-slate-700"
              >
                Install App
              </button>
            )}
            <NotificationBell />
            <button onClick={signOut} className="text-sm text-slate-500 hover:text-slate-700">
              Sign out
            </button>
          </div>
        </div>
      </nav>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
