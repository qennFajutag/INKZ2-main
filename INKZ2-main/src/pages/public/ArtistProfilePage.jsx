import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getArtistById } from '@services/supabase/artists.service'
import FadeImage from '@components/common/FadeImage'
import {
  getArtistPortfolioImages,
  getArtistProfileImage,
  withStorageImageWidth,
} from '@utils/artistImages'

function getArtistImage(artist) {
  return getArtistProfileImage(artist, '')
}

export default function ArtistProfilePage() {
  const { id } = useParams()
  const [artist, setArtist] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!id) {
      setLoading(false)
      setError('Missing artist id')
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        const data = await getArtistById(id)
        if (!cancelled) setArtist(data)
      } catch (e) {
        if (!cancelled) setError(e?.message ?? 'Could not load artist')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [id])

  if (loading) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center text-gray-400">
        Loading profile...
      </div>
    )
  }

  if (error || !artist) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-red-400 mb-6">{error || 'Artist not found.'}</p>
        <Link to="/artists" className="text-yellow-600 hover:text-yellow-500 font-medium">
          {'<-'} Back to artists
        </Link>
      </div>
    )
  }

  const heroImage = getArtistImage(artist)
  const galleryImages = getArtistPortfolioImages(artist)

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <Link to="/artists" className="text-sm text-yellow-600 hover:text-yellow-500 mb-8 inline-block">
        {'<-'} All artists
      </Link>

      <div className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900/50">
        <div className="aspect-[16/9] bg-neutral-950">
          {heroImage ? (
            <FadeImage
              src={heroImage}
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
          <h1 className="mt-2 text-3xl font-bold text-gray-100">{artist.name}</h1>
          {artist.specialty ? (
            <p className="mt-2 text-yellow-600/90">{artist.specialty}</p>
          ) : null}
          {artist.bio ? (
            <p className="mt-6 whitespace-pre-wrap leading-relaxed text-gray-400">{artist.bio}</p>
          ) : (
            <p className="mt-6 text-gray-500">No bio yet.</p>
          )}
        </div>
      </div>

      {galleryImages.length > 1 ? (
        <section className="mt-8">
          <h2 className="mb-4 text-xl font-semibold text-gray-100">Latest work</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {galleryImages.map((image) => (
              <div key={image} className="overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900/50">
                <div className="aspect-[4/3] bg-neutral-950">
                  <img
                    src={withStorageImageWidth(image)}
                    alt={`${artist.name} tattoo gallery`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                  
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
