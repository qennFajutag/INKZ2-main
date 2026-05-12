import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Sparkles } from 'lucide-react'
import { getArtists } from '@services/supabase/artists.service'
import FadeImage from '@components/common/FadeImage'
import { getArtistPortfolioImages, getArtistProfileImage } from '@utils/artistImages'

const ARTIST_CARD_COLUMNS =
  'id, name, specialty, availability, avatar_url, gallery_images, created_at, updated_at'

function getArtistImages(artist) {
  return {
    profile: getArtistProfileImage(artist, ''),
    portfolio: getArtistPortfolioImages(artist),
  }
}

export default function BrowseArtistsPage() {
  const [artists, setArtists] = React.useState([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')

  const loadArtists = React.useCallback(() => {
    let c = false
    setLoading(true)
    setError('')

    getArtists({ columns: ARTIST_CARD_COLUMNS })
      .then((d) => {
        if (c) return
        setArtists(d ?? [])
      })
      .catch((e) => {
        if (c) return
        setError(e?.message || 'Failed to load artists.')
      })
      .finally(() => {
        if (!c) setLoading(false)
      })

    return () => {
      c = true
    }
  }, [])

  React.useEffect(() => loadArtists(), [loadArtists])

  if (loading) {
    return (
      <div className="space-y-8">
        <div className="h-10 w-56 animate-pulse rounded-full bg-white/10" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-950/20 px-6 py-8">
        <h1 className="font-serif text-2xl text-red-200">Could not load artists</h1>
        <p className="mt-3 text-sm text-red-100/80">{error}</p>
        <button
          type="button"
          onClick={() => loadArtists()}
          className="mt-6 rounded-lg border border-[#C9A84C]/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#C9A84C] transition hover:bg-[#C9A84C]/10"
        >
          Try again
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-8 pb-12">
      <header className="border-b border-white/10 pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#C9A84C]/90">
          Inkzomia Artists
        </p>
        <h1 className="mt-2 font-serif text-3xl text-white">Browse Artists</h1>
        <p className="mt-2 text-sm text-white/60">
          Discover resident specialists and choose who brings your concept to life.
        </p>
      </header>

      {artists.length === 0 ? (
        <p className="rounded-xl border border-white/10 bg-[#111] p-4 text-sm text-white/60">
          No artists available yet.
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {artists.map((artist) => {
            const images = getArtistImages(artist)
            const previewImage = images.profile || images.portfolio[0] || ''

            return (
              <Link
                key={artist.id}
                to={`/browse/${artist.id}`}
                className="group overflow-hidden rounded-2xl border border-white/10 bg-[#111] transition hover:border-[#C9A84C]/40 hover:bg-[#121212]"
              >
                <div className="aspect-[4/3] bg-[#1a1a1a]">
                  {previewImage ? (
                    <FadeImage
                      src={previewImage}
                      alt={`${artist.name} profile`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs uppercase tracking-[0.18em] text-white/30">
                      No image yet
                    </div>
                  )}
                </div>

                <div className="p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-serif text-xl text-white">{artist.name}</h2>
                      <p className="mt-2 inline-flex rounded-full border border-[#C9A84C]/35 px-3 py-1 text-xs uppercase tracking-[0.12em] text-[#C9A84C]">
                        {artist.specialty || 'Tattoo Artist'}
                      </p>
                    </div>
                    <Sparkles className="h-5 w-5 text-[#C9A84C]/60 transition group-hover:text-[#C9A84C]" />
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 text-xs uppercase tracking-[0.12em] text-white/55">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          artist.availability === false ? 'bg-rose-400' : 'bg-emerald-400'
                        }`}
                      />
                      {artist.availability === false ? 'Unavailable' : 'Available'}
                    </div>
                    <span>
                      {images.portfolio.length} photo{images.portfolio.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <p className="mt-5 inline-flex items-center gap-2 text-sm text-[#C9A84C] transition group-hover:gap-3">
                    View gallery
                    <ArrowRight className="h-4 w-4" />
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
