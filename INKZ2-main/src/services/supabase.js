import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || typeof supabaseUrl !== 'string' || supabaseUrl.trim() === '') {
  throw new Error(
    '[Inkzomia] Missing VITE_SUPABASE_URL. Add it to .env and restart the dev server.'
  )
}

if (!supabaseAnonKey || typeof supabaseAnonKey !== 'string' || supabaseAnonKey.trim() === '') {
  throw new Error(
    '[Inkzomia] Missing VITE_SUPABASE_ANON_KEY. Add it to .env and restart the dev server.'
  )
}

const supabase = createClient(supabaseUrl.trim(), supabaseAnonKey.trim(), {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
})

export { supabase }
export default supabase
