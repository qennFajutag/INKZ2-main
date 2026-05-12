import supabase from './client'

const DEFAULT_ARTIST_COLUMNS = '*'

export async function getArtists(options = {}) {
  const {
    columns = DEFAULT_ARTIST_COLUMNS,
    limit,
  } = options

  let query = supabase
    .from('artists')
    .select(columns)
    .order('name', { ascending: true })

  if (Number.isFinite(limit) && limit > 0) {
    query = query.limit(limit)
  }

  const { data, error } = await query
  if (error) throw error
  return data
}

export async function getArtistById(id, columns = DEFAULT_ARTIST_COLUMNS) {
  const { data, error } = await supabase
    .from('artists')
    .select(columns)
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

export async function createArtist(artistData) {
  const { data, error } = await supabase
    .from('artists')
    .insert([artistData])
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateArtist(id, updates) {
  const { data, error } = await supabase
    .from('artists')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteArtist(id) {
  const { error } = await supabase.from('artists').delete().eq('id', id)
  if (error) throw error
}

export async function updateArtistAvailability(id, schedule) {
  return updateArtist(id, { schedule })
}

export async function addGalleryImage(artistId, imageUrl) {
  const artist = await getArtistById(artistId)
  const updatedGallery = [...(artist.gallery_images || []), imageUrl]
  return updateArtist(artistId, { gallery_images: updatedGallery })
}

export async function removeGalleryImage(artistId, imageUrl) {
  const artist = await getArtistById(artistId)
  const updatedGallery = (artist.gallery_images || []).filter((url) => url !== imageUrl)
  return updateArtist(artistId, { gallery_images: updatedGallery })
}
