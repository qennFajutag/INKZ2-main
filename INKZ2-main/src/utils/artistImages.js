export function withImageVersion(url, version) {
  if (!url || typeof url !== 'string') return ''

  const trimmed = url.trim()
  if (!trimmed) return ''

  const token = encodeURIComponent(version || 'static')
  const separator = trimmed.includes('?') ? '&' : '?'
  return `${trimmed}${separator}v=${token}`
}

function appendQueryParam(url, key, value) {
  if (!url || typeof url !== 'string') return ''

  const trimmed = url.trim()
  if (!trimmed) return ''

  const encodedKey = encodeURIComponent(key)
  const encodedValue = encodeURIComponent(value)
  const pattern = new RegExp(`([?&])${encodedKey}=`)

  if (pattern.test(trimmed)) {
    return trimmed.replace(
      new RegExp(`([?&])${encodedKey}=[^&]*`),
      `$1${encodedKey}=${encodedValue}`
    )
  }

  const separator = trimmed.includes('?') ? '&' : '?'
  return `${trimmed}${separator}${encodedKey}=${encodedValue}`
}

export function withStorageImageWidth(url, width = 400) {
  if (!url || typeof url !== 'string') return ''

  const trimmed = url.trim()
  if (!trimmed) return ''

  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/') ||
    !trimmed.includes('/storage/v1/object/public/')
  ) {
    return trimmed
  }

  return appendQueryParam(trimmed, 'width', width)
}

export function getArtistImageVersion(artist) {
  return artist?.updated_at || artist?.created_at || artist?.id || Date.now().toString()
}

export function getArtistProfileImage(artist, fallback = '') {
  if (typeof artist?.avatar_url === 'string' && artist.avatar_url.trim()) {
    return withImageVersion(withStorageImageWidth(artist.avatar_url), getArtistImageVersion(artist))
  }

  return fallback
}

export function getArtistPortfolioImages(artist) {
  if (!Array.isArray(artist?.gallery_images)) return []

  const version = getArtistImageVersion(artist)
  return [...new Set(
    artist.gallery_images
      .filter((image) => typeof image === 'string' && image.trim())
      .map((image) => withImageVersion(withStorageImageWidth(image), version))
  )]
}
