// supabase/functions/expire-quotes/index.ts
// Scheduled Edge Function: runs every hour
// Marks quotes as 'expired' if their expires_at has passed and status is still 'quoted'

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
)

serve(async () => {
  const now = new Date().toISOString()

  // Expire overdue quotes
  const { data: expired, error: expireError } = await supabase
    .from('quotes')
    .update({ status: 'expired' })
    .eq('status', 'quoted')
    .lt('expires_at', now)
    .select('id, client_id, clients(email, name)')

  if (expireError) {
    console.error('Expire error:', expireError)
    return new Response(JSON.stringify({ error: expireError.message }), { status: 500 })
  }

  // Send expiry notifications to affected clients
  await Promise.allSettled(
    (expired || []).map(async (quote) => {
      await supabase.functions.invoke('send-email', {
        body: {
          to: quote.clients?.email,
          subject: 'Your Inkzomia Quote Has Expired',
          html: `<p>Hi ${quote.clients?.name},</p>
                 <p>Your tattoo quote has expired. Please submit a new inquiry if you're still interested.</p>
                 <p>— Inkzomia Connect</p>`
        }
      })
    })
  )

  // Send 24-hour expiry reminder for quotes expiring soon
  const in24hrs = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()

  const { data: expiringSoon } = await supabase
    .from('quotes')
    .select('id, client_id, clients(email, name, phone)')
    .eq('status', 'quoted')
    .gt('expires_at', now)
    .lt('expires_at', in24hrs)

  await Promise.allSettled(
    (expiringSoon || []).map(async (quote) => {
      await supabase.functions.invoke('send-sms', {
        body: {
          to: quote.clients?.phone,
          message: `Hi ${quote.clients?.name}, your Inkzomia tattoo quote expires in 24 hours. Log in to accept or decline: ${Deno.env.get('APP_URL')}/quotes`
        }
      })
    })
  )

  console.log(`Expired: ${expired?.length ?? 0} | Reminded: ${expiringSoon?.length ?? 0}`)
  return new Response(
    JSON.stringify({ expired: expired?.length ?? 0, reminded: expiringSoon?.length ?? 0 }),
    { status: 200 }
  )
})
