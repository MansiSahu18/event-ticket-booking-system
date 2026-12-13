import { useState } from 'react'
import { useAuth } from '../context/AuthContext.js'
import { useRouter } from '../context/RouterContext.js'
import { useToast } from '../context/ToastContext.js'
import type { PublicUser } from '../types/index.js'
import { MenuIcon, ShieldIcon, TicketIcon } from './Icons.js'

interface NavbarViewProps {
  currentPath: string
  user: PublicUser | null
  onNavigate: (path: string) => void
  onLogout: () => void
}

export function NavbarView({ currentPath, user, onNavigate, onLogout }: NavbarViewProps) {
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleNav = (path: string) => {
    setMobileOpen(false)
    onNavigate(path)
  }

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#f7f7f3]/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => handleNav('/')}
          className="inline-flex items-center gap-2.5 text-left text-2xl font-bold tracking-tight text-stone-900"
          aria-label="Encore home"
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-[#536b4c] font-serif text-xl italic font-normal text-white">
            e
          </span>
          <span>
            encore<span className="text-[#c9774e]">.</span>
          </span>
        </button>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
          <button
            type="button"
            onClick={() => handleNav('/')}
            className={`text-sm transition ${
              currentPath === '/' ? 'font-semibold text-stone-900' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Discover Events
          </button>
          {user && (
            <button
              type="button"
              onClick={() => handleNav('/bookings')}
              className={`inline-flex items-center gap-1.5 text-sm transition ${
                currentPath === '/bookings'
                  ? 'font-semibold text-stone-900'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <TicketIcon className="h-4 w-4" />
              My Bookings
            </button>
          )}
          {user?.role === 'ADMIN' && (
            <button
              type="button"
              onClick={() => handleNav('/admin')}
              className={`inline-flex items-center gap-1.5 text-sm transition ${
                currentPath === '/admin'
                  ? 'font-semibold text-[#536b4c]'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <ShieldIcon className="h-4 w-4" />
              Admin Dashboard
            </button>
          )}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <div className="text-right">
                <p className="text-sm font-medium text-stone-900">{user.name}</p>
                <p className="text-[11px] uppercase tracking-wider text-stone-500">{user.role}</p>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-100"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleNav('/login')}
                className="px-3 py-2 text-sm font-semibold text-stone-700 hover:text-stone-950"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => handleNav('/register')}
                className="rounded-lg bg-[#293128] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#536b4c]"
              >
                Create account
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-lg border border-stone-300 p-2 text-stone-700 md:hidden"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          <MenuIcon />
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-stone-200 bg-[#f7f7f3] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => handleNav('/')}
              className="text-left text-sm font-medium text-stone-800"
            >
              Discover Events
            </button>
            {user && (
              <button
                type="button"
                onClick={() => handleNav('/bookings')}
                className="text-left text-sm font-medium text-stone-800"
              >
                My Bookings
              </button>
            )}
            {user?.role === 'ADMIN' && (
              <button
                type="button"
                onClick={() => handleNav('/admin')}
                className="text-left text-sm font-semibold text-[#536b4c]"
              >
                Admin Dashboard
              </button>
            )}
            <div className="mt-2 flex items-center gap-3 border-t border-stone-200 pt-3">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false)
                    onLogout()
                  }}
                  className="w-full rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-800"
                >
                  Log out ({user.name})
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleNav('/login')}
                    className="flex-1 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-800"
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/register')}
                    className="flex-1 rounded-lg bg-[#293128] px-4 py-2 text-sm font-semibold text-white"
                  >
                    Create account
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  )
}

export function Navbar() {
  const { path, navigate } = useRouter()
  const { user, logout } = useAuth()
  const { showToast } = useToast()

  const handleLogout = () => {
    logout()
    showToast('You have signed out.', 'info')
    navigate('/')
  }

  return <NavbarView currentPath={path} user={user} onNavigate={navigate} onLogout={handleLogout} />
}
