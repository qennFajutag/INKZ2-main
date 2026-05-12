import React from 'react'
import { useParams } from 'react-router-dom'
import {
  APPOINTMENT_STATUS,
  getManagerAppointmentById,
  updateAppointmentFinishedImage,
  updateManagerAppointmentStatus,
} from '@services/supabase/appointments.service'
import { uploadFinishedTattooImage } from '@services/supabase/storage.service'
import { withStorageImageWidth } from '@utils/artistImages'

export default function AppointmentDetailPage() {
  const { id } = useParams()
  const [appointment, setAppointment] = React.useState(null)
  const [error, setError] = React.useState('')
  const [uploadingFinishedImage, setUploadingFinishedImage] = React.useState(false)
  const [markingFinished, setMarkingFinished] = React.useState(false)
  const [notice, setNotice] = React.useState('')

  React.useEffect(() => {
    if (!id) return
    setError('')
    getManagerAppointmentById(id)
      .then(setAppointment)
      .catch((e) => {
        setAppointment(null)
        setError(e?.message || 'Failed to load appointment.')
      })
  }, [id])

  if (error) {
    return <p className="text-sm text-red-300">{error}</p>
  }

  if (!appointment) {
    return <p className="text-gray-500">Loading...</p>
  }

  const quote = Array.isArray(appointment.quotes) ? appointment.quotes[0] : appointment.quotes
  const previewImage = quote?.reference_image_url || ''
  const finishedImage = appointment.finished_image_url || ''
  const canUploadFinishedImage =
    appointment.status !== APPOINTMENT_STATUS.CANCELLED &&
    appointment.status !== APPOINTMENT_STATUS.NO_SHOW
  const canMarkFinished =
    appointment.status !== APPOINTMENT_STATUS.COMPLETED &&
    appointment.status !== APPOINTMENT_STATUS.CANCELLED &&
    appointment.status !== APPOINTMENT_STATUS.NO_SHOW

  const handleMarkFinished = async () => {
    if (!appointment?.id) return
    if (!finishedImage) {
      setError('Upload the finished tattoo image before marking the session as finished.')
      setNotice('')
      return
    }

    const confirmed = window.confirm(
      'Mark this session as finished? It will move to the client’s Past Sessions history.'
    )
    if (!confirmed) return

    setMarkingFinished(true)
    setError('')
    setNotice('')

    try {
      const updated = await updateManagerAppointmentStatus({
        appointmentId: appointment.id,
        status: APPOINTMENT_STATUS.COMPLETED,
      })

      setAppointment((current) =>
        current
          ? {
              ...current,
              status: updated.status,
              updated_at: updated.updated_at || current.updated_at,
            }
          : current
      )
      setNotice('Session marked as finished. It now appears in Past Sessions.')
    } catch (e) {
      setError(e?.message || 'Failed to mark session as finished.')
    } finally {
      setMarkingFinished(false)
    }
  }

  const handleFinishedImageUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file || !appointment?.id) return

    setUploadingFinishedImage(true)
    setError('')
    setNotice('')

    try {
      const uploadedUrl = await uploadFinishedTattooImage(file, appointment.id)
      const updated = await updateAppointmentFinishedImage({
        appointmentId: appointment.id,
        imageUrl: uploadedUrl,
      })

      setAppointment((current) =>
        current
          ? {
              ...current,
              finished_image_url: updated.finished_image_url,
              updated_at: updated.updated_at || current.updated_at,
            }
          : current
      )
      setNotice('Finished tattoo image uploaded successfully.')
    } catch (e) {
      setError(e?.message || 'Failed to upload finished tattoo image.')
    } finally {
      setUploadingFinishedImage(false)
      event.target.value = ''
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Appointment Detail</h1>
        <p className="mt-2 text-sm text-white/60">
          Booking history record, client details, and warped preview image.
        </p>
      </div>

      {notice ? (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-4 py-3 text-sm text-emerald-100/85">
          {notice}
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111]">
          <div className="aspect-[4/5] bg-black">
            {previewImage ? (
              <img
                src={withStorageImageWidth(previewImage)}
                alt={`Warped preview for ${appointment.clients?.name || 'client'}`}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center px-4 text-center text-xs uppercase tracking-[0.14em] text-white/35">
                No warped preview available
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6 rounded-2xl border border-white/10 bg-[#111] p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Client</p>
              <p className="mt-2 text-white">{appointment.clients?.name || 'Unknown client'}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Email</p>
              <p className="mt-2 text-white">{appointment.clients?.email || 'Not available'}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Phone</p>
              <p className="mt-2 text-white">{appointment.clients?.phone || 'Not available'}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Artist</p>
              <p className="mt-2 text-white">{appointment.artists?.name || 'Artist TBD'}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Appointment date</p>
              <p className="mt-2 text-white">{appointment.date}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Appointment time</p>
              <p className="mt-2 text-white">{appointment.time?.slice(0, 5) || appointment.time || 'Not set'}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Booking status</p>
              <p className="mt-2 text-white">{appointment.status}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Placement</p>
              <p className="mt-2 text-white">{quote?.placement || 'Not specified'}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Size</p>
              <p className="mt-2 text-white">{quote?.size || 'Not specified'}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Preferred date</p>
              <p className="mt-2 text-white">{quote?.preferred_date || 'Flexible'}</p>
            </div>
          </div>

          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/40">Design description</p>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/75">
              {quote?.design_description || appointment.notes || 'No additional notes.'}
            </p>
          </div>

          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0d0d0d] p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-white/40">Finished tattoo photo</p>
                <p className="mt-2 text-sm text-white/60">
                  Upload the final tattoo result, then mark the session as finished.
                </p>
              </div>
              {canUploadFinishedImage ? (
                <label className="cursor-pointer rounded-lg border border-[#C9A84C]/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#C9A84C] transition hover:bg-[#C9A84C]/10">
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFinishedImageUpload}
                    disabled={uploadingFinishedImage}
                  />
                  {uploadingFinishedImage ? 'Uploading...' : finishedImage ? 'Replace photo' : 'Upload photo'}
                </label>
              ) : (
                <span className="text-xs uppercase tracking-[0.12em] text-white/35">
                  Not available for cancelled or no-show sessions
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111] px-4 py-3">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-white/40">Session completion</p>
                <p className="mt-2 text-sm text-white/60">
                  Mark the appointment as finished after the final tattoo photo has been uploaded.
                </p>
              </div>
              {canMarkFinished ? (
                <button
                  type="button"
                  onClick={handleMarkFinished}
                  disabled={markingFinished || !finishedImage}
                  className="rounded-lg border border-emerald-500/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-emerald-300 transition hover:bg-emerald-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {markingFinished ? 'Marking...' : 'Finished'}
                </button>
              ) : (
                <span className="text-xs uppercase tracking-[0.12em] text-white/35">
                  {appointment.status === APPOINTMENT_STATUS.COMPLETED ? 'Session completed' : 'Unavailable'}
                </span>
              )}
            </div>

            <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
              <div className="aspect-[4/5]">
                {finishedImage ? (
                  <img
                    src={withStorageImageWidth(finishedImage)}
                    alt={`Finished tattoo result for ${appointment.clients?.name || 'client'}`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center px-4 text-center text-xs uppercase tracking-[0.14em] text-white/35">
                    No finished tattoo photo uploaded yet
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
