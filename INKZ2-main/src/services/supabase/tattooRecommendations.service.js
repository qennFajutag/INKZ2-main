import supabase from './client'

export const RECOMMENDATION_CATEGORIES = [
  'Minimalist',
  'Small',
  'Medium',
  'Large',
  'Sleeve/Full',
]

export async function getTattooRecommendations() {
  const { data, error } = await supabase
    .from('tattoo_recommendations')
    .select('id, category, image_url, sort_order, created_at')
    .order('category', { ascending: true })
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) {
    if (typeof error.message === 'string' && /relation .*tattoo_recommendations.* does not exist/i.test(error.message)) {
      return []
    }
    throw error
  }

  return data || []
}

export function subscribeToTattooRecommendations(onChange, onError) {
  let isActive = true
  let refreshInFlight = false
  let refreshQueued = false

  const refreshRecommendations = async () => {
    if (!isActive) return

    if (refreshInFlight) {
      refreshQueued = true
      return
    }

    refreshInFlight = true

    try {
      const data = await getTattooRecommendations()
      if (isActive) {
        onChange?.(data)
      }
    } catch (error) {
      if (isActive) {
        onError?.(error)
      }
    } finally {
      refreshInFlight = false

      if (refreshQueued) {
        refreshQueued = false
        void refreshRecommendations()
      }
    }
  }

  const channel = supabase
    .channel('tattoo-recommendations-sync')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'tattoo_recommendations' },
      () => {
        void refreshRecommendations()
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        void refreshRecommendations()
      }

      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        onError?.(new Error(`Tattoo recommendations realtime subscription failed: ${status}`))
      }
    })

  return () => {
    isActive = false
    supabase.removeChannel(channel)
  }
}

export async function createTattooRecommendation(payload) {
  const { data, error } = await supabase
    .from('tattoo_recommendations')
    .insert([payload])
    .select()
    .single()

  if (error) throw error
  return data
}

export async function updateTattooRecommendation(id, updates) {
  const { data, error } = await supabase
    .from('tattoo_recommendations')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deleteTattooRecommendation(id) {
  const { error } = await supabase
    .from('tattoo_recommendations')
    .delete()
    .eq('id', id)

  if (error) throw error
}

export function groupRecommendationsByCategory(recommendations = []) {
  return RECOMMENDATION_CATEGORIES.reduce((acc, category) => {
    acc[category] = recommendations.filter((entry) => entry.category === category)
    return acc
  }, {})
}
