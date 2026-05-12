import React from 'react'
import toast from 'react-hot-toast'
import { CheckCircle2, Mail, Phone, User2 } from 'lucide-react'
import { useAuthContext } from '@context/AuthContext'
import { getClientProfile, saveClientProfile } from '@services/supabase/auth.service'

export default function ClientProfilePage() {
  const { user } = useAuthContext()
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState('')
  const [form, setForm] = React.useState({
    name: '',
    email: '',
    phone: '',
  })

  React.useEffect(() => {
    if (!user?.id) {
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setError('')

    getClientProfile(user.id)
      .then((profile) => {
        if (cancelled) return
        setForm({
          name: profile?.name || user?.user_metadata?.name || '',
          email: profile?.email || user?.email || '',
          phone: profile?.phone || user?.user_metadata?.phone || '',
        })
      })
      .catch(() => {
        if (cancelled) return
        setForm({
          name: user?.user_metadata?.name || '',
          email: user?.email || '',
          phone: user?.user_metadata?.phone || '',
        })
        setError('Could not load the saved client profile. Showing account data instead.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [user])

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!user?.id) return
    if (!form.name.trim()) {
      setError('Full name is required.')
      return
    }

    setSaving(true)
    setError('')

    try {
      await saveClientProfile({
        userId: user.id,
        name: form.name,
        phone: form.phone,
        email: form.email || user.email,
      })
      toast.success('Profile updated.')
    } catch (err) {
      const message = err?.message || 'Failed to save profile.'
      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  const initials = (form.name || user?.user_metadata?.name || user?.email || 'C')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-40 animate-pulse rounded-full bg-white/10" />
        <div className="grid gap-6 lg:grid-cols-[0.36fr_0.64fr]">
          <div className="h-72 animate-pulse rounded-[28px] border border-white/10 bg-white/5" />
          <div className="h-72 animate-pulse rounded-[28px] border border-white/10 bg-white/5" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <header className="border-b border-white/10 pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#C1121F]">
          Client Profile
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-white">Account details</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-white/58">
          This profile uses the same name, email, and phone data collected when the client account was created, so the portal stays aligned.
        </p>
      </header>

      {error ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-950/20 px-5 py-4 text-sm text-red-100/85">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[0.35fr_0.65fr]">
        <aside className="ink-panel ink-panel-accent rounded-[28px] p-6">
          <div className="flex flex-col items-start gap-5">
            <div className="flex h-20 w-20 items-center justify-center rounded-[24px] border border-[#C1121F]/40 bg-[#C1121F]/10 text-2xl font-semibold text-white shadow-[0_0_28px_rgba(193,18,31,0.18)]">
              {initials || 'C'}
            </div>

            <div>
              <h2 className="text-2xl font-semibold text-white">{form.name || 'Client name'}</h2>
              <p className="mt-2 text-sm text-white/55">Registered client account</p>
            </div>

            <div className="w-full space-y-3">
              <div className="rounded-[20px] border border-white/8 bg-white/[0.02] px-4 py-3">
                <div className="flex items-center gap-3 text-white/80">
                  <Mail className="h-4 w-4 text-[#C1121F]" />
                  <span className="text-sm">{form.email || user?.email || 'No email'}</span>
                </div>
              </div>
              <div className="rounded-[20px] border border-white/8 bg-white/[0.02] px-4 py-3">
                <div className="flex items-center gap-3 text-white/80">
                  <Phone className="h-4 w-4 text-[#C1121F]" />
                  <span className="text-sm">{form.phone || 'No phone number saved'}</span>
                </div>
              </div>
              <div className="rounded-[20px] border border-white/8 bg-white/[0.02] px-4 py-3">
                <div className="flex items-center gap-3 text-white/80">
                  <CheckCircle2 className="h-4 w-4 text-[#C1121F]" />
                  <span className="text-sm">Synced with the client account record</span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <section className="ink-panel rounded-[28px] p-6 sm:p-7">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#C1121F]">
              Personal Information
            </p>
            <h2 className="mt-2 text-xl font-semibold text-white">Update your profile details</h2>
            <p className="mt-2 text-sm text-white/58">
              Name and phone can be updated here. Email is shown from the account created in the system and stays visible for consistency.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="name" className="mb-2 block text-sm font-medium text-white/78">
                  Full name
                </label>
                <div className="relative">
                  <User2 className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C1121F]" />
                  <input
                    id="name"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    className="w-full rounded-[18px] border border-white/10 bg-[#111111] py-3 pl-11 pr-4 text-white outline-none transition focus:border-[#C1121F]/45 focus:bg-[#141414]"
                    placeholder="Full name"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-medium text-white/78">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C1121F]" />
                  <input
                    id="email"
                    name="email"
                    value={form.email}
                    readOnly
                    className="w-full cursor-not-allowed rounded-[18px] border border-white/10 bg-[#0F0F0F] py-3 pl-11 pr-4 text-white/62 outline-none"
                  />
                </div>
                <p className="mt-2 text-xs text-white/38">
                  Account email comes from signup and is shown here as the system record.
                </p>
              </div>

              <div>
                <label htmlFor="phone" className="mb-2 block text-sm font-medium text-white/78">
                  Phone number
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C1121F]" />
                  <input
                    id="phone"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    className="w-full rounded-[18px] border border-white/10 bg-[#111111] py-3 pl-11 pr-4 text-white outline-none transition focus:border-[#C1121F]/45 focus:bg-[#141414]"
                    placeholder="09123456789"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-white/8 pt-5">
              <p className="text-sm text-white/45">
                Saving updates the visible profile and the stored client account details.
              </p>
              <button
                type="submit"
                disabled={saving}
                className="ink-button-animated rounded-full border border-[#C1121F]/55 bg-[#161616] px-5 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(193,18,31,0.14)] transition hover:bg-[#C1121F] disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  )
}
