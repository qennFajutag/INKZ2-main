// App-wide constants

// ─── Quote & Booking ──────────────────────────────────────────────────────────
export const QUOTE_EXPIRY_HOURS = 72
export const REMINDER_HOURS_BEFORE = 24

// ─── Quote Status ─────────────────────────────────────────────────────────────
export const QUOTE_STATUS = {
  PENDING:  'pending',
  QUOTED:   'quoted',
  CONFIRMED: 'confirmed',
  ACCEPTED: 'confirmed',
  DECLINED: 'declined',
  EXPIRED:  'expired',
}

// ─── Appointment Status ───────────────────────────────────────────────────────
export const APPOINTMENT_STATUS = {
  SCHEDULED:   'scheduled',
  COMPLETED:   'completed',
  CANCELLED:   'cancelled',
  NO_SHOW:     'no_show',
  RESCHEDULED: 'rescheduled',
}

// ─── Payment ──────────────────────────────────────────────────────────────────
export const PAYMENT_STATUS = {
  PENDING:      'pending',
  DEPOSIT_PAID: 'deposit_paid',
  CONFIRMED:    'confirmed',
  FULLY_PAID:   'fully_paid',
  NO_SHOW:      'no_show',
  FAILED:       'failed',
  REFUNDED:     'refunded',
}

export const PAYMENT_METHOD = {
  GCASH:     'gcash',
  DRAGONPAY: 'dragonpay',
  CASH:      'cash',
}

// ─── User Roles ───────────────────────────────────────────────────────────────
export const ROLES = {
  CLIENT:  'client',
  MANAGER: 'manager',
}

// ─── Tattoo Categories / Price Ranges (public-facing) ────────────────────────
export const TATTOO_CATEGORIES = [
  { name: 'Minimalist',    startingPrice: 500 },
  { name: 'Traditional',  startingPrice: 1500 },
  { name: 'Realism',      startingPrice: 3000 },
  { name: 'Neo-Traditional', startingPrice: 2500 },
  { name: 'Watercolor',   startingPrice: 2000 },
  { name: 'Full Sleeve',  startingPrice: 10000 },
]

// ─── Tattoo Placement Options ─────────────────────────────────────────────────
export const PLACEMENT_OPTIONS = [
  'Forearm', 'Upper Arm', 'Wrist', 'Hand', 'Neck',
  'Chest', 'Back', 'Shoulder', 'Ribcage', 'Leg',
  'Thigh', 'Ankle', 'Foot', 'Behind Ear', 'Other',
]

// ─── Tattoo Size Options ──────────────────────────────────────────────────────
export const SIZE_OPTIONS = [
  'Tiny (< 2cm)', 'Small (2–5cm)', 'Medium (5–10cm)',
  'Large (10–20cm)', 'Extra Large (> 20cm)', 'Full Sleeve',
]

// ─── Routes ───────────────────────────────────────────────────────────────────
export const ROUTES = {
  // Public
  HOME:          '/',
  ARTISTS:       '/artists',
  ARTIST_DETAIL: (id) => `/artists/${id}`,
  LOGIN:         '/login',
  SIGNUP:        '/signup',
  // Client
  DASHBOARD:     '/dashboard',
  BROWSE:        '/browse',
  PREVIEW:       '/preview',
  INQUIRY:       '/inquiry',
  QUOTES:        '/quotes',
  QUOTE_DETAIL:  (id) => `/quotes/${id}`,
  PAYMENT:       (quoteId) => `/payment/${quoteId}`,
  HISTORY:       '/history',
  PROFILE:       '/profile',
  // Admin
  ADMIN:                '/admin',
  ADMIN_ARTISTS:         '/admin/artists',
  ADMIN_ARTIST_NEW:      '/admin/artists/new',
  ADMIN_ARTIST_EDIT:     (id) => `/admin/artists/${id}/edit`,
  ADMIN_INQUIRIES:       '/admin/inquiries',
  ADMIN_INQUIRY_DETAIL:  (id) => `/admin/inquiries/${id}`,
  ADMIN_QUOTES:          '/admin/quotes',
  ADMIN_APPOINTMENTS:    '/admin/appointments',
  ADMIN_TRANSACTIONS:    '/admin/transactions',
  ADMIN_REPORTS:         '/admin/reports',
}
