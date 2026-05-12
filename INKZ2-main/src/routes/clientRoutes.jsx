import React from 'react'
import RoleRoute from '@components/auth/RoleRoute'
import ClientLayout from '@components/layout/ClientLayout'

const ClientDashboard = React.lazy(() => import('@pages/client/ClientDashboard'))
const BrowseArtistsPage = React.lazy(() => import('@pages/client/BrowseArtistsPage'))
const ArtistDetailPage = React.lazy(() => import('@pages/client/ArtistDetailPage'))
const TattooPreviewPage = React.lazy(() => import('@pages/client/TattooPreviewPage'))
const SubmitInquiryPage = React.lazy(() => import('@pages/client/SubmitInquiryPage'))
const QuotesPage = React.lazy(() => import('@pages/client/QuotesPage'))
const QuoteDetailPage = React.lazy(() => import('@pages/client/QuoteDetailPage'))
const PaymentPage = React.lazy(() => import('@pages/client/PaymentPage'))
const PaymentSuccessPage = React.lazy(() => import('@pages/client/PaymentSuccessPage'))
const BookingHistoryPage = React.lazy(() => import('@pages/client/BookingHistoryPage'))
const ClientProfilePage = React.lazy(() => import('@pages/client/ClientProfilePage'))

const withClientLayout = (Component) => (
  <RoleRoute role="client">
    <ClientLayout>
      <Component />
    </ClientLayout>
  </RoleRoute>
)

export const clientRoutes = [
  { path: '/dashboard',          element: withClientLayout(ClientDashboard) },
  { path: '/browse',             element: withClientLayout(BrowseArtistsPage) },
  { path: '/browse/:id',         element: withClientLayout(ArtistDetailPage) },
  { path: '/preview',            element: withClientLayout(TattooPreviewPage) },
  { path: '/inquiry',            element: withClientLayout(SubmitInquiryPage) },
  { path: '/inquiry/:artistId',  element: withClientLayout(SubmitInquiryPage) },
  { path: '/quotes',             element: withClientLayout(QuotesPage) },
  { path: '/quotes/:id',         element: withClientLayout(QuoteDetailPage) },
  { path: '/payment/:quoteId',   element: withClientLayout(PaymentPage) },
  { path: '/payment/success',    element: withClientLayout(PaymentSuccessPage) },
  { path: '/history',            element: withClientLayout(BookingHistoryPage) },
  { path: '/profile',            element: withClientLayout(ClientProfilePage) },
]
