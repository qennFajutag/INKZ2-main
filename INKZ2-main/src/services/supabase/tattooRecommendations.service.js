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
