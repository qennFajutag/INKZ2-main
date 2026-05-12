import React from 'react'
import { Link, useParams } from 'react-router-dom'
import { getArtistById } from '@services/supabase/artists.service'
import { ROUTES } from '@utils/constants'
import FadeImage from '@components/common/FadeImage'
import {
  getArtistPortfolioImages,
  getArtistProfileImage,
  withStorageImageWidth,
} from '@utils/artistImages'

function getArtistImages(artist) {
  return {
    profile: getArtistProfileImage(artist, ''),
    portfolio: getArtistPortfolioImages(artist),
  }
}

export default function ArtistDetailPage() {
  const { id } = useParams()
  const [artist, setArtist] = React.useState(null)

  React.useEffect(() => {
    if (!id) return
    let c = false
    getArtistById(id)
      .then((d) => {
        if (!c) setArtist(d)
      })
      .catch(() => {
        if (!c) setArtist(null)
      })
    return () => {
      c = true
    }
  }, [id])

  if (!artist) {
    return <p className="text-gray-500">Loading or not found...</p>
  }

  const imageSet = getArtistImages(artist)
  const galleryImages = imageSet.portfolio
  const heroImage = imageSet.profile || galleryImages[0] || ''

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111]">
        <div className="aspect-[16/9] bg-[#1a1a1a]">
          {heroImage ? (
            <FadeImage
              src={heroImage}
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
          <h1 className="text-2xl font-bold text-white">{artist.name}</h1>
          <p className="mt-2 text-gray-400">{artist.specialty || 'Tattoo Artist'}</p>
          {artist.bio ? (
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-white/70">{artist.bio}</p>
          ) : null}
        </div>
      </div>

      {galleryImages.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-white">Artist Gallery</h2>
              <p className="mt-1 text-sm text-white/55">
                All uploaded work for {artist.name} appears here only.
              </p>
            </div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/40">
              {galleryImages.length} image{galleryImages.length === 1 ? '' : 's'}
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {galleryImages.map((image, index) => (
              <div key={image} className="overflow-hidden rounded-xl border border-white/10 bg-[#111]">
                <div className="aspect-[4/3] bg-[#1a1a1a]">
                  <img
                    src={withStorageImageWidth(image)}
                    alt={`${artist.name} tattoo gallery ${index + 1}`}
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

      <Link
        to={`${ROUTES.INQUIRY}/${artist.id}`}
        className="inline-block text-yellow-600 hover:text-yellow-500"
      >
        Request a quote {'->'}
      </Link>
    </div>
  )
}
