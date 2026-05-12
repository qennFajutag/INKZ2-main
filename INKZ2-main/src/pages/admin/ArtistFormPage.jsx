import React from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createArtist, getArtistById, updateArtist } from '@services/supabase/artists.service'
import { uploadArtistProfileImage, uploadPortfolioImage } from '@services/supabase/storage.service'
import { ROUTES } from '@utils/constants'
import { withStorageImageWidth } from '@utils/artistImages'

const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_IMAGE_SIZE_MB = 8

function validateImageFile(file) {
  if (!file) return 'No image selected.'
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return 'Only JPG, PNG, WEBP, and GIF images are allowed.'
  }

  const maxBytes = MAX_IMAGE_SIZE_MB * 1024 * 1024
  if (file.size > maxBytes) {
    return `Image must be smaller than ${MAX_IMAGE_SIZE_MB}MB.`
  }

  return ''
}

export default function ArtistFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [submitting, setSubmitting] = React.useState(false)
  const [loading, setLoading] = React.useState(Boolean(id))
  const [uploadingProfile, setUploadingProfile] = React.useState(false)
  const [uploadingGallery, setUploadingGallery] = React.useState(false)
  const [error, setError] = React.useState('')
  const [form, setForm] = React.useState({
    name: '',
    specialty: '',
    bio: '',
    availability: true,
    schedule: '',
    avatar_url: '',
    gallery_images: [],
  })
  const [profilePreview, setProfilePreview] = React.useState('')

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const validatePayload = () => {
    if (!form.name.trim()) {
      return 'Artist name is required.'
    }

    let schedule = {}
    if (form.schedule.trim()) {
      try {
        schedule = JSON.parse(form.schedule)
      } catch {
        return 'Schedule must be valid JSON (example: {"monday":["10:00","13:00"]}).'
      }
    }

    const galleryImages = form.gallery_images.map((url) => url.trim()).filter(Boolean)

    return {
      name: form.name.trim(),
      specialty: form.specialty.trim() || null,
      bio: form.bio.trim() || null,
      availability: form.availability,
      schedule,
      avatar_url: form.avatar_url.trim() || null,
      gallery_images: galleryImages,
    }
  }

  React.useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError('')

    getArtistById(id)
      .then((artist) => {
        if (cancelled || !artist) return
        setForm({
          name: artist.name || '',
          specialty: artist.specialty || '',
          bio: artist.bio || '',
          availability: artist.availability !== false,
          schedule: artist.schedule ? JSON.stringify(artist.schedule, null, 2) : '',
          avatar_url: artist.avatar_url || '',
          gallery_images: Array.isArray(artist.gallery_images) ? artist.gallery_images : [],
        })
        setProfilePreview(artist.avatar_url || '')
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Failed to load artist.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [id])

  const handleProfileUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    const validationError = validateImageFile(file)
    if (validationError) {
      setError(validationError)
      event.target.value = ''
      return
    }

    setError('')
    setUploadingProfile(true)

    try {
      const uploadedUrl = await uploadArtistProfileImage(file, id || 'draft')
      setForm((prev) => ({ ...prev, avatar_url: uploadedUrl }))
      setProfilePreview(uploadedUrl)
    } catch (err) {
      setError(err?.message || 'Failed to upload profile image.')
    } finally {
      setUploadingProfile(false)
      event.target.value = ''
    }
  }

  const handleGalleryUpload = async (event) => {
    const files = Array.from(event.target.files || [])
    if (files.length === 0) return

    const invalidFile = files.find((file) => validateImageFile(file))
    if (invalidFile) {
      setError(validateImageFile(invalidFile))
      event.target.value = ''
      return
    }

    setError('')
    setUploadingGallery(true)

    try {
      const uploadedUrls = await Promise.all(
        files.map((file) => uploadPortfolioImage(file, id || 'draft'))
      )

      setForm((prev) => ({
        ...prev,
        gallery_images: [
          ...prev.gallery_images,
          ...uploadedUrls.filter((url) => url && !prev.gallery_images.includes(url)),
        ],
      }))
    } catch (err) {
      setError(err?.message || 'Failed to upload tattoo portfolio image.')
    } finally {
      setUploadingGallery(false)
      event.target.value = ''
    }
  }

  const handleRemoveGalleryImage = (urlToRemove) => {
    setForm((prev) => ({
      ...prev,
      gallery_images: prev.gallery_images.filter((url) => url !== urlToRemove),
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    const payload = validatePayload()
    if (typeof payload === 'string') {
      setError(payload)
      return
    }

    setSubmitting(true)
    try {
      if (id) {
        await updateArtist(id, payload)
      } else {
        await createArtist(payload)
      }
      navigate(ROUTES.ADMIN_ARTISTS)
    } catch (err) {
      setError(err?.message || 'Failed to save artist.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-4xl space-y-4">
        <div className="h-8 w-44 animate-pulse rounded-full bg-white/10" />
        <div className="h-5 w-80 animate-pulse rounded-full bg-white/5" />
        <div className="h-64 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
      </div>
    )
  }

  return (
    <div className="max-w-4xl">
      <h1 className="mb-2 text-2xl font-bold">{id ? 'Edit artist' : 'New artist'}</h1>
      <p className="mb-6 text-sm text-gray-400">
        Manage artist identity images separately from tattoo work uploads.
      </p>

      {error ? (
        <div className="mb-4 rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="ink-panel ink-panel-accent rounded-[28px] p-5 sm:p-6">
          <div className="mb-5">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#C1121F]">
              Tattoo Artist Profile Picture
            </p>
            <h2 className="mt-2 text-lg font-semibold text-white">Single identity image for artist cards and account display</h2>
            <p className="mt-2 text-sm text-white/58">
              This profile picture is used only for identity surfaces such as artist avatars, profile cards, and manager account views.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
            <div className="overflow-hidden rounded-[24px] border border-white/10 bg-[#111111]">
              <div className="aspect-[4/5] bg-[#161616]">
                {profilePreview ? (
                  <img
                    src={withStorageImageWidth(profilePreview)}
                    alt="Artist profile preview"
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center px-6 text-center text-xs uppercase tracking-[0.18em] text-white/35">
                    No profile image selected
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <label
                htmlFor="artist_profile_upload"
                className="flex min-h-[132px] cursor-pointer flex-col items-center justify-center rounded-[24px] border border-dashed border-white/12 bg-[#0F0F0F] px-5 py-6 text-center text-sm text-white/68 transition hover:border-[#C1121F]/45 hover:text-white"
              >
                <input
                  id="artist_profile_upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleProfileUpload}
                  className="hidden"
                />
                <span className="text-sm font-medium text-white">
                  {uploadingProfile ? 'Uploading profile image...' : 'Choose profile picture from device'}
                </span>
                <span className="mt-2 text-xs text-white/42">
                  One image only. JPG, PNG, WEBP, or GIF up to {MAX_IMAGE_SIZE_MB}MB.
                </span>
              </label>

              <div className="rounded-[20px] border border-white/8 bg-white/[0.02] px-4 py-4 text-sm text-white/55">
                Profile images stay separate from tattoo artwork uploads. Tattoo portfolio images below cannot replace this field.
              </div>

              {form.avatar_url ? (
                <button
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, avatar_url: '' }))
                    setProfilePreview('')
                  }}
                  className="text-sm font-medium text-red-400 transition hover:text-red-300"
                >
                  Remove profile picture
                </button>
              ) : null}
            </div>
          </div>
        </section>

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300" htmlFor="name">Name</label>
          <input
            id="name"
            name="name"
            value={form.name}
            onChange={handleChange}
            className="w-full rounded-lg border border-neutral-700 bg-black px-3 py-2 text-gray-100 focus:border-yellow-600 focus:outline-none"
            placeholder="Artist full name"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300" htmlFor="specialty">Specialty</label>
          <input
            id="specialty"
            name="specialty"
            value={form.specialty}
            onChange={handleChange}
            className="w-full rounded-lg border border-neutral-700 bg-black px-3 py-2 text-gray-100 focus:border-yellow-600 focus:outline-none"
            placeholder="e.g. Blackwork, Fine Line, Realism"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300" htmlFor="bio">Bio</label>
          <textarea
            id="bio"
            name="bio"
            value={form.bio}
            onChange={handleChange}
            rows={4}
            className="w-full rounded-lg border border-neutral-700 bg-black px-3 py-2 text-gray-100 focus:border-yellow-600 focus:outline-none"
            placeholder="Short artist profile shown on client pages"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300" htmlFor="schedule">Schedule (JSON)</label>
          <textarea
            id="schedule"
            name="schedule"
            value={form.schedule}
            onChange={handleChange}
            rows={3}
            className="w-full rounded-lg border border-neutral-700 bg-black px-3 py-2 font-mono text-sm text-gray-100 focus:border-yellow-600 focus:outline-none"
            placeholder='{"monday":["10:00","13:00"]}'
          />
        </div>

        <section className="ink-panel rounded-[28px] p-5 sm:p-6">
          <div className="mb-5">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#C1121F]">
              Tattoo Portfolio / Tattoo Work Images
            </p>
            <h2 className="mt-2 text-lg font-semibold text-white">Artwork gallery for tattoo previews and studio showcases</h2>
            <p className="mt-2 text-sm text-white/58">
              Upload multiple tattoo work images. These appear only in tattoo portfolio galleries, booking showcases, and related tattoo preview surfaces.
            </p>
          </div>

          <label
            htmlFor="gallery_image_upload"
            className="flex min-h-[132px] cursor-pointer flex-col items-center justify-center rounded-[24px] border border-dashed border-white/12 bg-[#0F0F0F] px-5 py-6 text-center text-sm text-white/68 transition hover:border-[#C1121F]/45 hover:text-white"
          >
            <input
              id="gallery_image_upload"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={handleGalleryUpload}
              className="hidden"
            />
            <span className="text-sm font-medium text-white">
              {uploadingGallery ? 'Uploading tattoo portfolio images...' : 'Choose tattoo work images from device'}
            </span>
            <span className="mt-2 text-xs text-white/42">
              Multiple images allowed. The system keeps portfolio images separate from the artist profile photo.
            </span>
          </label>

          {form.gallery_images.length > 0 ? (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {form.gallery_images.map((url) => (
                <article key={url} className="overflow-hidden rounded-[24px] border border-white/10 bg-[#111111]">
                  <div className="aspect-[4/3] bg-[#161616]">
                    <img
                      src={withStorageImageWidth(url)}
                      alt="Tattoo portfolio preview"
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="space-y-3 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-xs uppercase tracking-[0.16em] text-white/42">
                        Tattoo work image
                      </p>
                      <span className="rounded-full border border-[#C1121F]/30 bg-[#C1121F]/10 px-2.5 py-1 text-[11px] uppercase tracking-[0.14em] text-[#F5F5F5]">
                        Portfolio
                      </span>
                    </div>
                    <p className="truncate text-xs text-white/38">{url}</p>
                    <button
                      type="button"
                      onClick={() => handleRemoveGalleryImage(url)}
                      className="text-sm font-medium text-red-400 transition hover:text-red-300"
                    >
                      Remove photo
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-[24px] border border-dashed border-white/10 bg-[#111111] px-4 py-5 text-sm text-white/42">
              No tattoo portfolio images added yet.
            </div>
          )}
        </section>

        <label className="inline-flex items-center gap-2 text-sm text-gray-300">
          <input
            type="checkbox"
            name="availability"
            checked={form.availability}
            onChange={handleChange}
            className="h-4 w-4 rounded border-neutral-600 bg-black text-yellow-600"
          />
          Available for booking
        </label>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-yellow-600 px-4 py-2 font-semibold text-black hover:bg-yellow-500 disabled:opacity-60"
          >
            {submitting ? 'Saving...' : id ? 'Save artist' : 'Add artist'}
          </button>
          <Link to={ROUTES.ADMIN_ARTISTS} className="text-sm text-gray-400 hover:text-gray-200">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
