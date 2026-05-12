import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
}

const QUOTE_STATUS = {
  ACCEPTED: 'accepted',
  DECLINED: 'declined',
}

const BOOKING_EMAIL_SUBJECT = 'Tattoo Booking Approved'

const EMAIL_CONFIG = {
  studioName: Deno.env.get('STUDIO_NAME')?.trim() || 'Inkzomia Tattoo Studio',
  studioAddress: Deno.env.get('STUDIO_ADDRESS')?.trim() || 'Studio address not set',
  rescheduleNoticeHours: Deno.env.get('RESCHEDULE_NOTICE_HOURS')?.trim() || '24',
  paymentDetails:
    Deno.env.get('DEPOSIT_PAYMENT_DETAILS')?.trim() ||
    'Please contact the studio to confirm deposit instructions.',
}

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
)

function jsonResponse(payload: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: corsHeaders,
  })
}

function normalizeRelationRecord<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] || null
  return value || null
}

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function isValidEmail(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (!trimmed) return false
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
}

function extractSummaryValue(description: unknown, label: string) {
  if (typeof description !== 'string' || !description.trim()) return null
  const prefix = `${label}:`
  const line = description
    .split('\n')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(prefix))
  return line ? line.slice(prefix.length).trim() : null
}

function getDepositDeadline(preferredDate: string | null) {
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
}: {
  clientName: string
  artistName: string
  preferredDate: string | null
  preferredTime: string | null
  depositAmount: number | string | null
  referenceImageUrl: string | null
}) {
  const safeClientName = escapeHtml(clientName || 'Client')
  const safeArtistName = escapeHtml(artistName || 'Artist TBD')
  const safeDate = escapeHtml(preferredDate || 'To be confirmed')
  const safeTime = escapeHtml(preferredTime || 'To be confirmed')
  const safeAddress = escapeHtml(EMAIL_CONFIG.studioAddress)
  const safeDeposit = escapeHtml(
    depositAmount != null && depositAmount !== '' ? `$${Number(depositAmount).toFixed(2)}` : 'the required deposit amount'
  )
  const safeDeadline = escapeHtml(getDepositDeadline(preferredDate))
  const safePaymentDetails = escapeHtml(EMAIL_CONFIG.paymentDetails)
  const safeRescheduleNotice = escapeHtml(EMAIL_CONFIG.rescheduleNoticeHours)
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
            <p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#d4d4d4;">Thank you for choosing ${escapeHtml(EMAIL_CONFIG.studioName)}.</p>
            <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#d4d4d4;">
              Your tattoo booking request has been approved and your appointment has been reserved.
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
}: {
  clientName: string
  artistName: string
  preferredDate: string | null
  preferredTime: string | null
  depositAmount: number | string | null
  referenceImageUrl: string | null
}) {
  const safeDeposit =
    depositAmount != null && depositAmount !== '' ? `$${Number(depositAmount).toFixed(2)}` : 'the required deposit amount'

  return [
    `Hi ${clientName || 'Client'},`,
    '',
    `Thank you for choosing ${EMAIL_CONFIG.studioName}.`,
    '',
    'Your tattoo booking request has been approved and your appointment has been reserved.',
    '',
    'Appointment Details:',
    `Artist: ${artistName || 'Artist TBD'}`,
    `Date: ${preferredDate || 'To be confirmed'}`,
    `Time: ${preferredTime || 'To be confirmed'}`,
    `Studio Address: ${EMAIL_CONFIG.studioAddress}`,
    ...(referenceImageUrl ? [`Design Preview: ${referenceImageUrl}`] : []),
    '',
    `To secure your appointment, please send the required deposit of ${safeDeposit} before ${getDepositDeadline(preferredDate)}.`,
    `Deposit Details: ${EMAIL_CONFIG.paymentDetails}`,
    '',
    'Before your session:',
    '- Get enough sleep',
    '- Eat a proper meal before arriving',
    '- Avoid alcohol 24 hours before your appointment',
    '- Arrive 10-15 minutes early',
    '',
    `If you need to reschedule, please contact us at least ${EMAIL_CONFIG.rescheduleNoticeHours} hours before your appointment.`,
    '',
    'We look forward to working with you.',
  ].join('\n')
}

async function resolveClientContact(quote: Record<string, unknown>) {
  const relatedClient = normalizeRelationRecord(quote.clients as { name?: string; email?: string } | { name?: string; email?: string }[] | null)
  const relatedName = relatedClient?.name?.trim?.() || ''
  const relatedEmail = relatedClient?.email?.trim?.() || ''

  if (isValidEmail(relatedEmail)) {
    return {
      name: relatedName || 'Client',
      email: relatedEmail,
      source: 'quote.clients.email',
    }
  }

  const clientId = typeof quote.client_id === 'string' ? quote.client_id : ''
  if (!clientId) {
    throw new Error('Client record is missing. Booking approval email could not be resolved.')
  }

  const { data: clientRow, error } = await supabase
    .from('clients')
    .select('name, email')
    .eq('id', clientId)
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

async function upsertBookingTransaction({
  quote,
  status,
  preferredTime,
  selectedPaymentMethod,
  emailNotification,
}: {
  quote: Record<string, unknown>
  status: string
  preferredTime: string | null
  selectedPaymentMethod: string | null
  emailNotification: Record<string, unknown>
}) {
  const bookingTransactionId = `booking-${quote.id}`
  const { data: existingTransaction, error: existingTransactionError } = await supabase
    .from('transactions')
    .select('id, gateway_response')
    .eq('transaction_id', bookingTransactionId)
    .maybeSingle()

  if (existingTransactionError) throw existingTransactionError

  if (existingTransaction) {
    const nextGatewayResponse = {
      ...(existingTransaction.gateway_response || {}),
      source: 'manager_booking_acceptance',
      booking_status: status,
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
        ...((existingTransaction.gateway_response || {}).email_notification || {}),
        ...emailNotification,
      },
    }

    const { data: updatedTransaction, error: updateError } = await supabase
      .from('transactions')
      .update({ gateway_response: nextGatewayResponse })
      .eq('id', existingTransaction.id)
      .select('id, gateway_response')
      .single()

    if (updateError) throw updateError
    return updatedTransaction
  }

  const { data: insertedTransaction, error: transactionError } = await supabase
    .from('transactions')
    .insert([
      {
        client_id: quote.client_id,
        appointment_id: quote.appointment_id || null,
        amount: quote.deposit_amount ?? quote.quoted_price ?? 0,
        payment_method: 'cash',
        status: 'pending',
        transaction_id: bookingTransactionId,
        gateway_response: {
          source: 'manager_booking_acceptance',
          booking_status: status,
          quote_id: quote.id,
          artist_id: quote.artist_id,
          placement: quote.placement,
          size: quote.size,
          preferred_date: quote.preferred_date,
          preferred_time: preferredTime,
          selected_payment_method: selectedPaymentMethod,
          reference_image_url: quote.reference_image_url || null,
          service_description: quote.design_description || null,
          email_notification: emailNotification,
        },
      },
    ])
    .select('id, gateway_response')
    .single()

  if (transactionError) throw transactionError
  return insertedTransaction
}

async function updateTransactionEmailStatus(transactionId: string, updates: Record<string, unknown>) {
  const { data: transaction, error: fetchError } = await supabase
    .from('transactions')
    .select('id, gateway_response')
    .eq('id', transactionId)
    .single()

  if (fetchError) throw fetchError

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

  if (updateError) throw updateError
}

async function sendBookingApprovedEmail({
  clientEmail,
  clientName,
  artistName,
  preferredDate,
  preferredTime,
  depositAmount,
  referenceImageUrl,
}: {
  clientEmail: string
  clientName: string
  artistName: string
  preferredDate: string | null
  preferredTime: string | null
  depositAmount: number | string | null
  referenceImageUrl: string | null
}) {
  const resendApiKey = Deno.env.get('RESEND_API_KEY')?.trim()
  const emailFrom = Deno.env.get('EMAIL_FROM')?.trim()

  if (!resendApiKey) {
    throw new Error('Email service is not configured: RESEND_API_KEY missing.')
  }
  if (!emailFrom) {
    throw new Error('Email service is not configured: EMAIL_FROM missing.')
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: emailFrom,
      to: [clientEmail],
      subject: BOOKING_EMAIL_SUBJECT,
      html: buildBookingApprovedEmail({
        clientName,
        artistName,
        preferredDate,
        preferredTime,
        depositAmount,
        referenceImageUrl,
      }),
      text: buildBookingApprovedEmailText({
        clientName,
        artistName,
        preferredDate,
        preferredTime,
        depositAmount,
        referenceImageUrl,
      }),
    }),
  })

  const providerResult = await response.json()

  if (!response.ok) {
    throw new Error(
      providerResult?.message ||
        providerResult?.error ||
        `Email provider rejected the request with status ${response.status}.`
    )
  }

  return {
    id: providerResult?.id ?? null,
    provider_response: providerResult,
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Method not allowed.' }, 405)
  }

  try {
    const body = await req.json()
    const quoteId = typeof body.quoteId === 'string' ? body.quoteId : ''
    const status = typeof body.status === 'string' ? body.status : ''

    if (!quoteId || !status) {
      return jsonResponse({ success: false, error: 'Missing required fields: quoteId, status.' }, 400)
    }

    const { data: quote, error: quoteError } = await supabase
      .from('quotes')
      .select('id, client_id, artist_id, appointment_id, design_description, reference_image_url, placement, size, preferred_date, quoted_price, deposit_amount, clients(name, email), artists(name)')
      .eq('id', quoteId)
      .single()

    if (quoteError) {
      console.error('approve-booking: failed to load quote', quoteError)
      return jsonResponse({ success: false, error: quoteError.message }, 500)
    }

    const { data: updatedQuote, error: updateError } = await supabase
      .from('quotes')
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', quoteId)
      .select()
      .single()

    if (updateError) {
      console.error('approve-booking: failed to update quote status', updateError)
      return jsonResponse({ success: false, error: updateError.message }, 500)
    }

    if (status !== QUOTE_STATUS.ACCEPTED) {
      return jsonResponse({ success: true, quote: updatedQuote })
    }

    const preferredTime = extractSummaryValue(quote.design_description, 'Preferred time')
    const selectedPaymentMethod = extractSummaryValue(
      quote.design_description,
      'Payment method selected in UI'
    )
    const clientContact = await resolveClientContact(quote)
    const artistRecord = normalizeRelationRecord(quote.artists as { name?: string } | { name?: string }[] | null)

    const transactionRecord = await upsertBookingTransaction({
      quote,
      status,
      preferredTime,
      selectedPaymentMethod,
      emailNotification: {
        status: 'pending',
        recipient: clientContact.email,
        recipient_source: clientContact.source,
        subject: BOOKING_EMAIL_SUBJECT,
      },
    })

    console.info('approve-booking: sending approval email', {
      quoteId,
      recipient: clientContact.email,
      recipientSource: clientContact.source,
    })

    try {
      const emailResult = await sendBookingApprovedEmail({
        clientEmail: clientContact.email,
        clientName: clientContact.name,
        artistName: artistRecord?.name || 'Artist TBD',
        preferredDate: quote.preferred_date,
        preferredTime,
        depositAmount: quote.deposit_amount ?? quote.quoted_price ?? '',
        referenceImageUrl: quote.reference_image_url || null,
      })

      await updateTransactionEmailStatus(transactionRecord.id, {
        status: 'sent',
        recipient: clientContact.email,
        recipient_source: clientContact.source,
        subject: BOOKING_EMAIL_SUBJECT,
        attempted_at: new Date().toISOString(),
        provider_message_id: emailResult.id,
        provider_response: emailResult.provider_response,
      })

      console.info('approve-booking: email sent', {
        quoteId,
        recipient: clientContact.email,
        providerMessageId: emailResult.id,
      })

      return jsonResponse({
        success: true,
        quote: updatedQuote,
        email: {
          status: 'sent',
          recipient: clientContact.email,
          provider_message_id: emailResult.id,
        },
      })
    } catch (emailError) {
      const errorMessage = emailError instanceof Error ? emailError.message : 'Unknown email delivery error'

      await updateTransactionEmailStatus(transactionRecord.id, {
        status: 'failed',
        recipient: clientContact.email,
        recipient_source: clientContact.source,
        subject: BOOKING_EMAIL_SUBJECT,
        attempted_at: new Date().toISOString(),
        error: errorMessage,
      })

      console.error('approve-booking: email delivery failed', {
        quoteId,
        recipient: clientContact.email,
        error: errorMessage,
      })

      return jsonResponse({
        success: true,
        quote: updatedQuote,
        warning: `Booking was approved, but the email could not be delivered: ${errorMessage}`,
        email: {
          status: 'failed',
          recipient: clientContact.email,
          error: errorMessage,
        },
      })
    }
  } catch (error) {
    console.error('approve-booking: unexpected failure', error)
    return jsonResponse(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unexpected booking approval failure.',
      },
      500
    )
  }
})
