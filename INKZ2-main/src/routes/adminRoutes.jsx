import React from 'react'
import RoleRoute from '@components/auth/RoleRoute'
import AdminLayout from '@components/layout/AdminLayout'

const AdminDashboard = React.lazy(() => import('@pages/admin/AdminDashboard'))
const ManageArtistsPage = React.lazy(() => import('@pages/admin/ManageArtistsPage'))
const ArtistFormPage = React.lazy(() => import('@pages/admin/ArtistFormPage'))
const InquiriesPage = React.lazy(() => import('@pages/admin/InquiriesPage'))
const InquiryDetailPage = React.lazy(() => import('@pages/admin/InquiryDetailPage'))
const QuoteManagementPage = React.lazy(() => import('@pages/admin/QuoteManagementPage'))
const AppointmentsPage = React.lazy(() => import('@pages/admin/AppointmentsPage'))
const AppointmentDetailPage = React.lazy(() => import('@pages/admin/AppointmentDetailPage'))
const TransactionsPage = React.lazy(() => import('@pages/admin/TransactionsPage'))
const ReportsPage = React.lazy(() => import('@pages/admin/ReportsPage'))

const withAdminLayout = (Component) => (
  <RoleRoute role="manager">
    <AdminLayout>
      <Component />
    </AdminLayout>
  </RoleRoute>
)

export const adminRoutes = [
  { path: '/admin',                        element: withAdminLayout(AdminDashboard) },
  { path: '/admin/artists',                element: withAdminLayout(ManageArtistsPage) },
  { path: '/admin/artists/new',            element: withAdminLayout(ArtistFormPage) },
  { path: '/admin/artists/:id/edit',       element: withAdminLayout(ArtistFormPage) },
  { path: '/admin/inquiries',              element: withAdminLayout(InquiriesPage) },
  { path: '/admin/inquiries/:id',          element: withAdminLayout(InquiryDetailPage) },
  { path: '/admin/quotes',                 element: withAdminLayout(QuoteManagementPage) },
  { path: '/admin/appointments',           element: withAdminLayout(AppointmentsPage) },
  { path: '/admin/appointments/:id',       element: withAdminLayout(AppointmentDetailPage) },
  { path: '/admin/transactions',           element: withAdminLayout(TransactionsPage) },
  { path: '/admin/reports',               element: withAdminLayout(ReportsPage) },
]
