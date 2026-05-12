import React from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '@hooks/auth/useAuth'
import { ROUTES } from '@utils/constants'

const linkClass = ({ isActive }) =>
  `rounded-full px-4 py-2 text-sm font-medium transition ${
    isActive
      ? 'bg-[#00E5FF]/12 text-white ring-1 ring-[#00E5FF]/34 shadow-[0_0_18px_rgba(0,229,255,0.14)]'
      : 'text-white/60 hover:text-white'
  }`

export default function ClientLayout({ children }) {
  const { logout } = useAuth()

  return (
    <div className="min-h-screen bg-[#070B12] text-[#F5F5F5]">
      <header className="ink-header-surface sticky top-0 z-40 border-b border-[#8FC9E6]/10">
        <div className="flex w-full flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <NavLink to={ROUTES.DASHBOARD} className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#00E5FF]/38 bg-[#101923] shadow-[0_0_24px_rgba(0,229,255,0.14)]">
              <span className="text-base font-semibold tracking-[0.2em] text-white">I</span>
            </div>
            <div>
              <p className="text-base font-semibold tracking-[0.18em] text-white">INKZOMIA</p>
              <p className="text-[11px] uppercase tracking-[0.28em] text-[#67E8F9]">Client Portal</p>
            </div>
          </NavLink>

          <nav className="flex flex-wrap items-center justify-end gap-2 text-sm">
            <NavLink to={ROUTES.DASHBOARD} className={linkClass}>
              Dashboard
            </NavLink>
            <NavLink to={ROUTES.BROWSE} className={linkClass}>
              Artists
            </NavLink>
            <NavLink to={ROUTES.PREVIEW} className={linkClass}>
              Preview
            </NavLink>
            <NavLink to={ROUTES.QUOTES} className={linkClass}>
              Quotes
            </NavLink>
            <NavLink to={ROUTES.HISTORY} className={linkClass}>
              History
            </NavLink>
            <NavLink to={ROUTES.PROFILE} className={linkClass}>
              Profile
            </NavLink>
            <button
              type="button"
              onClick={() => logout()}
              className="ml-2 rounded-full border border-[#8FC9E6]/12 bg-[#0C1520] px-4 py-2 text-sm text-[#D4E8F4]/62 transition hover:border-[#00E5FF]/28 hover:text-white"
            >
              Log out
            </button>
          </nav>
        </div>
      </header>

      <div className="w-full px-4 py-6 sm:px-6 lg:px-8">
        <div className="ink-grid rounded-[30px] border border-[#8FC9E6]/10 bg-[#0b121e]/95 p-5 sm:p-6 lg:p-8">{children}</div>
      </div>
    </div>
  )
}
