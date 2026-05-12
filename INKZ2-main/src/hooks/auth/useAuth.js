import { useState, useCallback } from 'react'
import { signIn, signOut, signUp } from '@services/supabase/auth.service'
import { useAuthContext } from '@context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { ROUTES, ROLES } from '@utils/constants'
import toast from 'react-hot-toast'

export function useAuth() {
  const { user, role, isAuthenticated, loading } = useAuthContext()
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)

  const login = useCallback(async ({ email, password }) => {
    setSubmitting(true)
    try {
      const { user } = await signIn({ email, password })
      const userRole = user?.user_metadata?.role
      toast.success('Welcome back!')
      // Role-based redirect
      if (userRole === ROLES.MANAGER) {
        navigate(ROUTES.ADMIN)
      } else {
        navigate(ROUTES.DASHBOARD)
      }
    } catch (err) {
      toast.error(err.message || 'Login failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }, [navigate])

  const register = useCallback(async ({ name, email, phone, password, role = 'client' }) => {
    setSubmitting(true)
    try {
      await signUp({ name, email, phone, password, role })
      toast.success('Account created! Please check your email to verify.')
      navigate(ROUTES.LOGIN)
    } catch (err) {
      toast.error(err.message || 'Signup failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }, [navigate])

  const logout = useCallback(async () => {
    try {
      await signOut()
      toast.success('Logged out successfully.')
      navigate(ROUTES.HOME)
    } catch (err) {
      toast.error('Logout failed.')
    }
  }, [navigate])

  return {
    user,
    role,
    isAuthenticated,
    loading,
    submitting,
    login,
    register,
    logout,
  }
}
