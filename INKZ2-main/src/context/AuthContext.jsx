import React, { createContext, useContext, useEffect, useState } from 'react'
import supabase from '@services/supabase'
import { ensureClientProfileRow, getUserRole, updateProfile } from '@services/supabase/auth.service'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [role, setRole] = useState(null)  // 'client' | 'manager'
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const isOAuthCallbackInProgress = () => {
      const search = window.location.search || ''
      const hash = window.location.hash || ''
      return (
        search.includes('code=') ||
        search.includes('access_token=') ||
        search.includes('refresh_token=') ||
        hash.includes('access_token=') ||
        hash.includes('refresh_token=')
      )
    }

    const syncSession = async (session) => {
      const nextUser = session?.user ?? null
      setSession(session)
      setUser(nextUser)
      let resolvedRole = getUserRole(nextUser)
      setRole(resolvedRole)

      // OAuth users (e.g. Google) may not have role metadata yet.
      // Keep loading until role is resolved to avoid protected-route bounce.
      if (nextUser && !resolvedRole) {
        setLoading(true)
        try {
          // Pull fresh user first so we don't accidentally downgrade managers
          // when the local session payload is stale.
          const { data: freshUserData, error: freshUserError } = await supabase.auth.getUser()
          if (freshUserError) {
            throw freshUserError
          }

          resolvedRole = getUserRole(freshUserData?.user)

          if (!resolvedRole) {
            await updateProfile({ role: 'client' })
            resolvedRole = 'client'
          }

          setRole(resolvedRole)
        } catch (error) {
          console.error('Error setting default role:', error?.message || error)
          // Fallback to client role so the signed-in user can proceed.
          setRole('client')
          resolvedRole = 'client'
        }
      }

      if (nextUser && resolvedRole !== 'manager') {
        ensureClientProfileRow(nextUser).then(({ error }) => {
          if (error) console.error('Client profile sync:', error.message)
        })
      }

      setLoading(false)
    }

    // Initial session load
    try {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (!session && isOAuthCallbackInProgress()) {
          // During OAuth callback, session can be briefly unavailable.
          // Keep loading and retry once to prevent redirecting back to /login.
          setLoading(true)
          setTimeout(() => {
            supabase.auth.getSession()
              .then(({ data: { session: retrySession } }) => {
                syncSession(retrySession)
              })
              .catch((retryError) => {
                console.error('Error retrying session load:', retryError)
                setLoading(false)
              })
          }, 800)
          return
        }
        syncSession(session)
      }).catch((error) => {
        console.error('Error loading session:', error)
        setLoading(false)
      })

      // Subscribe to auth changes
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        syncSession(session)
      })

      return () => subscription?.unsubscribe()
    } catch (error) {
      console.error('Error in AuthContext:', error)
      setLoading(false)
    }
  }, [])

  const value = {
    user,
    role,
    session,
    loading,
    isClient: role === 'client',
    isManager: role === 'manager',
    isAuthenticated: !!user,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuthContext() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuthContext must be used within AuthProvider')
  return ctx
}
