import supabase from './client'
import {
  APPOINTMENT_STATUS,
  updateManagerAppointmentStatus,
} from './appointments.service'

export const PAYMENT_STATUS = {
  PENDING: 'pending',
  DEPOSIT_PAID: 'deposit_paid',
  CONFIRMED: 'confirmed',
  FULLY_PAID: 'fully_paid',
  NO_SHOW: 'no_show',
  FAILED: 'failed',
  REFUNDED: 'refunded',
}

export const PAYMENT_METHOD = {
  GCASH: 'gcash',
  DRAGONPAY: 'dragonpay',
  CASH: 'cash',
}

function normalizeRelationRecord(value) {
  if (Array.isArray(value)) return value[0] || null
  return value || null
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

function parseDepositDateTime(quote) {
  const date = quote?.preferred_date || null
  const time =
    extractSummaryValue(quote?.design_description, 'Preferred time') ||
    extractSummaryValue(quote?.design_description, 'Preferred date time') ||
    '12:00:00'

  return { date, time }
}

function isQuoteStatusEnumValueError(error, value) {
  const message = error?.message || ''
  return message.includes(`invalid input value for enum quote_status: "${value}"`)
}

function isPaymentStatusEnumValueError(error, value) {
  const message = error?.message || ''
  return message.includes(`invalid input value for enum payment_status: "${value}"`)
}

function getLegacyPaymentStatus(status) {
  if (status === PAYMENT_STATUS.CONFIRMED) return PAYMENT_STATUS.DEPOSIT_PAID
  if (status === PAYMENT_STATUS.NO_SHOW) return PAYMENT_STATUS.FAILED
  return status
}

export function resolveTransactionBookingStatus(transaction) {
  return (
    transaction?.gateway_response?.booking_status ||
    transaction?.gateway_response?.deposit_review_status ||
    transaction?.status ||
    'pending'
  )
}

export async function updateTransactionRecordStatusCompat({
  transactionId,
  status,
  extraValues = {},
} = {}) {
  let result = await supabase
    .from('transactions')
    .update({
      status,
      ...extraValues,
    })
    .eq('id', transactionId)
    .select()
    .single()

  if (!result.error) {
    return {
      data: result.data,
      effectiveStatus: status,
    }
  }

  const legacyStatus = getLegacyPaymentStatus(status)
  if (
    legacyStatus === status ||
    !isPaymentStatusEnumValueError(result.error, status)
  ) {
    throw result.error
  }

  result = await supabase
    .from('transactions')
    .update({
      status: legacyStatus,
      ...extraValues,
    })
    .eq('id', transactionId)
    .select()
    .single()

  if (result.error) throw result.error

  return {
    data: result.data,
    effectiveStatus: legacyStatus,
  }
}

const MANAGER_TRANSACTION_SELECT_WITH_FINISHED =
  'id, client_id, appointment_id, amount, payment_method, status, transaction_id, gateway_response, created_at, clients(name, email), appointments(id, date, time, status, finished_image_url, artists(name, specialty))'

const MANAGER_TRANSACTION_SELECT_FALLBACK =
  'id, client_id, appointment_id, amount, payment_method, status, transaction_id, gateway_response, created_at, clients(name, email), appointments(id, date, time, status, artists(name, specialty))'

const CLIENT_TRANSACTION_SELECT_WITH_FINISHED =
  'id, client_id, appointment_id, amount, payment_method, status, transaction_id, gateway_response, created_at, appointments(id, date, time, status, finished_image_url, artists(name, specialty))'

const CLIENT_TRANSACTION_SELECT_FALLBACK =
  'id, client_id, appointment_id, amount, payment_method, status, transaction_id, gateway_response, created_at, appointments(id, date, time, status, artists(name, specialty))'

function isMissingFinishedImageColumn(error) {
  const message = error?.message || ''
  return (
    message.includes('appointments.finished_image_url') ||
    message.includes('appointments_1.finished_image_url')
  )
}

function injectMissingFinishedImage(transaction) {
  if (!transaction) return transaction
  if (Array.isArray(transaction.appointments)) {
    return {
      ...transaction,
      appointments: transaction.appointments.map((appointment) => ({
        ...appointment,
        finished_image_url: null,
      })),
    }
  }

  return {
    ...transaction,
    appointments: transaction.appointments
      ? { ...transaction.appointments, finished_image_url: null }
      : transaction.appointments,
  }
}

function extractBookingQuoteId(transaction) {
  const gatewayQuoteId = transaction?.gateway_response?.quote_id
  if (typeof gatewayQuoteId === 'string' && gatewayQuoteId.trim()) return gatewayQuoteId.trim()

  if (typeof transaction?.transaction_id !== 'string') return null
  const bookingMatch = transaction.transaction_id.match(/^booking-(.+)$/)
  return bookingMatch?.[1] || null
}

async function attachBookingQuoteDetails(transactions = []) {
  const quoteIds = [...new Set(transactions.map(extractBookingQuoteId).filter(Boolean))]
  if (quoteIds.length === 0) return transactions

  const { data: quotes, error } = await supabase
    .from('quotes')
    .select(
      'id, client_id, artist_id, appointment_id, reference_image_url, preferred_date, status, design_description, placement, size, artists(name, specialty)'
    )
    .in('id', quoteIds)

  if (error) throw error

  const quoteMap = new Map((quotes || []).map((quote) => [quote.id, quote]))

  return transactions.map((transaction) => ({
    ...transaction,
    booking_quote: quoteMap.get(extractBookingQuoteId(transaction)) || null,
  }))
}

// ─── Create Transaction ───────────────────────────────────────────────────────
export async function createTransaction(transactionData) {
  const { data, error } = await supabase
    .from('transactions')
    .insert([transactionData])
    .select()
    .single()
  if (error) throw error
  return data
}

// ─── Get All Transactions (Manager) ──────────────────────────────────────────
export async function getAllTransactions(filters = {}) {
  let query = supabase
    .from('transactions')
    .select(MANAGER_TRANSACTION_SELECT_WITH_FINISHED)
    .order('created_at', { ascending: false })

  if (filters.payment_method) query = query.eq('payment_method', filters.payment_method)

  const { data, error } = await query
  if (error && isMissingFinishedImageColumn(error)) {
    let fallbackQuery = supabase
      .from('transactions')
      .select(MANAGER_TRANSACTION_SELECT_FALLBACK)
      .order('created_at', { ascending: false })

    if (filters.status) fallbackQuery = fallbackQuery.eq('status', filters.status)
    if (filters.payment_method) fallbackQuery = fallbackQuery.eq('payment_method', filters.payment_method)

    const { data: fallbackData, error: fallbackError } = await fallbackQuery
    if (fallbackError) throw fallbackError
    const enrichedData = await attachBookingQuoteDetails((fallbackData || []).map(injectMissingFinishedImage))
    return filters.status
      ? enrichedData.filter((row) => resolveTransactionBookingStatus(row) === filters.status)
      : enrichedData
  }

  if (error) throw error
  const enrichedData = await attachBookingQuoteDetails(data || [])
  return filters.status
    ? enrichedData.filter((row) => resolveTransactionBookingStatus(row) === filters.status)
    : enrichedData
}

// ─── Get Client Transactions ──────────────────────────────────────────────────
export async function getClientTransactions(clientId) {
  const { data, error } = await supabase
    .from('transactions')
    .select(CLIENT_TRANSACTION_SELECT_WITH_FINISHED)
    .eq('client_id', clientId)
    .order('created_at', { ascending: false })
  if (error && isMissingFinishedImageColumn(error)) {
    const { data: fallbackData, error: fallbackError } = await supabase
      .from('transactions')
      .select(CLIENT_TRANSACTION_SELECT_FALLBACK)
      .eq('client_id', clientId)
      .order('created_at', { ascending: false })
    if (fallbackError) throw fallbackError
    return attachBookingQuoteDetails((fallbackData || []).map(injectMissingFinishedImage))
  }
  if (error) throw error
  return attachBookingQuoteDetails(data || [])
}

// ─── Update Transaction Status (webhook callback) ─────────────────────────────
export async function updateTransactionStatus(transactionId, status) {
  const { data, error } = await supabase
    .from('transactions')
    .update({ status })
    .eq('transaction_id', transactionId)
    .select()
    .single()
  if (error) throw error
  return data
}

// ─── Record Final Payment ─────────────────────────────────────────────────────
export async function recordFinalPayment({ client_id, appointment_id, amount, payment_method }) {
  return createTransaction({
    client_id,
    appointment_id,
    amount,
    payment_method,
    status: PAYMENT_STATUS.FULLY_PAID,
  })
}

// ─── Revenue Report ───────────────────────────────────────────────────────────
export async function getRevenueByPeriod(startDate, endDate) {
  const { data, error } = await supabase
    .from('transactions')
    .select('amount, created_at, payment_method, status, gateway_response')
    .gte('created_at', startDate)
    .lte('created_at', endDate)
  if (error) throw error
  return (data || []).filter((row) =>
    [PAYMENT_STATUS.DEPOSIT_PAID, PAYMENT_STATUS.CONFIRMED, PAYMENT_STATUS.FULLY_PAID].includes(
      resolveTransactionBookingStatus(row)
    )
  )
}

export async function deleteTransaction(id) {
  const { data, error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', id)
    .select('id')
    .single()

  if (error) throw error
  return data
}

export async function confirmDepositPayment({
  quoteId,
  clientId,
  paymentMethod,
} = {}) {
  if (!quoteId || !clientId || !paymentMethod) {
    throw new Error('quoteId, clientId, and paymentMethod are required to confirm a deposit payment.')
  }

  const { data: quote, error: quoteError } = await supabase
    .from('quotes')
    .select(
      'id, client_id, artist_id, appointment_id, preferred_date, design_description, reference_image_url, placement, size, status, quoted_price, deposit_amount, artists(name, specialty)'
    )
    .eq('id', quoteId)
    .single()

  if (quoteError) throw quoteError
  if (!quote) throw new Error('Quote not found.')
  if (quote.client_id !== clientId) throw new Error('This quote does not belong to the current client.')
  if (quote.appointment_id) throw new Error('This quote already has a confirmed appointment.')
  if (!quote.artist_id) throw new Error('This quote is missing an assigned artist.')

  const allowedQuoteStatuses = ['quoted']
  if (!allowedQuoteStatuses.includes(quote.status)) {
    throw new Error('Only quoted requests can proceed to deposit payment.')
  }

  const { date, time } = parseDepositDateTime(quote)
  if (!date) {
    throw new Error('This quote is missing a preferred appointment date.')
  }

  const transactionKey = `booking-${quote.id}`
  const depositAmount = Number(quote.deposit_amount ?? 0)
  const totalPrice = Number(quote.quoted_price ?? 0)
  const remainingBalance = Math.max(0, totalPrice - depositAmount)

  const gatewayResponse = {
    source: 'client_deposit_payment',
    quote_id: quote.id,
    artist_id: quote.artist_id,
    placement: quote.placement || 'Not specified',
    size: quote.size || 'Not specified',
    preferred_date: date,
    preferred_time: time,
    reference_image_url: quote.reference_image_url || null,
    quoted_price: totalPrice,
    deposit_amount: depositAmount,
    remaining_balance: remainingBalance,
    selected_payment_method: paymentMethod,
    deposit_review_status: PAYMENT_STATUS.DEPOSIT_PAID,
  }

  const { data: existingTransaction, error: existingTransactionError } = await supabase
    .from('transactions')
    .select('id, appointment_id, status, transaction_id')
    .eq('transaction_id', transactionKey)
    .maybeSingle()

  if (existingTransactionError) throw existingTransactionError

  let transactionRecord

  if (existingTransaction) {
    const { data: updatedTransaction, error: updateTransactionError } = await supabase
      .from('transactions')
      .update({
        amount: depositAmount,
        payment_method: paymentMethod,
        status: PAYMENT_STATUS.DEPOSIT_PAID,
        gateway_response: gatewayResponse,
      })
      .eq('id', existingTransaction.id)
      .select()
      .single()

    if (updateTransactionError) {
      throw new Error(`Failed to update deposit transaction: ${updateTransactionError.message}`)
    }

    transactionRecord = updatedTransaction
  } else {
    const { data: createdTransaction, error: createTransactionError } = await supabase
      .from('transactions')
      .insert([
        {
          client_id: clientId,
          appointment_id: null,
          amount: depositAmount,
          payment_method: paymentMethod,
          status: PAYMENT_STATUS.DEPOSIT_PAID,
          transaction_id: transactionKey,
          gateway_response: gatewayResponse,
        },
      ])
      .select()
      .single()

    if (createTransactionError) {
      throw new Error(`Failed to record deposit transaction: ${createTransactionError.message}`)
    }

    transactionRecord = createdTransaction
  }

  let { data: updatedQuote, error: updatedQuoteError } = await supabase
    .from('quotes')
    .update({
      status: PAYMENT_STATUS.DEPOSIT_PAID,
      updated_at: new Date().toISOString(),
    })
    .eq('id', quote.id)
    .eq('client_id', clientId)
    .select('*, artists(name, specialty)')
    .single()

  if (updatedQuoteError && isQuoteStatusEnumValueError(updatedQuoteError, PAYMENT_STATUS.DEPOSIT_PAID)) {
    const legacyResult = await supabase
      .from('quotes')
      .update({
        status: 'accepted',
        updated_at: new Date().toISOString(),
      })
      .eq('id', quote.id)
      .eq('client_id', clientId)
      .select('*, artists(name, specialty)')
      .single()

    updatedQuote = legacyResult.data
    updatedQuoteError = legacyResult.error
  }

  if (updatedQuoteError) {
    throw new Error(`Deposit recorded, but failed to update quote status: ${updatedQuoteError.message}`)
  }

  return {
    transaction: {
      ...transactionRecord,
      amount: depositAmount,
      payment_method: paymentMethod,
      status: PAYMENT_STATUS.DEPOSIT_PAID,
      appointment_id: null,
      gateway_response: gatewayResponse,
    },
    appointment: null,
    quote: updatedQuote,
    summary: {
      artistName: normalizeRelationRecord(updatedQuote?.artists)?.name || 'Artist TBD',
      totalPrice,
      depositAmount,
      remainingBalance,
      date,
      time,
    },
  }
}

export async function markTransactionBookingStatus({
  transactionId,
  status,
  paymentMethod,
  finalAmount,
} = {}) {
  if (!transactionId || !status) {
    throw new Error('transactionId and status are required to update a transaction.')
  }

  const allowedStatuses = [
    PAYMENT_STATUS.DEPOSIT_PAID,
    PAYMENT_STATUS.CONFIRMED,
    PAYMENT_STATUS.FULLY_PAID,
    PAYMENT_STATUS.REFUNDED,
    'no_show',
  ]
  if (!allowedStatuses.includes(status)) {
    throw new Error(`Invalid transaction status "${status}".`)
  }

  const { data: existing, error: existingError } = await supabase
    .from('transactions')
    .select('id, appointment_id, gateway_response')
    .eq('id', transactionId)
    .single()

  if (existingError) throw existingError
  if (!existing) throw new Error('Transaction not found.')

  const nextGatewayResponse = {
    ...(existing.gateway_response || {}),
    booking_status: status,
    settled_at: new Date().toISOString(),
  }

  const nextValues = {
    status,
    gateway_response: nextGatewayResponse,
  }

  if (status === PAYMENT_STATUS.FULLY_PAID) {
    const normalizedFinalAmount = Number(finalAmount)
    if (!Number.isFinite(normalizedFinalAmount) || normalizedFinalAmount <= 0) {
      throw new Error('A valid final payment amount is required before marking the booking as fully paid.')
    }

    nextGatewayResponse.final_payment_amount = normalizedFinalAmount
    nextGatewayResponse.final_payment_recorded_at = new Date().toISOString()
  }

  if (paymentMethod) {
    nextValues.payment_method = paymentMethod
  }

  const { data: updated } = await updateTransactionRecordStatusCompat({
    transactionId,
    status,
    extraValues: nextValues,
  })

  if (existing.appointment_id) {
    if (status === PAYMENT_STATUS.FULLY_PAID) {
      await updateManagerAppointmentStatus({
        appointmentId: existing.appointment_id,
        status: APPOINTMENT_STATUS.COMPLETED,
      })
    }

    if (status === 'no_show') {
      await updateManagerAppointmentStatus({
        appointmentId: existing.appointment_id,
        status: APPOINTMENT_STATUS.NO_SHOW,
      })
    }
  }

  return updated
}
