import supabase from './client'

// ─── Register Client (BR-6: Only "client" and "manager" roles allowed) ──────
export async function registerClient({ email, password, name, phone, role = 'client' }) {
  // Enforce BR-6: Only "client" and "manager" roles are valid
  const validRoles = ['client', 'manager']
  if (!validRoles.includes(role)) {
    return {
      user: null,
      error: {
        message: `Invalid role "${role}". Only "client" and "manager" roles are allowed.`,
        status: 400,
      },
    }
  }

  // Validate required fields
  if (!email || !password || !name || !phone) {
    return {
      user: null,
      error: {
        message: 'Missing required fields: email, password, name, and phone are required.',
        status: 400,
      },
    }
  }

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
          phone,
          role, // Store role in user_metadata
        },
      },
    })

    if (error) {
      return { user: null, error }
    }

    return { user: data.user, error: null }
  } catch (err) {
    return {
      user: null,
      error: {
        message: err.message || 'Registration failed',
        status: 500,
      },
    }
  }
}

// ─── Sign Up (BR-6: role stored in user_metadata) ─────────────────────────────
export async function signUp({ email, password, name, phone, role = 'client' }) {
  const validRoles = ['client', 'manager']
  if (!validRoles.includes(role)) {
    throw new Error(`Invalid role. Use ${validRoles.join(' or ')}.`)
  }
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name, phone, role },
    },
  })
  if (error) throw error
  return data
}

// ─── Ensure public.clients row exists (id = auth user id). Safe to call on every session. ──
export async function ensureClientProfileRow(user) {
  if (!user?.id) return { error: null }
  if (getUserRole(user) === 'manager') return { error: null }

  const { error } = await supabase.from('clients').upsert(
    {
      id: user.id,
      name: user.user_metadata?.name || user.email?.split('@')[0] || 'Client',
      email: user.email ?? '',
      phone: user.user_metadata?.phone ?? null,
    },
    { onConflict: 'id' }
  )
  return { error }
}

export async function getClientProfile(userId) {
  if (!userId) throw new Error('Missing client id.')

  const { data, error } = await supabase
    .from('clients')
    .select('id, name, email, phone')
    .eq('id', userId)
    .single()

  if (error) throw error
  return data
}

export async function saveClientProfile({ userId, name, phone, email }) {
  if (!userId) throw new Error('Missing client id.')
  if (!name?.trim()) throw new Error('Full name is required.')

  const normalizedName = name.trim()
  const normalizedPhone = phone?.trim() || null
  const normalizedEmail = email?.trim() || ''

  const { error: profileError } = await supabase
    .from('clients')
    .upsert(
      {
        id: userId,
        name: normalizedName,
        email: normalizedEmail,
        phone: normalizedPhone,
      },
      { onConflict: 'id' }
    )

  if (profileError) throw profileError

  const { data, error: authError } = await supabase.auth.updateUser({
    data: {
      name: normalizedName,
      phone: normalizedPhone,
    },
  })

  if (authError) throw authError
  return data
}

// ─── Log In ──────────────────────────────────────────────────────────────────
export async function signIn({ email, password }) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

// ─── Log In / Sign Up with Google (OAuth) ────────────────────────────────────
export async function signInWithGoogle({ redirectTo } = {}) {
  const fallbackRedirectTo = import.meta.env.VITE_APP_URL
  const finalRedirectTo = (redirectTo || fallbackRedirectTo || '').toString().trim()

  if (!finalRedirectTo) {
    throw new Error('Missing redirect URL. Set VITE_APP_URL in .env or pass redirectTo.')
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: finalRedirectTo,
    },
  })

  if (error) {
    const msg =
      error?.message ||
      error?.msg ||
      error?.error_description ||
      error?.details ||
      'Google sign-in failed for an unknown reason.'
    throw new Error(msg)
  }
  return data
}

// ─── Log Out ─────────────────────────────────────────────────────────────────
export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

// ─── Get Current Session ─────────────────────────────────────────────────────
export async function getSession() {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return data.session
}

// ─── Get Current User ────────────────────────────────────────────────────────
export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  return data.user
}

// ─── Get User Role ───────────────────────────────────────────────────────────
export function getUserRole(user) {
  return user?.user_metadata?.role ?? null
}

// ─── Update Profile ──────────────────────────────────────────────────────────
export async function updateProfile(updates) {
  const { data, error } = await supabase.auth.updateUser({ data: updates })
  if (error) throw error
  return data
}

// ─── Reset Password ──────────────────────────────────────────────────────────
export async function resetPassword(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${import.meta.env.VITE_APP_URL}/reset-password`,
  })
  if (error) throw error
}
