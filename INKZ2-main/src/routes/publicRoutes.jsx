import React from 'react'
import PublicLayout from '@components/layout/PublicLayout'

const LandingPage = React.lazy(() => import('@pages/public/LandingPage'))
const ArtistsPage = React.lazy(() => import('@pages/public/ArtistsPage'))
const ArtistProfilePage = React.lazy(() => import('@pages/public/ArtistProfilePage'))
const LoginPage = React.lazy(() => import('@pages/auth/LoginPage'))
const SignupPage = React.lazy(() => import('@pages/auth/SignupPage'))

export const publicRoutes = [
  {
    path: '/',
    element: (
      <PublicLayout>
        <LandingPage />
      </PublicLayout>
    ),
  },
  {
    path: '/artists',
    element: (
      <PublicLayout>
        <ArtistsPage />
      </PublicLayout>
    ),
  },
  {
    path: '/artists/:id',
    element: (
      <PublicLayout>
        <ArtistProfilePage />
      </PublicLayout>
    ),
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/signup',
    element: <SignupPage />,
  },
]
