import { NavLink, Outlet } from 'react-router-dom'
import { NotificationBell } from '@/features/notifications/components/NotificationBell'
import { useInstallPrompt } from '@/shared/hooks/useInstallPrompt'
import { supabase } from '@/lib/supabase'
import upNextLogo from '@/assets/up_next.webp'

const navItems = [
  { to: '/admin/roster', label: 'Roster' },
  { to: '/member/schedule', label: 'My Schedule' },
  { to: '/admin/members', label: 'Members' },
  { to: '/admin/blockouts', label: 'Blockouts' },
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
    <div className="min-h-screen bg-warm-green-cream">
      <nav className="border-b border-warm-green-950 bg-warm-green-950">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <img src={upNextLogo} alt="BW Next Up logo" className="h-8 w-auto" />
            <span className="font-spartan text-lg font-bold uppercase tracking-tight text-white">
              BW Next Up
            </span>
          </div>
          <div className="order-3 w-full overflow-x-auto md:order-none md:w-auto md:overflow-visible">
            <div className="flex min-w-max gap-4 pr-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `text-sm font-medium ${isActive ? 'text-warm-green-lime' : 'text-warm-green-cream/80 hover:text-white'}`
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
                className="text-sm text-warm-green-cream/70 hover:text-white"
              >
                Install App
              </button>
            )}
            <NotificationBell />
            <button onClick={signOut} className="text-sm text-warm-green-cream/70 hover:text-white">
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
