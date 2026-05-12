import { useState, useEffect } from 'react'
import { submitInquiry, getClientQuotes, getQuoteById, acceptQuote, declineQuote } from '@services/supabase/quotes.service'
import { useAuthContext } from '@context/AuthContext'
import toast from 'react-hot-toast'

// ─── Hook: Submit and manage inquiries ───────────────────────────────────────
export function useInquiry() {
  const { user } = useAuthContext()
  const [submitting, setSubmitting] = useState(false)

  const submitDesignInquiry = async (formData) => {
    setSubmitting(true)
    try {
      const quote = await submitInquiry({ ...formData, client_id: user.id })
      toast.success('Inquiry submitted! We\'ll review and send you a quote soon.')
      return quote
    } catch (err) {
      toast.error(err.message || 'Failed to submit inquiry.')
      throw err
    } finally {
      setSubmitting(false)
    }
  }

  return { submitDesignInquiry, submitting }
}

// ─── Hook: Manage client quotes ───────────────────────────────────────────────
export function useQuote() {
  const { user } = useAuthContext()
  const [quotes, setQuotes] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    fetchQuotes()
  }, [user])

  const fetchQuotes = async () => {
    setLoading(true)
    try {
      const data = await getClientQuotes(user.id)
      setQuotes(data)
    } catch (err) {
      toast.error('Could not load quotes.')
    } finally {
      setLoading(false)
    }
  }

  const accept = async (id) => {
    try {
      await acceptQuote(id)
      toast.success('Quote acknowledged. Proceed to pay your deposit.')
      fetchQuotes()
      return true
    } catch (err) {
      toast.error(err.message || 'Failed to accept quote.')
      return false
    }
  }

  const decline = async (id) => {
    try {
      await declineQuote(id)
      toast.success('Quote declined.')
      fetchQuotes()
    } catch (err) {
      toast.error(err.message || 'Failed to decline quote.')
    }
  }

  return { quotes, loading, accept, decline, refetch: fetchQuotes }
}
