import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@hooks/auth/useAuth'
import { Eye, EyeOff, UserPlus, ArrowLeft } from 'lucide-react'
import toast from 'react-hot-toast'
import { signInWithGoogle } from '@services/supabase/auth.service'
import { ROUTES } from '@utils/constants'

export default function SignupPage() {
  const navigate = useNavigate()
  const { register } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState({})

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

    if (!formData.name.trim()) {
      newErrors.name = 'Full name is required'
    } else if (formData.name.trim().length < 2) {
      newErrors.name = 'Full name must be at least 2 characters'
    }

    if (!formData.email) {
      newErrors.email = 'Email is required'
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Email is invalid'
    }

    if (!formData.phone) {
      newErrors.phone = 'Phone number is required'
    } else if (!/^(\+63|0)?9\d{9}$/.test(formData.phone.replace(/\s/g, ''))) {
      newErrors.phone = 'Please enter a valid Philippine phone number'
    }

    if (!formData.password) {
      newErrors.password = 'Password is required'
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters'
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(formData.password)) {
      newErrors.password = 'Password must contain uppercase, lowercase, and number'
    }

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password'
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match'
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
      await register({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
        role: 'client',
      })
      // Navigation and success message handled by register function
    } catch (error) {
      console.error('Signup error:', error)
      // Error toast handled by register function
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true)
    try {
      // TODO: Decide how to set role for OAuth users (default to 'client' or prompt after redirect).
      // Return to a public route first; LoginPage auto-redirects authenticated users.
      // This avoids protected-route bounce before OAuth session exchange completes.
      await signInWithGoogle({ redirectTo: `${window.location.origin}${ROUTES.LOGIN}` })
    } catch (error) {
      toast.error(error?.message || 'Google sign-in failed. Please try again.')
      setGoogleLoading(false)
    }
  }

  return (
    <div className="ink-grid relative flex min-h-screen items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top,rgba(0,229,255,0.12),transparent_30%),linear-gradient(180deg,#0b1018_0%,#070b12_100%)] p-4">

      <div className="relative w-full max-w-md max-h-[90vh] overflow-y-auto">
        {/* Back to Home */}
        <button
          onClick={() => navigate('/')}
          className="mb-6 inline-flex items-center text-white/55 transition hover:text-[#67E8F9]"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          BACK TO HOME
        </button>

        {/* Signup Card */}
        <div className="ink-panel ink-panel-accent rounded-[28px] p-8">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[20px] border border-[#00E5FF]/45 bg-[#101923] shadow-[0_0_28px_rgba(0,229,255,0.16)]">
              <span className="text-2xl font-bold text-[#67E8F9]">I</span>
            </div>
            <h1 className="mb-2 text-3xl font-bold text-[#F5F5F5]">CREATE ACCOUNT</h1>
            <p className="text-white/58">Join Inkzomia Connect today</p>
          </div>

          {/* Google OAuth */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading || googleLoading}
            className="ink-button-animated flex w-full items-center justify-center rounded-[18px] border border-[#8FC9E6]/12 bg-[#0C1520] py-3 font-bold uppercase tracking-wide text-[#F5F5F5] transition hover:border-[#00E5FF]/36 hover:bg-[#101923] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {googleLoading ? (
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#F5F5F5] border-t-transparent"></div>
            ) : (
              'Continue with Google'
            )}
          </button>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-neutral-800"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-[#0F1723] px-4 uppercase tracking-wide text-white/34">
                Or create with email
              </span>
            </div>
          </div>

          {/* Signup Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Full Name Field */}
            <div>
              <label htmlFor="name" className="mb-2 block text-sm font-bold uppercase tracking-wide text-white/78">
                Full Name
              </label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className={`ink-input w-full rounded-[18px] px-4 py-3 ${
                  errors.name ? 'border-red-500' : 'border-white/10'
                }`}
                placeholder="John Doe"
              />
              {errors.name && (
                <p className="mt-1 text-sm text-red-500">{errors.name}</p>
              )}
            </div>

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

            {/* Phone Field */}
            <div>
              <label htmlFor="phone" className="mb-2 block text-sm font-bold uppercase tracking-wide text-white/78">
                Phone Number
              </label>
              <input
                type="tel"
                id="phone"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                className={`ink-input w-full rounded-[18px] px-4 py-3 ${
                  errors.phone ? 'border-red-500' : 'border-white/10'
                }`}
                placeholder="09123456789"
              />
              {errors.phone && (
                <p className="mt-1 text-sm text-red-500">{errors.phone}</p>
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
                  placeholder="Create a strong password"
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

            {/* Confirm Password Field */}
            <div>
              <label htmlFor="confirmPassword" className="mb-2 block text-sm font-bold uppercase tracking-wide text-white/78">
                Confirm Password
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  id="confirmPassword"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className={`ink-input w-full rounded-[18px] px-4 py-3 pr-12 ${
                    errors.confirmPassword ? 'border-red-500' : 'border-white/10'
                  }`}
                  placeholder="Confirm your password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/35 transition hover:text-[#67E8F9]"
                >
                  {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="mt-1 text-sm text-red-500">{errors.confirmPassword}</p>
              )}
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
                  <UserPlus className="w-5 h-5 mr-2" />
                  Create Account
                </>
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
                Already have an account?
              </span>
            </div>
          </div>

          {/* Login Link */}
          <div className="text-center">
            <Link
              to="/login"
              className="font-bold uppercase tracking-wide text-[#67E8F9] transition hover:text-[#F5F5F5]"
            >
              Sign in instead
            </Link>
          </div>
        </div>

        {/* Footer Note */}
        <p className="mt-6 text-center text-sm text-white/38">
          By creating an account, you agree to our Terms of Service and Privacy Policy
        </p>
      </div>
    </div>
  )
}
