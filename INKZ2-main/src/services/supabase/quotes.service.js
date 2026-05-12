import supabase from './client'
import { createAppointmentAfterAcceptedQuoteAndDeposit } from './appointments.service'
import { PAYMENT_STATUS, updateTransactionRecordStatusCompat } from './transactions.service'

// Quote status enum
export const QUOTE_STATUS = {
  PENDING: 'pending',
  QUOTED: 'quoted',
  DEPOSIT_PAID: 'deposit_paid',
  CONFIRMED: 'confirmed',
  ACCEPTED: 'confirmed',
  DECLINED: 'declined',
  EXPIRED: 'expired',
}

const BOOKING_EMAIL_CONFIG = {
  studioName: import.meta.env.VITE_STUDIO_NAME || 'Inkzomia Tattoo Studio',
  studioAddress: import.meta.env.VITE_STUDIO_ADDRESS || 'Studio address not set',
  rescheduleNoticeHours: import.meta.env.VITE_RESCHEDULE_NOTICE_HOURS || '24',
  paymentDetails:
    import.meta.env.VITE_DEPOSIT_PAYMENT_DETAILS ||
    'Please contact the studio to confirm deposit instructions.',
}

const BOOKING_EMAIL_SUBJECT = 'Tattoo Booking Approved'

function normalizeRelationRecord(value) {
  if (Array.isArray(value)) return value[0] || null
  return value || null
}

function isValidEmail(value) {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (!trimmed) return false
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
}

function normalizeEmailDeliveryError(error) {
  const message = error?.message || String(error || '')

  if (
    message.includes('Failed to send a request to the Edge Function') ||
    message.includes('FunctionsFetchError') ||
    message.includes('fetch')
  ) {
    return 'Booking approved, but the email service is currently unavailable.'
  }

  if (message.includes('Email provider did not confirm delivery.')) {
    return 'Booking approved, but the email provider did not confirm delivery.'
  }

  return message || 'Booking approved, but the email could not be delivered.'
}

function isQuoteStatusEnumValueError(error, value) {
  const message = error?.message || ''
  return message.includes(`invalid input value for enum quote_status: "${value}"`)
}

async function updateQuoteStatusCompat({ quoteId, clientId, status, extraValues = {} } = {}) {
  const attemptedValues = {
    status,
    ...extraValues,
  }

  let query = supabase.from('quotes').update(attemptedValues).eq('id', quoteId)
  if (clientId) {
    query = query.eq('client_id', clientId)
  }

  const attemptedResult = await query.select('*, artists(name, specialty)').single()
  if (!attemptedResult.error) {
    return {
      data: attemptedResult.data,
      effectiveStatus: status,
    }
  }

  const legacyStatus =
    status === QUOTE_STATUS.DEPOSIT_PAID || status === QUOTE_STATUS.CONFIRMED
      ? 'accepted'
      : null

  if (!legacyStatus || !isQuoteStatusEnumValueError(attemptedResult.error, status)) {
    throw attemptedResult.error
  }

  let legacyQuery = supabase
    .from('quotes')
    .update({
      status: legacyStatus,
      ...extraValues,
    })
    .eq('id', quoteId)

  if (clientId) {
    legacyQuery = legacyQuery.eq('client_id', clientId)
  }

  const legacyResult = await legacyQuery.select('*, artists(name, specialty)').single()
  if (legacyResult.error) throw legacyResult.error

  return {
    data: legacyResult.data,
    effectiveStatus: legacyStatus,
  }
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

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function getDepositDeadline(preferredDate) {
  if (!preferredDate) return 'the deadline set by the studio'
  const appointmentDate = new Date(`${preferredDate}T00:00:00`)
  if (Number.isNaN(appointmentDate.getTime())) return 'the deadline set by the studio'
  appointmentDate.setDate(appointmentDate.getDate() - 1)
  return appointmentDate.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

function buildBookingApprovedEmail({
  clientName,
  artistName,
  preferredDate,
  preferredTime,
  depositAmount,
  referenceImageUrl,
}) {
  const safeClientName = escapeHtml(clientName || 'Client')
  const safeStudioName = escapeHtml(BOOKING_EMAIL_CONFIG.studioName)
  const safeArtistName = escapeHtml(artistName || 'Artist TBD')
  const safeDate = escapeHtml(preferredDate || 'To be confirmed')
  const safeTime = escapeHtml(preferredTime || 'To be confirmed')
  const safeAddress = escapeHtml(BOOKING_EMAIL_CONFIG.studioAddress)
  const safeDeposit = escapeHtml(
    depositAmount != null && depositAmount !== ''
      ? `$${Number(depositAmount).toFixed(2)}`
      : 'the required deposit amount'
  )
  const safeDeadline = escapeHtml(getDepositDeadline(preferredDate))
  const safePaymentDetails = escapeHtml(BOOKING_EMAIL_CONFIG.paymentDetails)
  const safeRescheduleNotice = escapeHtml(BOOKING_EMAIL_CONFIG.rescheduleNoticeHours)
  const imageMarkup = referenceImageUrl
    ? `
      <tr>
        <td style="padding:0 0 20px;">
          <img
            src="${escapeHtml(referenceImageUrl)}"
            alt="Warped tattoo design preview"
            style="display:block;width:100%;max-width:420px;border-radius:14px;border:1px solid #2b2b2b;"
          />
        </td>
      </tr>
    `
    : ''

  return `
    <div style="margin:0;padding:24px;background:#0b0b0b;font-family:Arial,Helvetica,sans-serif;color:#f5f5f5;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#111111;border:1px solid #242424;border-radius:18px;overflow:hidden;">
        <tr>
          <td style="padding:28px 28px 18px;background:#151515;">
            <p style="margin:0;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#c9a84c;">Tattoo Booking Approved</p>
            <h1 style="margin:12px 0 0;font-size:28px;line-height:1.2;color:#ffffff;">Hi ${safeClientName},</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:28px;">
            <p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#d4d4d4;">Thank you for choosing ${safeStudioName}.</p>
            <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#d4d4d4;">
              We're happy to let you know that your tattoo booking request has been approved and your appointment has been reserved.
            </p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
              <tr>
                <td style="padding:18px;border:1px solid #262626;border-radius:14px;background:#141414;">
                  <p style="margin:0 0 14px;font-size:13px;letter-spacing:0.16em;text-transform:uppercase;color:#c9a84c;">Appointment Details</p>
                  <p style="margin:0 0 10px;font-size:15px;line-height:1.6;color:#f5f5f5;"><strong>Artist:</strong> ${safeArtistName}</p>
                  <p style="margin:0 0 10px;font-size:15px;line-height:1.6;color:#f5f5f5;"><strong>Date:</strong> ${safeDate}</p>
                  <p style="margin:0 0 10px;font-size:15px;line-height:1.6;color:#f5f5f5;"><strong>Time:</strong> ${safeTime}</p>
                  <p style="margin:0;font-size:15px;line-height:1.6;color:#f5f5f5;"><strong>Studio Address:</strong> ${safeAddress}</p>
                </td>
              </tr>
            </table>
            ${imageMarkup}
            <p style="margin:0 0 12px;font-size:15px;line-height:1.7;color:#d4d4d4;">
              To secure your appointment, please send the required deposit of <strong style="color:#ffffff;">${safeDeposit}</strong> before <strong style="color:#ffffff;">${safeDeadline}</strong>.
            </p>
            <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#d4d4d4;">
              Deposit details: ${safePaymentDetails}
            </p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
              <tr>
                <td style="padding:18px;border:1px solid #262626;border-radius:14px;background:#141414;">
                  <p style="margin:0 0 12px;font-size:13px;letter-spacing:0.16em;text-transform:uppercase;color:#c9a84c;">Before Your Session</p>
                  <ul style="margin:0;padding-left:18px;color:#d4d4d4;font-size:15px;line-height:1.8;">
                    <li>Get enough sleep</li>
                    <li>Eat a proper meal before arriving</li>
                    <li>Avoid alcohol 24 hours before your appointment</li>
                    <li>Arrive 10-15 minutes early</li>
                  </ul>
                </td>
              </tr>
            </table>
            <p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#d4d4d4;">
              If you need to reschedule, please contact us at least ${safeRescheduleNotice} hours before your appointment.
            </p>
            <p style="margin:0;font-size:15px;line-height:1.7;color:#d4d4d4;">We look forward to working with you.</p>
          </td>
        </tr>
      </table>
    </div>
  `
}

function buildBookingApprovedEmailText({
  clientName,
  artistName,
  preferredDate,
  preferredTime,
  depositAmount,
  referenceImageUrl,
}) {
  const safeClientName = clientName || 'Client'
  const safeArtistName = artistName || 'Artist TBD'
  const safeDate = preferredDate || 'To be confirmed'
  const safeTime = preferredTime || 'To be confirmed'
  const safeDeposit =
    depositAmount != null && depositAmount !== ''
      ? `$${Number(depositAmount).toFixed(2)}`
      : 'the required deposit amount'

  return [
    `Hi ${safeClientName},`,
    '',
    `Thank you for choosing ${BOOKING_EMAIL_CONFIG.studioName}.`,
    '',
    'Your tattoo booking request has been approved and your appointment has been reserved.',
    '',
    'Appointment Details:',
    `Artist: ${safeArtistName}`,
    `Date: ${safeDate}`,
    `Time: ${safeTime}`,
    `Studio Address: ${BOOKING_EMAIL_CONFIG.studioAddress}`,
    ...(referenceImageUrl ? [`Design Preview: ${referenceImageUrl}`] : []),
    '',
    `To secure your appointment, please send the required deposit of ${safeDeposit} before ${getDepositDeadline(preferredDate)}.`,
    `Deposit Details: ${BOOKING_EMAIL_CONFIG.paymentDetails}`,
    '',
    'Before your session:',
    '- Get enough sleep',
    '- Eat a proper meal before arriving',
    '- Avoid alcohol 24 hours before your appointment',
    '- Arrive 10-15 minutes early',
    '',
    `If you need to reschedule, please contact us at least ${BOOKING_EMAIL_CONFIG.rescheduleNoticeHours} hours before your appointment.`,
    '',
    'We look forward to working with you.',
  ].join('\n')
}

async function resolveClientContact(quote) {
  const relatedClient = normalizeRelationRecord(quote?.clients)
  const relatedName = relatedClient?.name?.trim?.() || ''
  const relatedEmail = relatedClient?.email?.trim?.() || ''

  if (isValidEmail(relatedEmail)) {
    return {
      name: relatedName || 'Client',
      email: relatedEmail,
      source: 'quote.clients.email',
    }
  }

  if (!quote?.client_id) {
    throw new Error('Client record is missing. Booking approval email could not be resolved.')
  }

  const { data: clientRow, error } = await supabase
    .from('clients')
    .select('name, email')
    .eq('id', quote.client_id)
    .single()

  if (error) {
    throw new Error(`Failed to load client email address: ${error.message}`)
  }

  const fallbackEmail = clientRow?.email?.trim?.() || ''
  if (!isValidEmail(fallbackEmail)) {
    throw new Error('Client email is missing or invalid. Booking approval email could not be sent.')
  }

  return {
    name: clientRow?.name?.trim?.() || relatedName || 'Client',
    email: fallbackEmail,
    source: 'clients.email',
  }
}

async function logBookingEmailStatus(transactionId, updates = {}) {
  if (!transactionId) return

  const { data: transaction, error: fetchError } = await supabase
    .from('transactions')
    .select('id, gateway_response')
    .eq('id', transactionId)
    .single()

  if (fetchError) {
    console.warn('Failed to load transaction email status target:', fetchError)
    return
  }

  const nextGatewayResponse = {
    ...(transaction?.gateway_response || {}),
    email_notification: {
      ...((transaction?.gateway_response || {}).email_notification || {}),
      ...updates,
    },
  }

  const { error: updateError } = await supabase
    .from('transactions')
    .update({ gateway_response: nextGatewayResponse })
    .eq('id', transactionId)

  if (updateError) {
    console.warn('Failed to record booking email status:', updateError)
  }
}

async function sendBookingApprovedEmail({
  clientEmail,
  clientName,
  artistName,
  preferredDate,
  preferredTime,
  depositAmount,
  referenceImageUrl,
}) {
  if (!clientEmail) {
    throw new Error('Client email is missing. Booking approval email could not be sent.')
  }

  const html = buildBookingApprovedEmail({
    clientName,
    artistName,
    preferredDate,
    preferredTime,
    depositAmount,
    referenceImageUrl,
  })
  const text = buildBookingApprovedEmailText({
    clientName,
    artistName,
    preferredDate,
    preferredTime,
    depositAmount,
    referenceImageUrl,
  })

  let data
  let error

  try {
    const result = await supabase.functions.invoke('send-email', {
      body: {
        to: clientEmail,
        subject: BOOKING_EMAIL_SUBJECT,
        html,
        text,
      },
    })

    data = result.data
    error = result.error
  } catch (invokeError) {
    throw new Error(normalizeEmailDeliveryError(invokeError))
  }

  if (error) {
    throw new Error(normalizeEmailDeliveryError(error))
  }

  if (!data?.success) {
    throw new Error(normalizeEmailDeliveryError(data?.error || 'Email provider did not confirm delivery.'))
  }

  return data
}

async function updateQuoteStatusLocally(id, status) {
  const { data: quote, error: quoteError } = await supabase
    .from('quotes')
    .select(
      'id, client_id, artist_id, appointment_id, status, design_description, reference_image_url, placement, size, preferred_date, quoted_price, deposit_amount, clients(name, email), artists(name)'
    )
    .eq('id', id)
    .single()

  if (quoteError) throw quoteError

  if (status === QUOTE_STATUS.CONFIRMED || status === QUOTE_STATUS.ACCEPTED) {
    const bookingTransactionId = `booking-${quote.id}`
    const { data: depositTransaction, error: depositTransactionError } = await supabase
      .from('transactions')
      .select('id, client_id, appointment_id, status, payment_method')
      .eq('transaction_id', bookingTransactionId)
      .maybeSingle()

    if (depositTransactionError) throw depositTransactionError
    if (!depositTransaction || depositTransaction.status !== PAYMENT_STATUS.DEPOSIT_PAID) {
      throw new Error('Deposit payment must be completed before the booking can be accepted.')
    }
    if (![QUOTE_STATUS.DEPOSIT_PAID, 'accepted'].includes(quote.status)) {
      throw new Error('This booking is not ready for manager acceptance yet.')
    }
    if (!quote.preferred_date || !quote.artist_id) {
      throw new Error('The quote is missing appointment date or artist information.')
    }

    const preferredTime =
      extractSummaryValue(quote.design_description, 'Preferred time') || '12:00:00'

    if (!quote.appointment_id) {
      await createAppointmentAfterAcceptedQuoteAndDeposit({
        quoteId: quote.id,
        clientId: quote.client_id,
        artistId: quote.artist_id,
        date: quote.preferred_date,
        time: preferredTime,
        paymentTransactionId: bookingTransactionId,
      })
    }
  }

  const { data: updatedQuote } = await updateQuoteStatusCompat({
    quoteId: id,
    status,
    extraValues: {
      updated_at: new Date().toISOString(),
    },
  })

  if (
    (status !== QUOTE_STATUS.CONFIRMED && status !== QUOTE_STATUS.ACCEPTED) ||
    !quote
  ) {
    return { success: true, quote: updatedQuote }
  }

  const preferredTime = extractSummaryValue(quote.design_description, 'Preferred time')
  const selectedPaymentMethod = extractSummaryValue(
    quote.design_description,
    'Payment method selected in UI'
  )
  const clientContact = await resolveClientContact(quote)
  const artistRecord = normalizeRelationRecord(quote.artists)

  const bookingTransactionId = `booking-${quote.id}`
  const { data: existingTransaction, error: existingTransactionError } = await supabase
    .from('transactions')
    .select('id, gateway_response')
    .eq('transaction_id', bookingTransactionId)
    .maybeSingle()

  if (existingTransactionError) throw existingTransactionError

  const nextGatewayResponse = {
    ...((existingTransaction?.gateway_response || {})),
    source: 'manager_booking_acceptance',
    booking_status: QUOTE_STATUS.CONFIRMED,
    quote_id: quote.id,
    artist_id: quote.artist_id,
    placement: quote.placement,
    size: quote.size,
    preferred_date: quote.preferred_date,
    preferred_time: preferredTime,
    selected_payment_method: selectedPaymentMethod,
    reference_image_url: quote.reference_image_url || null,
    service_description: quote.design_description || null,
    email_notification: {
      ...(((existingTransaction?.gateway_response || {}).email_notification) || {}),
      status: 'pending',
      recipient: clientContact.email,
      recipient_source: clientContact.source,
      subject: BOOKING_EMAIL_SUBJECT,
    },
  }

  if (!existingTransaction?.id) {
    throw new Error('Deposit transaction is missing. The booking cannot be confirmed yet.')
  }

  const { data: transactionRecord } = await updateTransactionRecordStatusCompat({
    transactionId: existingTransaction.id,
    status: PAYMENT_STATUS.CONFIRMED,
    extraValues: {
      gateway_response: nextGatewayResponse,
    },
  })

  try {
    const emailResult = await sendBookingApprovedEmail({
      clientEmail: clientContact.email,
      clientName: clientContact.name,
      artistName: artistRecord?.name,
      preferredDate: quote.preferred_date,
      preferredTime,
      depositAmount: quote.deposit_amount ?? quote.quoted_price ?? '',
      referenceImageUrl: quote.reference_image_url || null,
    })

    await logBookingEmailStatus(transactionRecord?.id, {
      status: 'sent',
      recipient: clientContact.email,
      recipient_source: clientContact.source,
      subject: BOOKING_EMAIL_SUBJECT,
      attempted_at: new Date().toISOString(),
      provider_message_id: emailResult?.id || null,
      provider_response: emailResult || null,
    })

    return {
      success: true,
      quote: updatedQuote,
      email: {
        status: 'sent',
        recipient: clientContact.email,
      },
    }
  } catch (emailError) {
    const normalizedEmailError = normalizeEmailDeliveryError(emailError)

    await logBookingEmailStatus(transactionRecord?.id, {
      status: 'failed',
      recipient: clientContact.email,
      recipient_source: clientContact.source,
      subject: BOOKING_EMAIL_SUBJECT,
      attempted_at: new Date().toISOString(),
      error: normalizedEmailError,
    })

    return {
      success: true,
      quote: updatedQuote,
      warning: normalizedEmailError,
      email: {
        status: 'failed',
        recipient: clientContact.email,
        error: normalizedEmailError,
      },
    }
  }
}

// ─── Submit Inquiry (Client) ──────────────────────────────────────────────────
export async function submitInquiry(inquiryData) {
  const payload = {
    ...inquiryData,
    placement:
      typeof inquiryData?.placement === 'string' && inquiryData.placement.trim()
        ? inquiryData.placement.trim()
        : 'Not specified',
    size:
      typeof inquiryData?.size === 'string' && inquiryData.size.trim()
        ? inquiryData.size.trim()
        : 'Not specified',
    preferred_date: inquiryData?.preferred_date || null,
    reference_image_url: inquiryData?.reference_image_url || null,
    status: QUOTE_STATUS.PENDING,
  }

  const { data, error } = await supabase
    .from('quotes')
    .insert([payload])
    .select()
    .single()
  if (error) throw error
  return data
}

// ─── Get All Quotes (Manager) ─────────────────────────────────────────────────
export async function getAllQuotes(filters = {}) {
  let query = supabase
    .from('quotes')
    .select(
      'id, client_id, artist_id, appointment_id, status, quoted_price, deposit_amount, preferred_date, placement, size, design_description, reference_image_url, expires_at, created_at, updated_at, clients(name, email, phone), artists(name, specialty)'
    )
    .order('created_at', { ascending: false })

  if (filters.status) query = query.eq('status', filters.status)
  if (filters.artist_id) query = query.eq('artist_id', filters.artist_id)

  const { data, error } = await query
  if (error) throw error
  return data
}

// ─── Get Client's Quotes (Client) ────────────────────────────────────────────
export async function getClientQuotes(clientId) {
  const { data, error } = await supabase
    .from('quotes')
    .select(
      'id, client_id, artist_id, appointment_id, status, quoted_price, deposit_amount, preferred_date, placement, size, design_description, reference_image_url, created_at, updated_at, artists(name, specialty)'
    )
    .eq('client_id', clientId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

// ─── Get Quote by ID ──────────────────────────────────────────────────────────
export async function getQuoteById(id) {
  const { data, error } = await supabase
    .from('quotes')
    .select(
      'id, client_id, artist_id, appointment_id, status, quoted_price, deposit_amount, preferred_date, placement, size, design_description, reference_image_url, expires_at, created_at, updated_at, clients(name, email, phone), artists(name, specialty)'
    )
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

export async function deleteClientQuote(quoteId, clientId) {
  const { data: authData, error: authError } = await supabase.auth.getUser()

  if (authError) throw authError

  const currentUser = authData?.user
  const currentUserEmail =
    typeof currentUser?.email === 'string' ? currentUser.email.trim().toLowerCase() : ''
  const candidateClientIds = new Set(
    [clientId, currentUser?.id, currentUser?.user_metadata?.client_id]
      .map((value) => (typeof value === 'string' ? value.trim() : ''))
      .filter(Boolean)
  )

  const { data: quote, error: quoteError } = await supabase
    .from('quotes')
    .select('id, client_id, clients(email)')
    .eq('id', quoteId)
    .maybeSingle()

  if (quoteError) throw quoteError

  if (!quote) {
    throw new Error('Quote not found.')
  }

  const relatedClient = normalizeRelationRecord(quote.clients)
  const quoteClientEmail =
    typeof relatedClient?.email === 'string' ? relatedClient.email.trim().toLowerCase() : ''
  const ownsQuote =
    candidateClientIds.has(quote.client_id) ||
    (!!currentUserEmail && !!quoteClientEmail && currentUserEmail === quoteClientEmail)

  if (!ownsQuote) {
    throw new Error('Quote not found or you do not have permission to delete it.')
  }

  let deleteQuery = supabase.from('quotes').delete().eq('id', quote.id)
  if (quote.client_id) {
    deleteQuery = deleteQuery.eq('client_id', quote.client_id)
  }

  const { error } = await deleteQuery

  if (error) throw error
  return { id: quote.id }
}

// ─── Manager Sends Quote ──────────────────────────────────────────────────────
export async function sendQuote(id, { quoted_price, deposit_amount }) {
  const expiresAt = new Date()
  expiresAt.setHours(expiresAt.getHours() + parseInt(import.meta.env.QUOTE_EXPIRY_HOURS || 72))

  const { data, error } = await supabase
    .from('quotes')
    .update({
      quoted_price,
      deposit_amount,
      status: QUOTE_STATUS.QUOTED,
      expires_at: expiresAt.toISOString(),
    })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

// ─── Client Accepts Quote ─────────────────────────────────────────────────────
export async function acceptQuote(id) {
  const { data, error } = await supabase
    .from('quotes')
    .select('id, status')
    .eq('id', id)
    .single()

  if (error) throw error
  if (!data) throw new Error('Quote not found.')
  if (data.status !== QUOTE_STATUS.QUOTED) {
    throw new Error('Only quoted requests can proceed to the deposit step.')
  }

  return data
}

// ─── Client Accepts Quote After Successful Deposit (BR-1) ─────────────────────
export async function acceptQuoteAfterSuccessfulDeposit({ quoteId, clientId, paymentTransactionId }) {
  const { data: quote, error: quoteError } = await supabase
    .from('quotes')
    .select('id, client_id, status, appointment_id, quoted_price')
    .eq('id', quoteId)
    .single()

  if (quoteError) {
    throw new Error(`Failed to load quote: ${quoteError.message}`)
  }

  if (!quote) {
    throw new Error('Quote not found.')
  }

  if (quote.client_id !== clientId) {
    throw new Error('Quote does not belong to this client.')
  }

  if (quote.status !== QUOTE_STATUS.QUOTED) {
    throw new Error('Only quoted requests can be accepted.')
  }

  if (quote.appointment_id) {
    throw new Error('Quote is already linked to an appointment.')
  }

  const { data: transaction, error: transactionError } = await supabase
    .from('transactions')
    .select('id, client_id, appointment_id, status')
    .eq('transaction_id', paymentTransactionId)
    .single()

  if (transactionError) {
    throw new Error(`Failed to load transaction: ${transactionError.message}`)
  }

  if (!transaction) {
    throw new Error('Deposit transaction not found.')
  }

  if (transaction.client_id !== clientId) {
    throw new Error('Deposit transaction does not belong to this client.')
  }

  if (transaction.status !== 'deposit_paid') {
    throw new Error('Deposit must be successful before accepting a quote.')
  }

  if (transaction.appointment_id) {
    throw new Error('Deposit transaction is already tied to an appointment.')
  }

  const { data: updatedQuote } = await updateQuoteStatusCompat({
    quoteId,
    status: QUOTE_STATUS.ACCEPTED,
    extraValues: {
      updated_at: new Date().toISOString(),
    },
  })

  // TODO: Trigger appointment creation workflow only after this accepted quote
  // and confirmed deposit, keeping BR-1 enforcement centralized.
  return updatedQuote
}

// ─── Client Declines Quote ────────────────────────────────────────────────────
export async function declineQuote(id) {
  const { data, error } = await supabase
    .from('quotes')
    .update({ status: QUOTE_STATUS.DECLINED })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateQuoteStatus(id, status) {
  try {
    const { data, error } = await supabase.functions.invoke('approve-booking', {
      body: { quoteId: id, status },
    })

    if (error) {
      throw error
    }

    if (!data?.success) {
      throw new Error(data?.error || 'Booking approval workflow failed.')
    }

    return data
  } catch (error) {
    console.warn('approve-booking Edge Function failed, using local fallback:', error)
    return updateQuoteStatusLocally(id, status)
  }
}

// ─── Link Appointment to Quote ────────────────────────────────────────────────
export async function linkAppointmentToQuote(quoteId, appointmentId) {
  const { data, error } = await supabase
    .from('quotes')
    .update({ appointment_id: appointmentId })
    .eq('id', quoteId)
    .select()
    .single()
  if (error) throw error
  return data
}
