import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthContext } from '@context/AuthContext'
import { ROUTES } from '@utils/constants'
import Spinner from '@components/common/Spinner'

/**
 * RoleRoute — Protects routes by role.
 * @param {string} role - Required role: 'client' | 'manager'
 * @param {ReactNode} children
 */
export default function RoleRoute({ role, children }) {
  const { isAuthenticated, role: userRole, loading } = useAuthContext()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Spinner size="lg" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />
  }

  if (userRole !== role) {
    // Redirect to appropriate dashboard
    const redirect = userRole === 'manager' ? ROUTES.ADMIN : ROUTES.DASHBOARD
    return <Navigate to={redirect} replace />
  }

  return children
}
