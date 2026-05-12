import React from 'react'
import { Link, NavLink } from 'react-router-dom'
import { ROUTES } from '@utils/constants'

const navLinkClass = ({ isActive }) =>
  `rounded-full border px-4 py-2 text-sm transition ${
    isActive
      ? 'bg-[#00E5FF]/12 text-[#F5F5F5] ring-1 ring-[#00E5FF]/35 shadow-[0_0_22px_rgba(0,229,255,0.12)]'
      : 'border-transparent text-white/62 hover:border-[#8FC9E6]/12 hover:bg-white/[0.03] hover:text-white'
  }`

export default function PublicLayout({ children }) {
  return (
    <div className="min-h-screen text-[#F5F5F5]">
      <header className="ink-header-surface sticky top-0 z-50 border-b border-[#8FC9E6]/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-4 sm:px-6 lg:px-8">
          <Link to={ROUTES.HOME} className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#00E5FF]/40 bg-[#101923] shadow-[0_0_28px_rgba(0,229,255,0.14)]">
              <span className="text-lg font-semibold tracking-[0.2em] text-[#F5F5F5]">I</span>
            </div>
            <div>
              <p className="text-lg font-semibold tracking-[0.18em] text-white">INKZOMIA</p>
              <p className="text-[11px] uppercase tracking-[0.3em] text-[#67E8F9]">Neon Atelier</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-2 md:flex">
            <NavLink to={ROUTES.HOME} end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to={ROUTES.ARTISTS} className={navLinkClass}>
              Artists
            </NavLink>
            <NavLink to={ROUTES.LOGIN} className={navLinkClass}>
              Login
            </NavLink>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to={ROUTES.LOGIN}
              className="ink-button-animated hidden rounded-full border border-[#8FC9E6]/12 bg-[#0C1520] px-4 py-2 text-sm text-[#D4E8F4]/78 transition hover:border-[#00E5FF]/28 hover:text-white sm:inline-flex"
            >
              Sign in
            </Link>
            <Link
              to={ROUTES.SIGNUP}
              className="ink-button-animated rounded-full border border-[#00E5FF]/45 bg-[#00D7F2] px-5 py-2.5 text-sm font-semibold text-[#061018] shadow-[0_0_28px_rgba(0,229,255,0.26)] transition hover:bg-[#18F0FF]"
            >
              Book Session
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#8FC9E6]/10 bg-[#070B12]/92">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.2fr_0.8fr_0.8fr] lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.34em] text-[#67E8F9]">
              Futuristic Booking System
            </p>
            <h2 className="mt-4 text-2xl font-semibold text-white">
              Premium tattoo studio workflow in a sleek neon-dark interface.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-white/60">
              Manage bookings, preview tattoo placement, and keep artist-client coordination in one
              focused workspace built for actual studio operations.
            </p>
          </div>

          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-white">Explore</p>
            <div className="mt-4 space-y-3 text-sm text-white/60">
              <Link to={ROUTES.HOME} className="block transition hover:text-white">
                Studio Home
              </Link>
              <Link to={ROUTES.ARTISTS} className="block transition hover:text-white">
                Artist Gallery
              </Link>
              <Link to={ROUTES.SIGNUP} className="block transition hover:text-white">
                Start Booking
              </Link>
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-white">Contact</p>
            <div className="mt-4 space-y-3 text-sm text-white/60">
              <p>info@inkzomia.com</p>
              <p>+63 123 456 7890</p>
              <p>Manila, Philippines</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
