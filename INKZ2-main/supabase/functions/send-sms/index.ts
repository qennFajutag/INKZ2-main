// supabase/functions/send-sms/index.ts
// Sends SMS via Twilio API

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

serve(async (req) => {
  const { to, message } = await req.json()

  if (!to || !message) {
    return new Response(JSON.stringify({ error: 'Missing to or message' }), { status: 400 })
  }

  const accountSid = Deno.env.get('TWILIO_ACCOUNT_SID')!
  const authToken  = Deno.env.get('TWILIO_AUTH_TOKEN')!
  const fromNumber = Deno.env.get('TWILIO_PHONE_NUMBER')!

  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
    {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + btoa(`${accountSid}:${authToken}`),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: to, From: fromNumber, Body: message }),
    }
  )

  const result = await response.json()

  if (!response.ok) {
    console.error('Twilio error:', result)
    return new Response(JSON.stringify({ error: result }), { status: 500 })
  }

  return new Response(JSON.stringify({ sid: result.sid }), { status: 200 })
})
