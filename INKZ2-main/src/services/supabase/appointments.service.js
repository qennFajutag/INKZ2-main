import supabase from './client'

// Appointment status enum
export const APPOINTMENT_STATUS = {
  SCHEDULED: 'scheduled',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  NO_SHOW: 'no_show',
  RESCHEDULED: 'rescheduled',
}

const MANAGER_APPOINTMENT_SELECT =
  '*, clients(name, email, phone), artists(name, specialty), tattoos(name), quotes(reference_image_url, design_description, placement, size, preferred_date, status)'

const MANAGER_APPOINTMENT_SELECT_WITH_FINISHED =
  'id, client_id, artist_id, tattoo_id, date, time, status, notes, finished_image_url, created_at, updated_at, clients(name, email, phone), artists(name, specialty), tattoos(name), quotes(reference_image_url, design_description, placement, size, preferred_date, status)'

const CLIENT_APPOINTMENT_SELECT =
  '*, artists(name, specialty), quotes(reference_image_url, design_description, placement, size, preferred_date, status)'

const CLIENT_UPCOMING_SELECT_WITH_FINISHED =
  'id, client_id, artist_id, date, time, status, tattoo_id, finished_image_url, artists(name, specialty), quotes(reference_image_url, design_description, placement, size, preferred_date, status)'

const CLIENT_UPCOMING_SELECT_FALLBACK =
  'id, client_id, artist_id, date, time, status, tattoo_id, artists(name, specialty), quotes(reference_image_url, design_description, placement, size, preferred_date, status)'

const CLIENT_APPROVED_QUOTE_SELECT =
  'id, client_id, artist_id, appointment_id, design_description, reference_image_url, placement, size, preferred_date, status, artists(name, specialty)'

const CLIENT_APPOINTMENT_DETAIL_WITH_FINISHED =
  'id, client_id, artist_id, tattoo_id, date, time, status, notes, finished_image_url, created_at, artists(name, specialty), tattoos(name, image_url), quotes(reference_image_url, design_description, placement, size, preferred_date, status)'

const CLIENT_APPOINTMENT_DETAIL_FALLBACK =
  'id, client_id, artist_id, tattoo_id, date, time, status, notes, created_at, artists(name, specialty), tattoos(name, image_url), quotes(reference_image_url, design_description, placement, size, preferred_date, status)'

function isMissingFinishedImageColumn(error) {
  const message = error?.message || ''
  return message.includes('appointments.finished_image_url')
}

function extractSummaryValue(description, label) {
  if (typeof description !== 'string' || !description.trim()) return null
  const prefix = `${label}:`
  const line = description
    .split('\n')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(prefix))
  return line ? line.slice(prefix.length).trim() : null
}

function normalizeUpcomingItem(item) {
  const normalizedDate = item?.date || '9999-12-31'
  const normalizedTime = item?.time || '23:59:59'
  return {
    ...item,
    date: normalizedDate,
    time: normalizedTime,
  }
}

function mapAcceptedQuoteToUpcomingItem(quote) {
  return normalizeUpcomingItem({
    id: `quote-${quote.id}`,
    quote_id: quote.id,
    client_id: quote.client_id,
    artist_id: quote.artist_id,
    date: quote.preferred_date,
    time: extractSummaryValue(quote.design_description, 'Preferred time') || '00:00:00',
    status: quote.status || 'confirmed',
    tattoo_id: null,
    finished_image_url: null,
    artists: quote.artists,
    quotes: {
      reference_image_url: quote.reference_image_url || null,
      design_description: quote.design_description || null,
      placement: quote.placement || 'Not specified',
      size: quote.size || 'Not specified',
      preferred_date: quote.preferred_date || null,
      status: quote.status || 'confirmed',
    },
    source: 'accepted_quote',
  })
}

async function runAppointmentsQuery({ buildPrimary, buildFallback, mapFallback }) {
  const primaryResult = await buildPrimary()
  if (!primaryResult.error || !isMissingFinishedImageColumn(primaryResult.error) || !buildFallback) {
    return primaryResult
  }

  const fallbackResult = await buildFallback()
  if (fallbackResult.error) return fallbackResult

  return {
    ...fallbackResult,
    data: Array.isArray(fallbackResult.data)
      ? fallbackResult.data.map((row) => mapFallback?.(row) ?? row)
      : mapFallback?.(fallbackResult.data) ?? fallbackResult.data,
  }
}

async function getConfirmedLikeClientQuotes({ clientId, startDate } = {}) {
  let { data, error } = await supabase
    .from('quotes')
    .select(CLIENT_APPROVED_QUOTE_SELECT)
    .eq('client_id', clientId)
    .eq('status', 'confirmed')
    .is('appointment_id', null)
    .gte('preferred_date', startDate)
    .order('preferred_date', { ascending: true })

  if (error?.message?.includes('invalid input value for enum quote_status: "confirmed"')) {
    const legacyResult = await supabase
      .from('quotes')
      .select(CLIENT_APPROVED_QUOTE_SELECT)
      .eq('client_id', clientId)
      .eq('status', 'accepted')
      .is('appointment_id', null)
      .gte('preferred_date', startDate)
      .order('preferred_date', { ascending: true })

    data = legacyResult.data
    error = legacyResult.error
  }

  if (error) {
    throw new Error(`Failed to load approved bookings: ${error.message}`)
  }

  return data || []
}

// ─── Create Appointment (called after deposit paid) ───────────────────────────
export async function createAppointment(appointmentData) {
  const { data, error } = await supabase
    .from('appointments')
    .insert([{ ...appointmentData, status: APPOINTMENT_STATUS.SCHEDULED }])
    .select()
    .single()
  if (error) throw error
  return data
}

export async function completeAppointmentFromBooking({
  appointmentId,
  transactionId,
  quoteId,
  clientId,
  artistId,
  date,
  time,
} = {}) {
  let resolvedAppointmentId = appointmentId || null

  if (!resolvedAppointmentId) {
    if (!quoteId || !clientId || !artistId || !date) {
      throw new Error(
        'This booking is missing appointment details. Make sure the approved booking has a date and artist before marking it finished.'
      )
    }

    const { data: createdAppointment, error: createError } = await supabase
      .from('appointments')
      .insert([
        {
          client_id: clientId,
          artist_id: artistId,
          date,
          time: time || '00:00:00',
          status: APPOINTMENT_STATUS.COMPLETED,
        },
      ])
      .select('id, client_id, artist_id, date, time, status, updated_at')
      .single()

    if (createError) {
      throw new Error(`Failed to create appointment from booking: ${createError.message}`)
    }

    resolvedAppointmentId = createdAppointment.id

    const { error: linkQuoteError } = await supabase
      .from('quotes')
      .update({
        appointment_id: resolvedAppointmentId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', quoteId)

    if (linkQuoteError) {
      throw new Error(`Appointment created but quote linking failed: ${linkQuoteError.message}`)
    }

    if (transactionId) {
      const { error: linkTransactionError } = await supabase
        .from('transactions')
        .update({ appointment_id: resolvedAppointmentId })
        .eq('id', transactionId)

      if (linkTransactionError) {
        throw new Error(
          `Appointment created but transaction linking failed: ${linkTransactionError.message}`
        )
      }
    }

    return createdAppointment
  }

  return updateManagerAppointmentStatus({
    appointmentId: resolvedAppointmentId,
    status: APPOINTMENT_STATUS.COMPLETED,
  })
}

// ─── Create Appointment After Deposit Review Approval ─────────────────
export async function createAppointmentAfterAcceptedQuoteAndDeposit({
  quoteId,
  clientId,
  artistId,
  date,
  time,
  tattooId = null,
  paymentTransactionId,
}) {
  if (!quoteId || !clientId || !artistId || !date || !time || !paymentTransactionId) {
    throw new Error(
      'Missing required fields: quoteId, clientId, artistId, date, time, and paymentTransactionId are required.'
    )
  }

  const { data: quote, error: quoteError } = await supabase
    .from('quotes')
    .select('id, client_id, artist_id, status, appointment_id')
    .eq('id', quoteId)
    .single()
  if (quoteError) throw new Error(`Failed to load quote: ${quoteError.message}`)
  if (!quote) throw new Error('Quote not found.')
  if (quote.client_id !== clientId) throw new Error('Quote does not belong to this client.')
  if (quote.artist_id !== artistId) throw new Error('Artist does not match quote.')
  if (!['deposit_paid', 'accepted'].includes(quote.status)) {
    throw new Error('Appointment can be created only after the deposit is paid and pending approval.')
  }
  if (quote.appointment_id) throw new Error('This quote is already linked to an appointment.')

  const { data: transaction, error: transactionError } = await supabase
    .from('transactions')
    .select('id, client_id, appointment_id, status')
    .eq('transaction_id', paymentTransactionId)
    .single()
  if (transactionError) throw new Error(`Failed to load transaction: ${transactionError.message}`)
  if (!transaction) throw new Error('Deposit transaction not found.')
  if (transaction.client_id !== clientId) throw new Error('Deposit transaction does not belong to this client.')
  if (transaction.status !== 'deposit_paid') throw new Error('Deposit must be successful before creating appointment.')
  if (transaction.appointment_id) throw new Error('Deposit transaction is already linked to an appointment.')

  const { data: appointment, error: appointmentError } = await supabase
    .from('appointments')
    .insert([
      {
        client_id: clientId,
        artist_id: artistId,
        tattoo_id: tattooId,
        date,
        time,
        status: APPOINTMENT_STATUS.SCHEDULED,
      },
    ])
    .select()
    .single()
  if (appointmentError) throw new Error(`Failed to create appointment: ${appointmentError.message}`)

  const { error: linkQuoteError } = await supabase
    .from('quotes')
    .update({ appointment_id: appointment.id, updated_at: new Date().toISOString() })
    .eq('id', quoteId)
    .is('appointment_id', null)
  if (linkQuoteError) throw new Error(`Appointment created but quote linking failed: ${linkQuoteError.message}`)

  const { error: linkTransactionError } = await supabase
    .from('transactions')
    .update({ appointment_id: appointment.id })
    .eq('transaction_id', paymentTransactionId)
    .is('appointment_id', null)
  if (linkTransactionError) {
    throw new Error(`Appointment created but transaction linking failed: ${linkTransactionError.message}`)
  }

  return appointment
}

// ─── Get All Appointments (Manager) ──────────────────────────────────────────
export async function getAllAppointments(filters = {}) {
  const applyFilters = (query) => {
    let nextQuery = query.order('date', { ascending: true })

    if (filters.status) nextQuery = nextQuery.eq('status', filters.status)
    if (filters.artist_id) nextQuery = nextQuery.eq('artist_id', filters.artist_id)
    if (filters.date) nextQuery = nextQuery.eq('date', filters.date)

    return nextQuery
  }

  const { data, error } = await runAppointmentsQuery({
    buildPrimary: () =>
      applyFilters(
        supabase
          .from('appointments')
          .select(MANAGER_APPOINTMENT_SELECT_WITH_FINISHED)
      ),
    buildFallback: () =>
      applyFilters(
        supabase
          .from('appointments')
          .select(MANAGER_APPOINTMENT_SELECT)
      ),
    mapFallback: (row) => ({ ...row, finished_image_url: null }),
  })

  if (error) throw error
  return data || []
}

export async function getManagerAppointmentById(appointmentId) {
  if (!appointmentId) {
    throw new Error('appointmentId is required to fetch an appointment.')
  }

  const { data, error } = await runAppointmentsQuery({
    buildPrimary: () =>
      supabase
        .from('appointments')
        .select(MANAGER_APPOINTMENT_SELECT_WITH_FINISHED)
        .eq('id', appointmentId)
        .single(),
    buildFallback: () =>
      supabase
        .from('appointments')
        .select(MANAGER_APPOINTMENT_SELECT)
        .eq('id', appointmentId)
        .single(),
    mapFallback: (row) => ({ ...row, finished_image_url: null }),
  })

  if (error) {
    throw new Error(`Failed to load appointment: ${error.message}`)
  }

  return data
}

// ─── Get Client Appointments ──────────────────────────────────────────────────
export async function getClientAppointments(clientId) {
  const { data, error } = await supabase
    .from('appointments')
    .select(CLIENT_APPOINTMENT_SELECT)
    .eq('client_id', clientId)
    .order('date', { ascending: false })
  if (error) throw error
  return data
}

// ─── Get Client Upcoming Appointments (Client) ───────────────────────────────
export async function getClientUpcomingAppointments({ clientId, fromDate } = {}) {
  if (!clientId) {
    throw new Error('clientId is required to fetch upcoming appointments.')
  }

  const startDate = fromDate || new Date().toISOString().slice(0, 10)

  const [appointmentsResult, approvedQuotesResult] = await Promise.all([
    runAppointmentsQuery({
      buildPrimary: () =>
        supabase
          .from('appointments')
          .select(CLIENT_UPCOMING_SELECT_WITH_FINISHED)
          .eq('client_id', clientId)
          .gte('date', startDate)
          .in('status', [APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.RESCHEDULED])
          .order('date', { ascending: true })
          .order('time', { ascending: true }),
      buildFallback: () =>
        supabase
          .from('appointments')
          .select(CLIENT_UPCOMING_SELECT_FALLBACK)
          .eq('client_id', clientId)
          .gte('date', startDate)
          .in('status', [APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.RESCHEDULED])
          .order('date', { ascending: true })
          .order('time', { ascending: true }),
      mapFallback: (row) => ({ ...row, finished_image_url: null }),
    }),
    getConfirmedLikeClientQuotes({ clientId, startDate }),
  ])

  if (appointmentsResult.error) {
    throw new Error(`Failed to load upcoming appointments: ${appointmentsResult.error.message}`)
  }

  const scheduledAppointments = (appointmentsResult.data || []).map((row) =>
    normalizeUpcomingItem(row)
  )
  const approvedQuoteBookings = (approvedQuotesResult || []).map((quote) =>
    mapAcceptedQuoteToUpcomingItem(quote)
  )

  const combinedItems = [...scheduledAppointments, ...approvedQuoteBookings].sort((a, b) => {
    const left = `${a.date}T${a.time || '00:00:00'}`
    const right = `${b.date}T${b.time || '00:00:00'}`
    return left.localeCompare(right)
  })

  return combinedItems
}

// ─── Get Client Past Appointments (Client History) ───────────────────────────
export async function getClientPastAppointments({ clientId, beforeDate } = {}) {
  if (!clientId) {
    throw new Error('clientId is required to fetch past appointments.')
  }

  const endDate = beforeDate || new Date().toISOString().slice(0, 10)

  const [completedResult, datedHistoryResult] = await Promise.all([
    runAppointmentsQuery({
      buildPrimary: () =>
        supabase
          .from('appointments')
          .select(CLIENT_UPCOMING_SELECT_WITH_FINISHED)
          .eq('client_id', clientId)
          .eq('status', APPOINTMENT_STATUS.COMPLETED)
          .order('date', { ascending: false })
          .order('time', { ascending: false }),
      buildFallback: () =>
        supabase
          .from('appointments')
          .select(CLIENT_UPCOMING_SELECT_FALLBACK)
          .eq('client_id', clientId)
          .eq('status', APPOINTMENT_STATUS.COMPLETED)
          .order('date', { ascending: false })
          .order('time', { ascending: false }),
      mapFallback: (row) => ({ ...row, finished_image_url: null }),
    }),
    runAppointmentsQuery({
      buildPrimary: () =>
        supabase
          .from('appointments')
          .select(CLIENT_UPCOMING_SELECT_WITH_FINISHED)
          .eq('client_id', clientId)
          .lte('date', endDate)
          .in('status', [APPOINTMENT_STATUS.CANCELLED, APPOINTMENT_STATUS.NO_SHOW])
          .order('date', { ascending: false })
          .order('time', { ascending: false }),
      buildFallback: () =>
        supabase
          .from('appointments')
          .select(CLIENT_UPCOMING_SELECT_FALLBACK)
          .eq('client_id', clientId)
          .lte('date', endDate)
          .in('status', [APPOINTMENT_STATUS.CANCELLED, APPOINTMENT_STATUS.NO_SHOW])
          .order('date', { ascending: false })
          .order('time', { ascending: false }),
      mapFallback: (row) => ({ ...row, finished_image_url: null }),
    }),
  ])

  if (completedResult.error) {
    throw new Error(`Failed to load completed appointments: ${completedResult.error.message}`)
  }

  if (datedHistoryResult.error) {
    throw new Error(`Failed to load past appointments: ${datedHistoryResult.error.message}`)
  }

  const mergedHistory = [...(completedResult.data || []), ...(datedHistoryResult.data || [])]
  const dedupedHistory = mergedHistory.filter(
    (row, index, list) => list.findIndex((candidate) => candidate.id === row.id) === index
  )

  return dedupedHistory.sort((a, b) => {
    const left = `${a.date || '0000-00-00'}T${a.time || '00:00:00'}`
    const right = `${b.date || '0000-00-00'}T${b.time || '00:00:00'}`
    return right.localeCompare(left)
  })
}

// ─── Get Upcoming Appointments with Countdown (Client View) ──────────────────
export async function getClientAppointmentsWithCountdown({ clientId, now } = {}) {
  if (!clientId) {
    throw new Error('clientId is required to fetch appointments with countdown.')
  }

  const baselineNow = now ? new Date(now) : new Date()
  if (Number.isNaN(baselineNow.getTime())) {
    throw new Error('Invalid "now" value. Provide a valid date/time.')
  }

  const appointments = await getClientUpcomingAppointments({
    clientId,
    fromDate: baselineNow.toISOString().slice(0, 10),
  })

  return appointments.map((appointment) => {
    const iso = `${appointment.date}T${appointment.time || '00:00:00'}`
    const appointmentDateTime = new Date(iso)
    const diffMs = appointmentDateTime.getTime() - baselineNow.getTime()
    const clampedMs = Math.max(0, diffMs)

    const totalMinutes = Math.floor(clampedMs / 60000)
    const days = Math.floor(totalMinutes / (60 * 24))
    const hours = Math.floor((totalMinutes % (60 * 24)) / 60)
    const minutes = totalMinutes % 60

    return {
      ...appointment,
      countdown: {
        total_minutes: totalMinutes,
        days,
        hours,
        minutes,
        is_due: clampedMs === 0,
      },
    }
  })
}

// ─── Cancel Appointment (Client) ─────────────────────────────────────────────
export async function cancelClientAppointment({ appointmentId, clientId } = {}) {
  if (!appointmentId || !clientId) {
    throw new Error('appointmentId and clientId are required to cancel an appointment.')
  }

  const { data: existing, error: fetchError } = await supabase
    .from('appointments')
    .select('id, client_id, status, date, time')
    .eq('id', appointmentId)
    .single()

  if (fetchError) {
    throw new Error(`Failed to load appointment: ${fetchError.message}`)
  }

  if (!existing) {
    throw new Error('Appointment not found.')
  }

  if (existing.client_id !== clientId) {
    throw new Error('You can only cancel your own appointment.')
  }

  if (
    existing.status !== APPOINTMENT_STATUS.SCHEDULED &&
    existing.status !== APPOINTMENT_STATUS.RESCHEDULED
  ) {
    throw new Error(`Appointment cannot be cancelled when status is "${existing.status}".`)
  }

  const appointmentDateTime = new Date(`${existing.date}T${existing.time || '00:00:00'}`)
  if (!Number.isNaN(appointmentDateTime.getTime()) && appointmentDateTime.getTime() <= Date.now()) {
    throw new Error('Past or in-progress appointments cannot be cancelled.')
  }

  const { data: updated, error: updateError } = await supabase
    .from('appointments')
    .update({ status: APPOINTMENT_STATUS.CANCELLED, updated_at: new Date().toISOString() })
    .eq('id', appointmentId)
    .eq('client_id', clientId)
    .select()
    .single()

  if (updateError) {
    throw new Error(`Failed to cancel appointment: ${updateError.message}`)
  }

  return updated
}

// ─── Reschedule Appointment (Client) ─────────────────────────────────────────
export async function rescheduleClientAppointment({ appointmentId, clientId, date, time } = {}) {
  if (!appointmentId || !clientId || !date || !time) {
    throw new Error('appointmentId, clientId, date, and time are required to reschedule an appointment.')
  }

  const nextDateTime = new Date(`${date}T${time}`)
  if (Number.isNaN(nextDateTime.getTime())) {
    throw new Error('Invalid date/time. Please provide a valid schedule.')
  }
  if (nextDateTime.getTime() <= Date.now()) {
    throw new Error('New appointment schedule must be in the future.')
  }

  const { data: existing, error: fetchError } = await supabase
    .from('appointments')
    .select('id, client_id, status, date, time')
    .eq('id', appointmentId)
    .single()

  if (fetchError) {
    throw new Error(`Failed to load appointment: ${fetchError.message}`)
  }
  if (!existing) {
    throw new Error('Appointment not found.')
  }
  if (existing.client_id !== clientId) {
    throw new Error('You can only reschedule your own appointment.')
  }
  if (
    existing.status !== APPOINTMENT_STATUS.SCHEDULED &&
    existing.status !== APPOINTMENT_STATUS.RESCHEDULED
  ) {
    throw new Error(`Appointment cannot be rescheduled when status is "${existing.status}".`)
  }

  const currentDateTime = new Date(`${existing.date}T${existing.time || '00:00:00'}`)
  if (!Number.isNaN(currentDateTime.getTime()) && currentDateTime.getTime() <= Date.now()) {
    throw new Error('Past or in-progress appointments cannot be rescheduled.')
  }

  const { data: updated, error: updateError } = await supabase
    .from('appointments')
    .update({
      date,
      time,
      status: APPOINTMENT_STATUS.RESCHEDULED,
      updated_at: new Date().toISOString(),
    })
    .eq('id', appointmentId)
    .eq('client_id', clientId)
    .select()
    .single()

  if (updateError) {
    throw new Error(`Failed to reschedule appointment: ${updateError.message}`)
  }

  return updated
}

// ─── Get Single Appointment (Client-owned) ───────────────────────────────────
export async function getClientAppointmentById({ appointmentId, clientId } = {}) {
  if (!appointmentId || !clientId) {
    throw new Error('appointmentId and clientId are required to fetch an appointment.')
  }

  const { data, error } = await runAppointmentsQuery({
    buildPrimary: () =>
      supabase
        .from('appointments')
        .select(CLIENT_APPOINTMENT_DETAIL_WITH_FINISHED)
        .eq('id', appointmentId)
        .eq('client_id', clientId)
        .single(),
    buildFallback: () =>
      supabase
        .from('appointments')
        .select(CLIENT_APPOINTMENT_DETAIL_FALLBACK)
        .eq('id', appointmentId)
        .eq('client_id', clientId)
        .single(),
    mapFallback: (row) => ({ ...row, finished_image_url: null }),
  })

  if (error) {
    throw new Error(`Failed to load appointment: ${error.message}`)
  }

  if (!data) {
    throw new Error('Appointment not found.')
  }

  return data
}

// ─── Get Appointments by Date Range (Manager) ────────────────────────────────
export async function getManagerAppointmentsByDateRange({
  startDate,
  endDate,
  status,
  artistId,
} = {}) {
  if (!startDate || !endDate) {
    throw new Error('startDate and endDate are required.')
  }

  const start = new Date(startDate)
  const end = new Date(endDate)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error('Invalid date range. Use valid startDate and endDate values.')
  }
  if (start.getTime() > end.getTime()) {
    throw new Error('Invalid date range: startDate must be earlier than or equal to endDate.')
  }

  let query = supabase
    .from('appointments')
    .select('id, client_id, artist_id, tattoo_id, date, time, status, notes, created_at, clients(name, email, phone), artists(name, specialty), tattoos(name)')
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date', { ascending: true })
    .order('time', { ascending: true })

  if (status) {
    query = query.eq('status', status)
  }
  if (artistId) {
    query = query.eq('artist_id', artistId)
  }

  const { data, error } = await query
  if (error) {
    throw new Error(`Failed to load appointments by date range: ${error.message}`)
  }

  return data || []
}

// ─── Update Appointment Status (Manager) ─────────────────────────────────────
export async function updateManagerAppointmentStatus({ appointmentId, status } = {}) {
  if (!appointmentId) {
    throw new Error('appointmentId is required to update appointment status.')
  }
  if (!status) {
    throw new Error('status is required to update appointment status.')
  }

  const allowedStatuses = Object.values(APPOINTMENT_STATUS)
  if (!allowedStatuses.includes(status)) {
    throw new Error(
      `Invalid appointment status "${status}". Allowed values: ${allowedStatuses.join(', ')}.`
    )
  }

  const { data, error } = await supabase
    .from('appointments')
    .update({
      status,
      updated_at: new Date().toISOString(),
    })
    .eq('id', appointmentId)
    .select('id, client_id, artist_id, date, time, status, updated_at')
    .single()

  if (error) {
    throw new Error(`Failed to update appointment status: ${error.message}`)
  }

  if (!data) {
    throw new Error('Appointment not found.')
  }

  return data
}

export async function updateAppointmentFinishedImage({ appointmentId, imageUrl } = {}) {
  if (!appointmentId) {
    throw new Error('appointmentId is required to save a finished tattoo image.')
  }
  if (!imageUrl) {
    throw new Error('imageUrl is required to save a finished tattoo image.')
  }

  const { data: existing, error: fetchError } = await supabase
    .from('appointments')
    .select('id, status')
    .eq('id', appointmentId)
    .single()

  if (fetchError) {
    throw new Error(`Failed to load appointment: ${fetchError.message}`)
  }

  if (!existing) {
    throw new Error('Appointment not found.')
  }

  if (
    existing.status === APPOINTMENT_STATUS.CANCELLED ||
    existing.status === APPOINTMENT_STATUS.NO_SHOW
  ) {
    throw new Error('Finished tattoo photos cannot be uploaded for cancelled or no-show sessions.')
  }

  const { data, error } = await supabase
    .from('appointments')
    .update({
      finished_image_url: imageUrl,
      updated_at: new Date().toISOString(),
    })
    .eq('id', appointmentId)
    .select('id, finished_image_url, status, updated_at')
    .single()

  if (error) {
    if (isMissingFinishedImageColumn(error)) {
      throw new Error(
        'appointments.finished_image_url is missing in the database. Run migration 011_add_finished_image_to_appointments.sql first.'
      )
    }
    throw new Error(`Failed to save finished tattoo image: ${error.message}`)
  }

  return data
}

// ─── Get Upcoming Appointments for Reminder ───────────────────────────────────
export async function getUpcomingAppointments(withinHours = 24) {
  const now = new Date()
  const future = new Date(now.getTime() + withinHours * 60 * 60 * 1000)

  const { data, error } = await supabase
    .from('appointments')
    .select('*, clients(name, email, phone), artists(name)')
    .eq('status', APPOINTMENT_STATUS.SCHEDULED)
    .gte('date', now.toISOString())
    .lte('date', future.toISOString())
  if (error) throw error
  return data
}

// ─── Update Appointment Status ────────────────────────────────────────────────
export async function updateAppointmentStatus(id, status) {
  const { data, error } = await supabase
    .from('appointments')
    .update({ status })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

// ─── Reschedule Appointment ────────────────────────────────────────────────────
export async function rescheduleAppointment(id, { date, time }) {
  const { data, error } = await supabase
    .from('appointments')
    .update({ date, time, status: APPOINTMENT_STATUS.RESCHEDULED })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}
