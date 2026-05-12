import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getArtists } from '@services/supabase/artists.service'
import FadeImage from '@components/common/FadeImage'
import { getArtistProfileImage } from '@utils/artistImages'

const ARTIST_LIST_COLUMNS =
  'id, name, specialty, avatar_url, created_at, updated_at'

function getArtistImage(artist) {
  return getArtistProfileImage(artist, '')
}

export default function ArtistsPage() {
  const [artists, setArtists] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const data = await getArtists({ columns: ARTIST_LIST_COLUMNS })
        if (!cancelled) setArtists(data ?? [])
      } catch (e) {
        if (!cancelled) setError(e?.message ?? 'Could not load artists')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center text-gray-400">
        Loading artists...
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center text-red-400">
        {error}
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-100 mb-2">Artists</h1>
      <p className="text-gray-400 mb-10">Browse our team and view profiles.</p>

      {artists.length === 0 ? (
        <p className="text-gray-500">No artists listed yet.</p>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {artists.map((artist) => {
            const image = getArtistImage(artist)

            return (
              <li key={artist.id}>
                <Link
                  to={`/artists/${artist.id}`}
                  className="block overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900/50 transition hover:border-yellow-600/50"
                >
                  <div className="aspect-[4/3] bg-neutral-950">
                    {image ? (
                      <FadeImage
                        src={image}
                        alt={`${artist.name} profile`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs uppercase tracking-[0.18em] text-gray-500">
                        No image yet
                      </div>
                    )}
                  </div>
                  <div className="p-6">
                    <h2 className="text-lg font-semibold text-gray-100">{artist.name}</h2>
                    {artist.specialty ? (
                      <p className="mt-1 text-sm text-yellow-600/90">{artist.specialty}</p>
                    ) : null}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
