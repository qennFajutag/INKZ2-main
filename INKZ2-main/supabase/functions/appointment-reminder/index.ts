// supabase/functions/appointment-reminder/index.ts
// Scheduled Edge Function: runs every hour via pg_cron or Supabase scheduler
// Sends SMS + email reminders 24 hours before scheduled appointments

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
)

serve(async () => {
  const now = new Date()
  const windowStart = new Date(now.getTime() + 23 * 60 * 60 * 1000)  // 23 hrs from now
  const windowEnd   = new Date(now.getTime() + 25 * 60 * 60 * 1000)  // 25 hrs from now

  // Fetch appointments in the 24-hour reminder window
  const { data: appointments, error } = await supabase
    .from('appointments')
    .select('*, clients(name, email, phone), artists(name)')
    .eq('status', 'scheduled')
    .gte('date', windowStart.toISOString().split('T')[0])
    .lte('date', windowEnd.toISOString().split('T')[0])

  if (error) {
    console.error('Error fetching appointments:', error)
    return new Response(JSON.stringify({ error: error.message }), { status: 500 })
  }

  const results = await Promise.allSettled(
    appointments.map(async (appt) => {
      const message = 
        `Hi ${appt.clients.name}! Reminder: Your tattoo appointment with ${appt.artists.name} ` +
        `is scheduled on ${appt.date} at ${appt.time}. ` +
        `Studio: ${Deno.env.get('STUDIO_ADDRESS')}. See you there! — Inkzomia`

      // Trigger send-sms function
      await supabase.functions.invoke('send-sms', {
        body: { to: appt.clients.phone, message }
      })

      // Trigger send-email function
      await supabase.functions.invoke('send-email', {
        body: {
          to: appt.clients.email,
          subject: 'Appointment Reminder — Inkzomia Tattoo Studio',
          html: `<h2>Hi ${appt.clients.name},</h2>
                 <p>This is a reminder for your upcoming appointment:</p>
                 <ul>
                   <li><strong>Artist:</strong> ${appt.artists.name}</li>
                   <li><strong>Date:</strong> ${appt.date}</li>
                   <li><strong>Time:</strong> ${appt.time}</li>
                   <li><strong>Studio:</strong> ${Deno.env.get('STUDIO_ADDRESS')}</li>
                 </ul>
                 <p>We look forward to seeing you!</p>`
        }
      })
    })
  )

  const sent = results.filter(r => r.status === 'fulfilled').length
  const failed = results.filter(r => r.status === 'rejected').length

  console.log(`Reminders sent: ${sent} / Failed: ${failed}`)
  return new Response(JSON.stringify({ sent, failed }), { status: 200 })
})
