import React from 'react'
import { Routes, Route } from 'react-router-dom'
import { publicRoutes } from './publicRoutes'
import { clientRoutes } from './clientRoutes'
import { adminRoutes } from './adminRoutes'

const NotFoundPage = React.lazy(() => import('@pages/public/NotFoundPage'))

function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center px-6">
      <div className="h-12 w-12 animate-spin rounded-full border-2 border-[#00E5FF]/20 border-t-[#00E5FF]" />
    </div>
  )
}

export default function AppRoutes() {
  return (
    <React.Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Public routes */}
        {publicRoutes.map(({ path, element }) => (
          <Route key={path} path={path} element={element} />
        ))}

        {/* Client routes (protected - role: client) */}
        {clientRoutes.map(({ path, element }) => (
          <Route key={path} path={path} element={element} />
        ))}

        {/* Admin routes (protected - role: manager) */}
        {adminRoutes.map(({ path, element }) => (
          <Route key={path} path={path} element={element} />
        ))}

        {/* 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </React.Suspense>
  )
}
