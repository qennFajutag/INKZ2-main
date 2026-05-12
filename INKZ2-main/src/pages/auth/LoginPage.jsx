import React, { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@hooks/auth/useAuth'
import { useAuthContext } from '@context/AuthContext'
import { Eye, EyeOff, LogIn, ArrowLeft } from 'lucide-react'
import toast from 'react-hot-toast'
import { ROUTES, ROLES } from '@utils/constants'
import supabase from '@services/supabase'
import { signInWithGoogle } from '@services/supabase/auth.service'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()
  const { isAuthenticated, role, loading: authLoading } = useAuthContext()
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [oauthLoading, setOauthLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  })
  const [errors, setErrors] = useState({})

  const navigateBySessionRole = React.useCallback((session) => {
    const sessionRole = session?.user?.user_metadata?.role
    if (sessionRole === ROLES.MANAGER) {
      navigate(ROUTES.ADMIN, { replace: true })
      return
    }
    navigate(ROUTES.DASHBOARD, { replace: true })
  }, [navigate])

  useEffect(() => {
    const search = new URLSearchParams(location.search)
    const code = search.get('code')
    const hash = window.location.hash || ''
    const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash)
    const hasHashToken = hash.includes('access_token=')
    const callbackError =
      search.get('error_description') ||
      hashParams.get('error_description') ||
      search.get('error') ||
      hashParams.get('error')

    let cancelled = false

    if (callbackError) {
      const decoded = decodeURIComponent(callbackError).replace(/\+/g, ' ')
      toast.error(decoded || 'Google sign-in callback failed.')
      navigate(ROUTES.LOGIN, { replace: true })
      return () => {
        cancelled = true
      }
    }

    if (!code && !hasHashToken) return () => {
      cancelled = true
    }

    setOauthLoading(true)

    const waitForSession = async () => {
      // Supabase client auto-exchanges callback tokens (detectSessionInUrl: true).
      // We only poll for the resulting session to avoid double exchange failures.
      for (let i = 0; i < 12; i += 1) {
        const { data, error } = await supabase.auth.getSession()
        if (error) throw error
        if (data?.session) return data.session
        await new Promise((resolve) => setTimeout(resolve, 250))
      }
      return null
    }

    waitForSession()
      .then((stableSession) => {
        if (cancelled) return
        if (!stableSession) {
          toast.error('Google sign-in did not complete. Please try again.')
          navigate(ROUTES.LOGIN, { replace: true })
          return
        }
        navigateBySessionRole(stableSession)
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err?.message || 'Google sign-in callback failed.')
          navigate(ROUTES.LOGIN, { replace: true })
        }
      })
      .finally(() => {
        if (!cancelled) setOauthLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [location.search, location.hash, navigateBySessionRole, navigate])

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true)
    try {
      await signInWithGoogle({ redirectTo: `${window.location.origin}${ROUTES.LOGIN}` })
    } catch (error) {
      toast.error(error?.message || 'Google sign-in failed. Please try again.')
      setGoogleLoading(false)
    }
  }

  useEffect(() => {
    if (authLoading || !isAuthenticated) return
    if (role === ROLES.MANAGER) {
      navigate(ROUTES.ADMIN, { replace: true })
      return
    }
    navigate(ROUTES.DASHBOARD, { replace: true })
  }, [authLoading, isAuthenticated, role, navigate])

  if (oauthLoading) {
    return (
      <div className="ink-grid min-h-screen bg-[radial-gradient(circle_at_top,rgba(0,229,255,0.12),transparent_30%),linear-gradient(180deg,#0b1018_0%,#070b12_100%)] flex items-center justify-center p-4">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 rounded-full border-2 border-[#00E5FF] border-t-transparent animate-spin" />
          <p className="mt-4 text-sm uppercase tracking-[0.18em] text-white/58">
            Finalizing Google sign-in...
          </p>
        </div>
      </div>
    )
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }))
    }
  }

  const validateForm = () => {
    const newErrors = {}

    if (!formData.email) {
      newErrors.email = 'Email is required'
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Email is invalid'
    }

    if (!formData.password) {
      newErrors.password = 'Password is required'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!validateForm()) {
      return
    }

    setLoading(true)

    try {
      await login({
        email: formData.email,
        password: formData.password,
      })
      // Navigation is handled by the login function
    } catch (error) {
      console.error('Login error:', error)
      // Error toast is handled by the login function
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="ink-grid relative flex min-h-screen items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top,rgba(0,229,255,0.12),transparent_30%),linear-gradient(180deg,#0b1018_0%,#070b12_100%)] p-4">

      <div className="relative w-full max-w-md">
        {/* Back to Home */}
        <button
          onClick={() => navigate('/')}
          className="mb-6 inline-flex items-center text-white/55 transition hover:text-[#67E8F9]"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          BACK TO HOME
        </button>

        {/* Login Card */}
        <div className="ink-panel ink-panel-accent rounded-[28px] p-8">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[20px] border border-[#00E5FF]/45 bg-[#101923] shadow-[0_0_28px_rgba(0,229,255,0.16)]">
              <span className="text-2xl font-bold text-[#67E8F9]">I</span>
            </div>
            <h1 className="mb-2 text-3xl font-bold text-[#F5F5F5]">WELCOME BACK</h1>
            <p className="text-white/58">Sign in to your Inkzomia account</p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Email Field */}
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-bold uppercase tracking-wide text-white/78">
                Email Address
              </label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className={`ink-input w-full rounded-[18px] px-4 py-3 ${
                  errors.email ? 'border-red-500' : 'border-white/10'
                }`}
                placeholder="you@example.com"
              />
              {errors.email && (
                <p className="mt-1 text-sm text-red-500">{errors.email}</p>
              )}
            </div>

            {/* Password Field */}
            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-bold uppercase tracking-wide text-white/78">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                className={`ink-input w-full rounded-[18px] px-4 py-3 pr-12 ${
                  errors.password ? 'border-red-500' : 'border-white/10'
                }`}
                placeholder="Enter your password"
              />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/35 transition hover:text-[#67E8F9]"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-sm text-red-500">{errors.password}</p>
              )}
            </div>

            {/* Forgot Password Link */}
            <div className="text-right">
              <Link
                to="/forgot-password"
                className="text-sm font-medium text-[#67E8F9] transition hover:text-[#F5F5F5]"
              >
                Forgot password?
              </Link>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="ink-button-animated flex w-full items-center justify-center rounded-[18px] border border-[#00E5FF]/45 bg-[#00D7F2] py-3 font-bold uppercase tracking-wide text-[#061018] shadow-[0_0_24px_rgba(0,229,255,0.18)] transition hover:bg-[#18F0FF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#F5F5F5] border-t-transparent"></div>
              ) : (
                <>
                  <LogIn className="w-5 h-5 mr-2" />
                  Sign In
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading || googleLoading || oauthLoading}
              className="ink-button-animated flex w-full items-center justify-center rounded-[18px] border border-[#8FC9E6]/12 bg-[#0C1520] py-3 font-bold uppercase tracking-wide text-[#F5F5F5] transition hover:border-[#00E5FF]/36 hover:bg-[#101923] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {googleLoading ? (
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#F5F5F5] border-t-transparent"></div>
              ) : (
                'Continue with Google'
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-neutral-800"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-[#0F1723] px-4 uppercase tracking-wide text-white/34">
                Don't have an account?
              </span>
            </div>
          </div>

          {/* Sign Up Link */}
          <div className="text-center">
            <Link
              to="/signup"
              className="font-bold uppercase tracking-wide text-[#67E8F9] transition hover:text-[#F5F5F5]"
            >
              Create a free account
            </Link>
          </div>
        </div>

        {/* Footer Note */}
        <p className="mt-6 text-center text-sm text-white/38">
          By signing in, you agree to our Terms of Service and Privacy Policy
        </p>
      </div>
    </div>
  )
}
