// supabase/functions/ai-chatbot/index.ts
// AI-powered FAQ chatbot using OpenAI Chat Completions
// Retrieves FAQ context from Supabase and answers client questions

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
)

serve(async (req) => {
  const { message, history = [] } = await req.json()

  if (!message) {
    return new Response(JSON.stringify({ error: 'Message is required' }), { status: 400 })
  }

  // ── 1. Fetch FAQ knowledge base from Supabase ─────────────────────────────
  const { data: faqs } = await supabase
    .from('faq')
    .select('question, answer')
    .limit(30)

  const faqContext = (faqs || [])
    .map((f) => `Q: ${f.question}\nA: ${f.answer}`)
    .join('\n\n')

  // ── 2. Build system prompt ─────────────────────────────────────────────────
  const systemPrompt = `You are the friendly customer service assistant for Inkzomia Tattoo Studio.
You help potential clients with questions about booking, pricing, aftercare, and the studio.
Only answer questions related to Inkzomia. For anything outside your knowledge, say:
"Please contact us directly at Inkzomia for more details."

Here is our FAQ knowledge base:
${faqContext}

Always be warm, helpful, and professional. Keep answers concise.`

  // ── 3. Call OpenAI ────────────────────────────────────────────────────────
  const openAiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        ...history,
        { role: 'user', content: message },
      ],
      max_tokens: 500,
      temperature: 0.5,
    }),
  })

  const result = await openAiResponse.json()

  if (!openAiResponse.ok) {
    console.error('OpenAI error:', result)
    return new Response(JSON.stringify({ error: 'AI service unavailable' }), { status: 500 })
  }

  const reply = result.choices[0].message.content

  return new Response(JSON.stringify({ reply }), { status: 200 })
})
