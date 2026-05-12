import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
}

function jsonResponse(payload: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: corsHeaders,
  })
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Method not allowed.' }, 405)
  }

  let payload: Record<string, unknown>

  try {
    payload = await req.json()
  } catch (_error) {
    return jsonResponse({ success: false, error: 'Invalid JSON payload.' }, 400)
  }

  const to = typeof payload.to === 'string' ? payload.to.trim() : ''
  const subject = typeof payload.subject === 'string' ? payload.subject.trim() : ''
  const html = typeof payload.html === 'string' ? payload.html : ''
  const text = typeof payload.text === 'string' ? payload.text : undefined

  if (!to || !subject || !html) {
    return jsonResponse(
      { success: false, error: 'Missing required fields: to, subject, html.' },
      400
    )
  }

  const resendApiKey = Deno.env.get('RESEND_API_KEY')?.trim()
  const emailFrom = Deno.env.get('EMAIL_FROM')?.trim()

  if (!resendApiKey) {
    console.error('send-email: RESEND_API_KEY is not configured')
    return jsonResponse(
      { success: false, error: 'Email service is not configured: RESEND_API_KEY missing.' },
      500
    )
  }

  if (!emailFrom) {
    console.error('send-email: EMAIL_FROM is not configured')
    return jsonResponse(
      { success: false, error: 'Email service is not configured: EMAIL_FROM missing.' },
      500
    )
  }

  console.info('send-email: sending approval email', { to, subject })

  try {
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: emailFrom,
        to: [to],
        subject,
        html,
        text,
      }),
    })

    const resendResult = await resendResponse.json()

    if (!resendResponse.ok) {
      console.error('send-email: provider rejected request', {
        status: resendResponse.status,
        body: resendResult,
      })
      return jsonResponse(
        {
          success: false,
          error: resendResult?.message || 'Email provider rejected the request.',
          provider_status: resendResponse.status,
          provider_response: resendResult,
        },
        500
      )
    }

    console.info('send-email: delivery accepted by provider', {
      to,
      id: resendResult?.id ?? null,
    })

    return jsonResponse({
      success: true,
      id: resendResult?.id ?? null,
      to,
      provider: 'resend',
      provider_response: resendResult,
    })
  } catch (error) {
    console.error('send-email: unexpected failure', error)
    return jsonResponse(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unexpected email delivery failure.',
      },
      500
    )
  }
})
