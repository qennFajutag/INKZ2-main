import React from 'react'
import { Link } from 'react-router-dom'
import { getArtists } from '@services/supabase/artists.service'
import { uploadTattooRecommendationImage } from '@services/supabase/storage.service'
import {
  createTattooRecommendation,
  deleteTattooRecommendation,
  getTattooRecommendations,
  groupRecommendationsByCategory,
  RECOMMENDATION_CATEGORIES,
  updateTattooRecommendation,
} from '@services/supabase/tattooRecommendations.service'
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

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Failed to preview image file.'))
    reader.readAsDataURL(file)
  })
}

export default function ManageArtistsPage() {
  const [artists, setArtists] = React.useState([])
  const [recommendations, setRecommendations] = React.useState([])
  const [draftsByCategory, setDraftsByCategory] = React.useState({})
  const [loading, setLoading] = React.useState(true)
  const [recommendationsLoading, setRecommendationsLoading] = React.useState(true)
  const [savingCategory, setSavingCategory] = React.useState('')
  const [error, setError] = React.useState('')
  const [notice, setNotice] = React.useState('')

  const loadArtists = React.useCallback(() => {
    setLoading(true)
    getArtists()
      .then(setArtists)
      .catch(() => setArtists([]))
      .finally(() => setLoading(false))
  }, [])

  const loadRecommendations = React.useCallback(() => {
    setRecommendationsLoading(true)
    getTattooRecommendations()
      .then(setRecommendations)
      .catch((err) => {
        setRecommendations([])
        setError(err?.message || 'Failed to load tattoo recommendations.')
      })
      .finally(() => setRecommendationsLoading(false))
  }, [])

  React.useEffect(() => {
    loadArtists()
    loadRecommendations()
  }, [loadArtists, loadRecommendations])

  const groupedRecommendations = React.useMemo(
    () => groupRecommendationsByCategory(recommendations),
    [recommendations]
  )

  const appendDrafts = async (category, files, mode = 'new', targetId = '') => {
    const nextDrafts = await Promise.all(
      files.map(async (file) => ({
        localId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        category,
        file,
        previewUrl: await fileToDataUrl(file),
        mode,
        targetId,
      }))
    )

    setDraftsByCategory((prev) => ({
      ...prev,
      [category]: [...(prev[category] || []), ...nextDrafts],
    }))
  }

  const handleNewUpload = async (category, event) => {
    const files = Array.from(event.target.files || [])
    if (files.length === 0) return

    const invalid = files.find((file) => validateImageFile(file))
    if (invalid) {
      setError(validateImageFile(invalid))
      event.target.value = ''
      return
    }

    setError('')
    setNotice('')
    try {
      await appendDrafts(category, files, 'new')
    } catch (err) {
      setError(err?.message || 'Failed to prepare recommendation previews.')
    } finally {
      event.target.value = ''
    }
  }

  const handleReplaceUpload = async (category, recommendationId, event) => {
    const file = event.target.files?.[0]
    if (!file) return

    const validationError = validateImageFile(file)
    if (validationError) {
      setError(validationError)
      event.target.value = ''
      return
    }

    setError('')
    setNotice('')
    try {
      await appendDrafts(category, [file], 'replace', recommendationId)
    } catch (err) {
      setError(err?.message || 'Failed to prepare replacement preview.')
    } finally {
      event.target.value = ''
    }
  }

  const removeDraft = (category, localId) => {
    setDraftsByCategory((prev) => ({
      ...prev,
      [category]: (prev[category] || []).filter((draft) => draft.localId !== localId),
    }))
  }

  const clearCategoryDrafts = (category) => {
    setDraftsByCategory((prev) => ({
      ...prev,
      [category]: [],
    }))
  }

  const handleSaveCategory = async (category) => {
    const drafts = draftsByCategory[category] || []
    if (drafts.length === 0) return

    setSavingCategory(category)
    setError('')
    setNotice('')

    try {
      const existingCount = groupedRecommendations[category]?.length || 0
      let newSortOffset = existingCount

      for (const draft of drafts) {
        const uploadedUrl = await uploadTattooRecommendationImage(draft.file, category)

        if (draft.mode === 'replace' && draft.targetId) {
          await updateTattooRecommendation(draft.targetId, { image_url: uploadedUrl })
        } else {
          await createTattooRecommendation({
            category,
            image_url: uploadedUrl,
            sort_order: newSortOffset,
          })
          newSortOffset += 1
        }
      }

      clearCategoryDrafts(category)
      await loadRecommendations()
      setNotice(`${category} recommendations updated.`)
    } catch (err) {
      setError(err?.message || 'Failed to save recommendation images.')
    } finally {
      setSavingCategory('')
    }
  }

  const handleDeleteRecommendation = async (recommendationId) => {
    setError('')
    setNotice('')
    try {
      await deleteTattooRecommendation(recommendationId)
      await loadRecommendations()
      setNotice('Recommendation image removed.')
    } catch (err) {
      setError(err?.message || 'Failed to remove recommendation image.')
    }
  }

  return (
    <div className="space-y-8">
      <section className="ink-panel rounded-[28px] p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-300">Recommendation Library</p>
            <h1 className="mt-2 text-2xl font-bold text-white">Tattoo recommendation images by size category</h1>
            <p className="mt-2 max-w-3xl text-sm text-white/58">
              Upload and manage the images that appear in the client-side booking recommendation carousel. Each category
              stays separate and updates automatically in the booking workspace.
            </p>
          </div>
          <Link
            to={ROUTES.ADMIN_ARTIST_NEW}
            className="inline-flex items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-[#04131a] transition hover:bg-cyan-300"
          >
            Add artist
          </Link>
        </div>

        {error ? (
          <div className="mt-5 rounded-xl border border-red-500/30 bg-red-950/20 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        ) : null}

        {notice ? (
          <div className="mt-5 rounded-xl border border-cyan-400/20 bg-cyan-500/8 px-4 py-3 text-sm text-cyan-50/85">
            {notice}
          </div>
        ) : null}

        <div className="mt-6 grid gap-5 xl:grid-cols-2">
          {RECOMMENDATION_CATEGORIES.map((category) => {
            const existingImages = groupedRecommendations[category] || []
            const pendingDrafts = draftsByCategory[category] || []

            return (
              <article key={category} className="rounded-[24px] border border-cyan-400/10 bg-[#0f141c] p-5 shadow-[0_0_0_1px_rgba(103,232,249,0.03)]">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-lg font-semibold text-white">{category}</p>
                    <p className="mt-1 text-sm text-white/48">
                      {existingImages.length} saved image{existingImages.length === 1 ? '' : 's'}
                      {pendingDrafts.length > 0 ? ` · ${pendingDrafts.length} pending` : ''}
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-cyan-400/18 bg-cyan-400/8 px-4 py-2.5 text-sm font-medium text-cyan-100 transition hover:bg-cyan-400/12">
                    Add images
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      onChange={(event) => handleNewUpload(category, event)}
                      className="hidden"
                    />
                  </label>
                </div>

                {pendingDrafts.length > 0 ? (
                  <div className="mt-4 rounded-[20px] border border-cyan-400/12 bg-[#101722] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300/90">Pending previews</p>
                      <button
                        type="button"
                        onClick={() => clearCategoryDrafts(category)}
                        className="text-xs font-medium text-white/55 transition hover:text-white"
                      >
                        Clear all
                      </button>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {pendingDrafts.map((draft) => (
                        <div key={draft.localId} className="overflow-hidden rounded-[18px] border border-cyan-400/10 bg-[#0b1118]">
                          <div className="aspect-[4/3]">
                            <img
                              src={withStorageImageWidth(draft.previewUrl)}
                              alt={`${category} preview`}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-3 p-3">
                            <div>
                              <p className="text-xs uppercase tracking-[0.14em] text-white/42">
                                {draft.mode === 'replace' ? 'Replacement' : 'New image'}
                              </p>
                              <p className="mt-1 truncate text-xs text-white/62">{draft.file.name}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeDraft(category, draft.localId)}
                              className="text-xs font-medium text-red-400 transition hover:text-red-300"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={savingCategory === category}
                      onClick={() => handleSaveCategory(category)}
                      className="mt-4 inline-flex items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-[#04131a] transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {savingCategory === category ? 'Saving...' : 'Save recommendation images'}
                    </button>
                  </div>
                ) : null}

                {existingImages.length > 0 ? (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {existingImages.map((recommendation) => (
                      <div key={recommendation.id} className="overflow-hidden rounded-[20px] border border-white/10 bg-[#111111]">
                        <div className="aspect-[4/3] bg-[#161616]">
                          <img
                            src={withStorageImageWidth(recommendation.image_url)}
                            alt={`${category} recommendation`}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="space-y-3 p-4">
                          <div className="flex items-center justify-between gap-3">
                            <span className="rounded-full border border-cyan-400/18 bg-cyan-400/8 px-2.5 py-1 text-[11px] uppercase tracking-[0.14em] text-cyan-100">
                              Live
                            </span>
                            <label className="cursor-pointer text-xs font-medium text-cyan-300 transition hover:text-cyan-200">
                              Replace
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif"
                                onChange={(event) => handleReplaceUpload(category, recommendation.id, event)}
                                className="hidden"
                              />
                            </label>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteRecommendation(recommendation.id)}
                            className="text-sm font-medium text-red-400 transition hover:text-red-300"
                          >
                            Remove image
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : recommendationsLoading ? (
                  <div className="mt-4 rounded-[20px] border border-white/8 bg-[#111111] px-4 py-5 text-sm text-white/42">
                    Loading recommendations...
                  </div>
                ) : (
                  <div className="mt-4 rounded-[20px] border border-dashed border-white/10 bg-[#111111] px-4 py-5 text-sm text-white/42">
                    No saved recommendation images for this category yet.
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </section>

      <section>
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-white">Artists</h2>
          <Link
            to={ROUTES.ADMIN_ARTIST_NEW}
            className="inline-flex items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-[#04131a] transition hover:bg-cyan-300"
          >
            Add artist
          </Link>
        </div>

        {loading ? (
          <div className="rounded-[28px] border border-white/10 bg-white/[0.02] p-5 text-sm text-white/45">
            Loading artists...
          </div>
        ) : (
          <ul className="space-y-4">
            {artists.map((a) => (
              <li key={a.id} className="ink-panel rounded-[28px] p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="h-20 w-20 overflow-hidden rounded-[20px] border border-white/10 bg-[#111111]">
                      {a.avatar_url ? (
                        <img
                          src={withStorageImageWidth(a.avatar_url)}
                          alt={`${a.name} profile`}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center px-2 text-center text-[11px] uppercase tracking-[0.14em] text-white/35">
                          No profile
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-lg font-semibold text-white">{a.name}</p>
                      <p className="mt-1 text-sm text-gray-400">{a.specialty || 'Specialty not set'}</p>
                      <div className="mt-3 flex flex-wrap gap-2 text-[11px] uppercase tracking-[0.14em]">
                        <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-white/60">
                          {a.avatar_url ? 'Profile image set' : 'No profile image'}
                        </span>
                        <span className="rounded-full border border-cyan-400/18 bg-cyan-400/8 px-3 py-1 text-cyan-100">
                          {(a.gallery_images || []).length} portfolio image{(a.gallery_images || []).length === 1 ? '' : 's'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Link to={ROUTES.ADMIN_ARTIST_EDIT(a.id)} className="text-cyan-300 transition hover:text-cyan-200">
                    Edit
                  </Link>
                </div>

                {Array.isArray(a.gallery_images) && a.gallery_images.length > 0 ? (
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    {a.gallery_images.slice(0, 3).map((url, index) => (
                      <div key={`${a.id}-${index}`} className="overflow-hidden rounded-lg border border-neutral-800 bg-black">
                        <div className="aspect-[4/3]">
                          <img
                            src={withStorageImageWidth(url)}
                            alt={`${a.name} latest work ${index + 1}`}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-4 rounded-lg border border-dashed border-neutral-800 px-4 py-4 text-sm text-gray-500">
                    No gallery work added yet.
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
