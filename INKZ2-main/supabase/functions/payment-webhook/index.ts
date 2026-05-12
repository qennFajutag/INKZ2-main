// supabase/functions/payment-webhook/index.ts
// Receives payment gateway callbacks from Dragonpay / GCash
// Verifies signature, updates transaction, creates appointment if deposit paid

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { createHmac } from 'https://deno.land/std@0.168.0/node/crypto.ts'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
)

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  const body = await req.json()
  const { txnid, status, amount, gateway, signature, quote_id } = body

  // ── 1. Verify Dragonpay signature ─────────────────────────────────────────
  const secret = Deno.env.get('DRAGONPAY_SECRET_KEY')!
  const expected = createHmac('sha1', secret)
    .update(`${txnid}:${status}:${amount}`)
    .digest('hex')

  if (signature && signature !== expected) {
    console.warn('Invalid webhook signature')
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
  }

  // ── 2. Update transaction status ──────────────────────────────────────────
  const paymentStatus = status === 'S' ? 'deposit_paid' : 'failed'
  const { error: txError } = await supabase
    .from('transactions')
    .update({ status: paymentStatus, gateway_response: body })
    .eq('transaction_id', txnid)

  if (txError) {
    console.error('Transaction update error:', txError)
    return new Response(JSON.stringify({ error: txError.message }), { status: 500 })
  }

  // ── 3. On successful deposit, create appointment ──────────────────────────
  if (paymentStatus === 'deposit_paid' && quote_id) {
    const { data: quote } = await supabase
      .from('quotes')
      .select('*, clients(name, email, phone), artists(name)')
      .eq('id', quote_id)
      .single()

    if (quote) {
      // Create the appointment
      const { data: appt } = await supabase
        .from('appointments')
        .insert([{
          client_id:  quote.client_id,
          artist_id:  quote.artist_id,
          date:       quote.preferred_date,
          time:       '10:00',   // Default; manager can adjust
          status:     'scheduled',
        }])
        .select()
        .single()

      // Link appointment back to quote
      if (appt) {
        await supabase
          .from('quotes')
          .update({ appointment_id: appt.id })
          .eq('id', quote_id)
      }

      // Send confirmation notifications
      await supabase.functions.invoke('send-sms', {
        body: {
          to: quote.clients?.phone,
          message: `Booking Confirmed! Your appointment with ${quote.artists?.name} is set. Details are in your Inkzomia dashboard.`
        }
      })

      await supabase.functions.invoke('send-email', {
        body: {
          to: quote.clients?.email,
          subject: 'Booking Confirmed — Inkzomia Tattoo Studio',
          html: `<h2>Booking Confirmed!</h2>
                 <p>Hi ${quote.clients?.name}, your appointment with <strong>${quote.artists?.name}</strong> has been confirmed.</p>
                 <p>Deposit paid: ₱${quote.deposit_amount}</p>
                 <p>Remaining balance: ₱${(quote.quoted_price - quote.deposit_amount).toFixed(2)} (payable at studio)</p>`
        }
      })
    }
  }

  return new Response(JSON.stringify({ received: true }), { status: 200 })
})
