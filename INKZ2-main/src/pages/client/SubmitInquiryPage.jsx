import React from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  Briefcase,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CreditCard,
  History,
  ImageIcon,
  Lock,
  Shield,
  ShoppingBag,
  Smartphone,
  Store,
  User,
} from 'lucide-react'
import TattooPreviewStudio from '@components/booking/TattooPreviewStudio'
import { useAuthContext } from '@context/AuthContext'
import { useInquiry } from '@hooks/booking/useQuote'
import { getArtists } from '@services/supabase/artists.service'
import {
  getTattooRecommendations,
  groupRecommendationsByCategory,
} from '@services/supabase/tattooRecommendations.service'
import { ROUTES } from '@utils/constants'
import { withStorageImageWidth } from '@utils/artistImages'

const BOOKING_ARTIST_COLUMNS =
  'id, name, specialty, availability, schedule, avatar_url, gallery_images, created_at, updated_at'

const STEPS = [
  { id: 1, label: 'Service' },
  { id: 2, label: 'Artist & Time' },
  { id: 3, label: 'Design Details' },
  { id: 4, label: 'Payment' },
  { id: 5, label: 'Review & Confirm' },
]

const TIMELINE_OPTIONS = [
  'As soon as possible',
  '1-3 months',
  '3-6 months',
  '6+ months',
  'Flexible',
]

const SIZE_OPTIONS = [
  { id: 'tiny', label: 'Minimalist', range: '2 in fixed', minInches: 2, maxInches: 2, targetInches: 2, deposit: 20 },
  { id: 'small', label: 'Small', range: '2-4 in', minInches: 2, maxInches: 4, targetInches: 3.25, deposit: 20 },
  { id: 'medium', label: 'Medium', range: '4-7 in', minInches: 4, maxInches: 7, targetInches: 5.75, deposit: 20 },
  { id: 'large', label: 'Large', range: '7-12 in', minInches: 7.01, maxInches: 12, targetInches: 9.5, deposit: 20 },
  { id: 'sleeve', label: 'Sleeve / Full', range: '12-18 in', minInches: 12.01, maxInches: 18, targetInches: 14.5, deposit: 20 },
]

const BASE_RATE_PER_SQUARE_INCH = 15

const STYLE_PRESETS = [
  { id: 'minimalist', label: 'Minimalist' },
  { id: 'small', label: 'Small' },
  { id: 'medium', label: 'Medium' },
  { id: 'large', label: 'Large' },
  { id: 'sleeve-full', label: 'Sleeve/Full' },
]

const PAYMENT_OPTIONS = [
  {
    id: 'card',
    label: 'Credit / Debit Card',
    description: 'Visa, Mastercard, Amex',
    icon: CreditCard,
  },
  {
    id: 'wallet',
    label: 'Digital Wallet',
    description: 'Apple Pay · Google Pay',
    icon: Smartphone,
  },
  {
    id: 'studio',
    label: 'Pay at Studio',
    description: 'Cash or card on the day',
    icon: Store,
  },
]

const FALLBACK_TIME_SLOTS = ['10:00 AM', '12:30 PM', '2:00 PM', '4:30 PM', '6:00 PM']
const FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1611501275019-81351447bff4?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1590246815117-b2c59b3f3a34?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1562962230-16e4623d36e6?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1542728928-1413d1894ed1?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1517639493569-5666a7b2f494?auto=format&fit=crop&w=900&q=80',
]

function formatCurrency(value) {
  return `from $${Math.round(value).toLocaleString()}`
}

function formatDayLabel(key) {
  if (!key) return ''
  return key.charAt(0).toUpperCase() + key.slice(1)
}

function normalizeSchedule(schedule) {
  if (!schedule || typeof schedule !== 'object' || Array.isArray(schedule)) {
    return []
  }

  return Object.entries(schedule).map(([day, slots]) => ({
    day,
    slots: Array.isArray(slots) ? slots.filter(Boolean) : [],
  }))
}

function getArtistTimeOptions(artist, selectedDate) {
  const dayKey = selectedDate
    ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
    : ''

  const schedule = artist?.schedule
  const daySlots =
    dayKey && schedule && typeof schedule === 'object' && !Array.isArray(schedule)
      ? schedule[dayKey]
      : null

  if (Array.isArray(daySlots) && daySlots.length > 0) {
    return daySlots
  }

  return artist?.availability === false ? [] : FALLBACK_TIME_SLOTS
}

function getStyleImages(selectedArtist, recommendationsByCategory = {}) {
  const images = Array.isArray(selectedArtist?.gallery_images) && selectedArtist.gallery_images.length > 0
    ? selectedArtist.gallery_images
    : FALLBACK_IMAGES

  return STYLE_PRESETS.map((style, index) => ({
    ...style,
    image:
      recommendationsByCategory?.[style.label]?.[0]?.image_url ||
      images[index % images.length],
    previewImages:
      recommendationsByCategory?.[style.label]?.length > 0
        ? recommendationsByCategory[style.label].map((entry) => entry.image_url).filter(Boolean)
        : [0, 1, 2].map((offset) => images[(index + offset) % images.length]).filter(Boolean),
  }))
}

const StepPill = React.memo(function StepPill({ step, currentStep }) {
  const isDone = currentStep > step.id
  const isActive = currentStep === step.id

  return (
    <div className="flex min-w-0 items-center">
      <div
        className={`flex h-5 w-5 shrink-0 items-center justify-center border text-[9px] lg:h-6 lg:w-6 lg:text-[10px] xl:h-7 xl:w-7 xl:text-[11px] ${
          isActive
            ? 'border-cyan-400 bg-cyan-400 text-[#04131a]'
            : isDone
              ? 'border-cyan-400 text-cyan-300'
              : 'border-white/10 text-white/25'
        }`}
      >
        {isDone ? <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : step.id}
      </div>
      <span
        className={`ml-1 whitespace-nowrap text-[9px] sm:text-[10px] lg:ml-2 lg:text-[11px] xl:ml-3 xl:text-xs ${
          isActive || isDone ? 'text-white' : 'text-white/25'
        }`}
      >
        {step.label}
      </span>
      {step.id < STEPS.length ? (
        <span
          className={`mx-1 h-px min-w-[4px] flex-1 sm:min-w-[6px] lg:mx-2 lg:min-w-[10px] xl:mx-3 xl:min-w-[20px] ${
            currentStep > step.id ? 'bg-cyan-400' : 'bg-white/12'
          }`}
        />
      ) : null}
    </div>
  )
})

const RecommendationCard = React.memo(function RecommendationCard({
  style,
  isSelected,
  isHovered,
  carouselIndex,
  onSelect,
  onHoverStart,
  onHoverEnd,
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(style)}
      onMouseEnter={() => onHoverStart(style.id)}
      onMouseLeave={onHoverEnd}
      className={`group relative overflow-hidden border transition ${
        isSelected
          ? 'border-cyan-400/35 shadow-[0_0_20px_rgba(34,211,238,0.1)]'
          : 'border-white/10 hover:border-cyan-400/20'
      }`}
    >
      <div className="aspect-[1.18/1] overflow-hidden bg-black">
        {(style.previewImages?.length ? style.previewImages : [style.image]).map((previewImage, index) => {
          const isActive = isHovered ? carouselIndex === index : index === 0

          return (
            <img
              key={`${style.id}-carousel-${index}`}
              src={withStorageImageWidth(previewImage)}
              alt={style.label}
              loading="lazy"
              decoding="async"
              className={`absolute inset-0 h-full w-full object-cover transition-all duration-500 ${
                isActive ? 'scale-100 opacity-100' : 'scale-105 opacity-0'
              }`}
            />
          )
        })}
      </div>
      {style.previewImages?.length > 1 ? (
        <div className="pointer-events-none absolute inset-x-0 top-4 z-10 flex justify-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/18 bg-[#081018]/72 px-2.5 py-1 backdrop-blur-sm">
            {style.previewImages.map((_, dotIndex) => (
              <span
                key={`${style.id}-dot-${dotIndex}`}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  (isHovered ? carouselIndex === dotIndex : dotIndex === 0)
                    ? 'w-4 bg-cyan-300'
                    : 'w-1.5 bg-white/30'
                }`}
              />
            ))}
          </div>
        </div>
      ) : null}
      <div className="absolute inset-x-0 bottom-0 z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0)_0%,rgba(4,11,17,0.9)_68%,rgba(4,11,17,0.98)_100%)] px-5 py-4 text-left">
        <p className="text-[13px] font-medium uppercase tracking-[0.22em] text-cyan-300/75">Recommendation</p>
        <p className="mt-3 text-2xl text-white">{style.label}</p>
      </div>
    </button>
  )
})

const SizeOptionCard = React.memo(function SizeOptionCard({
  size,
  isSelected,
  isLocked,
  onSelect,
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(size.id)}
      disabled={isLocked}
      className={`border px-4 py-4 text-left transition ${
        isSelected
          ? 'border-cyan-400/40 bg-cyan-400/12 shadow-[0_0_20px_rgba(34,211,238,0.08)]'
          : isLocked
            ? 'cursor-not-allowed border-white/6 bg-[#0f0f0f] text-white/20 opacity-45'
            : 'border-white/10 bg-transparent hover:border-cyan-400/18'
      }`}
    >
      <p className={`text-xl sm:text-2xl ${isSelected ? 'text-cyan-300' : isLocked ? 'text-white/25' : 'text-white'}`}>
        {size.label}
      </p>
      <p className={`mt-2 text-sm ${isLocked ? 'text-white/20' : 'text-white/35'}`}>{size.range}</p>
      {isSelected && size.id === 'tiny' ? (
        <p className="mt-3 text-[11px] uppercase tracking-[0.2em] text-cyan-300/80">
          Fixed at 2 inches
        </p>
      ) : null}
      {isLocked ? (
        <p className="mt-3 text-[11px] uppercase tracking-[0.2em] text-white/20">Locked</p>
      ) : null}
    </button>
  )
})

export default function SubmitInquiryPage() {
  const { artistId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuthContext()
  const { submitDesignInquiry, submitting } = useInquiry()

  const [artists, setArtists] = React.useState([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [formError, setFormError] = React.useState('')
  const [currentStep, setCurrentStep] = React.useState(2)
  const [selectedArtistId, setSelectedArtistId] = React.useState(artistId || '')
  const [selectedStyle, setSelectedStyle] = React.useState(STYLE_PRESETS[0].id)
  const [hoveredStyleId, setHoveredStyleId] = React.useState('')
  const [styleCarouselIndex, setStyleCarouselIndex] = React.useState(0)
  const [recommendationsByCategory, setRecommendationsByCategory] = React.useState({})
  const [selectedSizeId, setSelectedSizeId] = React.useState('small')
  const [sizeSelectionLocked, setSizeSelectionLocked] = React.useState(false)
  const [sizeSelectionSource, setSizeSelectionSource] = React.useState('manual')
  const [previewConfirmed, setPreviewConfirmed] = React.useState(false)
  const [previewImage, setPreviewImage] = React.useState('')
  const [previewMetrics, setPreviewMetrics] = React.useState(null)
  const [paymentMethod, setPaymentMethod] = React.useState('')
  const [bookingComplete, setBookingComplete] = React.useState(false)
  const [form, setForm] = React.useState({
    date: '',
    time: '',
    preferredTimeline: TIMELINE_OPTIONS[0],
    designDescription: '',
  })

  React.useEffect(() => {
    let cancelled = false

    setLoading(true)
    setError('')

    getArtists({ columns: BOOKING_ARTIST_COLUMNS })
      .then((data) => {
        if (cancelled) return
        const nextArtists = data ?? []
        setArtists(nextArtists)

        // Only auto-select on first load (no artistId from URL, no manual selection yet)
        if (!artistId && nextArtists.length > 0) {
          setSelectedArtistId((current) => {
            if (current) return current // already set, don't override
            const firstAvailable = nextArtists.find((a) => a.availability !== false)
            return firstAvailable?.id || nextArtists[0].id
          })
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message || 'Failed to load artists.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artistId]) // ← intentionally omit selectedArtistId to prevent infinite loop

  React.useEffect(() => {
    let cancelled = false

    getTattooRecommendations()
      .then((data) => {
        if (cancelled) return
        setRecommendationsByCategory(groupRecommendationsByCategory(data))
      })
      .catch(() => {
        if (cancelled) return
        setRecommendationsByCategory({})
      })

    return () => {
      cancelled = true
    }
  }, [])

  const selectedArtist = React.useMemo(
    () => artists.find((artist) => artist.id === selectedArtistId) || null,
    [artists, selectedArtistId]
  )

  const styleCards = React.useMemo(
    () => getStyleImages(selectedArtist, recommendationsByCategory),
    [recommendationsByCategory, selectedArtist]
  )
  const selectedSize = React.useMemo(
    () => SIZE_OPTIONS.find((size) => size.id === selectedSizeId) || SIZE_OPTIONS[0],
    [selectedSizeId]
  )
  const detectedSize = React.useMemo(
    () => SIZE_OPTIONS.find((size) => size.id === previewMetrics?.detectedSizeId) || null,
    [previewMetrics]
  )
  const referenceEstimate = React.useMemo(() => {
    if (previewMetrics?.estimatedPrice) {
      return Math.round(previewMetrics.estimatedPrice)
    }

    const previewWidth = selectedSize.targetInches
    const previewHeight = selectedSize.targetInches * 0.65
    return Math.round(previewWidth * previewHeight * BASE_RATE_PER_SQUARE_INCH)
  }, [previewMetrics, selectedSize])
  const scheduleEntries = React.useMemo(
    () => normalizeSchedule(selectedArtist?.schedule),
    [selectedArtist]
  )
  const timeOptions = React.useMemo(
    () => getArtistTimeOptions(selectedArtist, form.date),
    [selectedArtist, form.date]
  )

  React.useEffect(() => {
    if (!timeOptions.includes(form.time)) {
      setForm((prev) => ({ ...prev, time: '' }))
    }
  }, [form.time, timeOptions])

  React.useEffect(() => {
    if (!hoveredStyleId) {
      setStyleCarouselIndex(0)
      return undefined
    }

    const hoveredCard = styleCards.find((style) => style.id === hoveredStyleId)
    const totalImages = hoveredCard?.previewImages?.length || 0

    if (totalImages <= 1) {
      setStyleCarouselIndex(0)
      return undefined
    }

    const intervalId = window.setInterval(() => {
      setStyleCarouselIndex((prev) => (prev + 1) % totalImages)
    }, 1400)

    return () => window.clearInterval(intervalId)
  }, [hoveredStyleId, styleCards])

  const handleFormChange = React.useCallback((event) => {
    const { name, value } = event.target
    setFormError('')
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }))
  }, [])

  const handleArtistChange = React.useCallback((artistIdValue) => {
    setSelectedArtistId(artistIdValue)
    setFormError('')
    setForm((prev) => ({
      ...prev,
      time: '',
    }))
  }, [])

  const handleStyleSelect = React.useCallback((style) => {
    setSelectedStyle(style.id)
  }, [])

  const handleSizeSelect = React.useCallback((sizeId) => {
    setSelectedSizeId(sizeId)
    setSizeSelectionLocked(true)
    setSizeSelectionSource('manual')
  }, [])

  const unlockSizeSelection = React.useCallback(() => {
    setSizeSelectionLocked(false)
  }, [])

  const handleStyleHoverStart = React.useCallback((styleId) => {
    setHoveredStyleId(styleId)
    setStyleCarouselIndex(0)
  }, [])

  const handleStyleHoverEnd = React.useCallback(() => {
    setHoveredStyleId('')
    setStyleCarouselIndex(0)
  }, [])

  const handleAutoSizePresetChange = React.useCallback((sizeId) => {
    setSelectedSizeId(sizeId)
    setSizeSelectionLocked(true)
    setSizeSelectionSource('auto')
  }, [])

  const validateStep = (step) => {
    if (step === 2) {
      if (!selectedArtistId) return 'Please choose an artist.'
      if (!form.date || !form.time) return 'Please choose a date and time.'
    }

    if (step === 3 && !previewConfirmed) {
      return 'Please use the preview tool and click Confirm in Design Details.'
    }

    return ''
  }

  const handleNext = () => {
    const nextError = validateStep(currentStep)
    if (nextError) {
      setFormError(nextError)
      return
    }
    setFormError('')
    setCurrentStep((prev) => Math.min(5, prev + 1))
  }

  const handleBack = () => {
    if (bookingComplete) {
      setBookingComplete(false)
      setCurrentStep(5)
      return
    }

    if (currentStep <= 2) {
      navigate(ROUTES.DASHBOARD)
      return
    }

    setCurrentStep((prev) => Math.max(2, prev - 1))
  }

  const handlePreviewConfirm = React.useCallback((exportedPreview) => {
    setPreviewConfirmed(true)
    if (exportedPreview) {
      setPreviewImage(exportedPreview)
    }
    setFormError('')
  }, [])

  const handlePreviewMetricsChange = React.useCallback((metrics) => {
    setPreviewMetrics(metrics)
  }, [])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')

    if (currentStep !== 5) {
      handleNext()
      return
    }

    if (!selectedArtistId) {
      setFormError('Please select an artist before confirming.')
      return
    }

    const selectedStyleLabel =
      STYLE_PRESETS.find((style) => style.id === selectedStyle)?.label || 'Custom'
    const resolvedSize = detectedSize || selectedSize
    const sizeSummary = previewMetrics
      ? `${resolvedSize.label} (${previewMetrics.widthInches.toFixed(1)} in x ${previewMetrics.heightInches.toFixed(1)} in)`
      : `${resolvedSize.label} (${resolvedSize.range})`

    const summary = [
      form.designDescription.trim() || `${selectedStyleLabel} tattoo request`,
      `Style: ${selectedStyleLabel}`,
      `Size: ${sizeSummary}`,
      previewMetrics
        ? `Estimated reference price: $${Math.round(previewMetrics.estimatedPrice).toLocaleString()}`
        : `Estimated reference price: $${referenceEstimate.toLocaleString()}`,
      `Preferred artist: ${selectedArtist?.name || 'Not specified'}`,
      `Preferred date: ${form.date || 'Not set'}`,
      `Preferred time: ${form.time || 'Not set'}`,
      `Preferred timeline: ${form.preferredTimeline}`,
      previewConfirmed ? 'Preview confirmed: Yes' : 'Preview confirmed: No',
      paymentMethod
        ? `Payment method selected in UI: ${PAYMENT_OPTIONS.find((option) => option.id === paymentMethod)?.label}`
        : 'Payment method selected in UI: None',
      previewImage ? 'Preview image exported and reviewed.' : '',
    ]
      .filter(Boolean)
      .join('\n')

    try {
      await submitDesignInquiry({
        client_id: user?.id,
        artist_id: selectedArtistId,
        design_description: summary,
        placement: 'Not specified',
        size: sizeSummary,
        preferred_date: form.date || null,
        reference_image_url: previewImage || null,
      })
      setBookingComplete(true)
    } catch (err) {
      setFormError(err?.message || 'Failed to submit inquiry.')
    }
  }

  const handleBookAnother = () => {
    setBookingComplete(false)
    setCurrentStep(2)
    setSelectedStyle(STYLE_PRESETS[0].id)
    setSelectedSizeId('small')
    setSizeSelectionLocked(false)
    setSizeSelectionSource('manual')
    setPreviewConfirmed(false)
    setPreviewImage('')
    setPreviewMetrics(null)
    setPaymentMethod('')
    setFormError('')
    setForm({
      date: '',
      time: '',
      preferredTimeline: TIMELINE_OPTIONS[0],
      designDescription: '',
    })
  }

  if (loading) {
    return (
      <div className="grid min-h-[78vh] gap-0 rounded-[20px] border border-white/10 bg-[#0b0b0b] lg:grid-cols-[220px_minmax(200px,240px)_minmax(0,1fr)] xl:grid-cols-[240px_minmax(210px,250px)_minmax(0,1fr)]">
        <div className="border-r border-white/6 p-6">
          <div className="h-11 animate-pulse rounded-xl bg-white/5" />
        </div>
        <div className="border-r border-white/6 p-6">
          <div className="space-y-4">
            <div className="h-28 animate-pulse rounded-2xl bg-white/5" />
            <div className="h-28 animate-pulse rounded-2xl bg-white/5" />
            <div className="h-28 animate-pulse rounded-2xl bg-white/5" />
          </div>
        </div>
        <div className="p-8">
          <div className="h-12 w-48 animate-pulse rounded-xl bg-white/5" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-cyan-400/25 bg-cyan-500/8 px-6 py-8 shadow-[0_0_0_1px_rgba(34,211,238,0.06),0_18px_60px_rgba(8,145,178,0.12)]">
        <h1 className="font-serif text-2xl text-cyan-100">Could not load booking page</h1>
        <p className="mt-3 text-sm text-cyan-50/70">{error}</p>
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid min-h-[78vh] gap-0 rounded-[20px] border border-cyan-400/12 bg-[linear-gradient(180deg,rgba(4,18,24,0.96),rgba(8,11,16,0.98))] shadow-[0_0_0_1px_rgba(103,232,249,0.04),0_30px_80px_rgba(0,0,0,0.42)] lg:grid-cols-[220px_minmax(200px,240px)_minmax(0,1fr)] xl:grid-cols-[240px_minmax(210px,250px)_minmax(0,1fr)]"
    >
      <aside className="flex flex-col border-r border-cyan-400/10 bg-[linear-gradient(180deg,rgba(7,12,18,0.98),rgba(5,8,12,0.96))]">
        <div className="border-b border-cyan-400/8 px-5 py-5">
          <div className="flex h-[52px] items-center justify-center border border-cyan-400/14 bg-cyan-400/4 text-sm uppercase tracking-[0.14em] text-cyan-100/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
            Booking workspace
          </div>
        </div>

        <nav className="space-y-2 px-4 py-4">
          <button
            type="button"
            className="flex w-full items-center gap-3 rounded-xl border border-cyan-400/28 bg-cyan-400/14 px-4 py-4 text-left text-sm font-medium text-cyan-100 shadow-[0_0_24px_rgba(34,211,238,0.08)]"
          >
            <CalendarDays className="h-4 w-4" />
            Booking Appointment
          </button>
          <button
            type="button"
            onClick={() => navigate(ROUTES.HISTORY)}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-4 text-left text-sm text-white/55 transition hover:bg-cyan-400/6 hover:text-cyan-100"
          >
            <History className="h-4 w-4" />
            Booking History
          </button>
          <button
            type="button"
            onClick={() => navigate(ROUTES.BROWSE)}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-4 text-left text-sm text-white/55 transition hover:bg-cyan-400/6 hover:text-cyan-100"
          >
            <ImageIcon className="h-4 w-4" />
            Gallery
          </button>
          <button
            type="button"
            className="flex w-full items-center gap-3 rounded-xl px-4 py-4 text-left text-sm text-white/55 transition hover:bg-cyan-400/6 hover:text-cyan-100"
          >
            <ShoppingBag className="h-4 w-4" />
            Products
          </button>
        </nav>

        <div className="mt-auto border-t border-cyan-400/8 px-4 py-5">
          <div className="rounded-2xl border border-cyan-400/10 bg-[#0f141c] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)]">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400/18 text-sm font-semibold text-cyan-100">
                {(user?.user_metadata?.name || user?.email || 'A').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm text-white">{user?.user_metadata?.name || 'Client User'}</p>
                <p className="truncate text-xs text-white/35">{user?.email || 'client@inkzomia.com'}</p>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="mt-5 rounded-xl border border-cyan-400/10 bg-[#111827] px-4 py-3 text-sm text-white/75 transition hover:border-cyan-400/20 hover:text-cyan-100"
          >
            Do not sell or share my personal info
          </button>
        </div>
      </aside>

      <section className="border-r border-white/6 px-3 py-6 sm:px-5 lg:px-4 xl:px-5">
        <p className="text-xs uppercase tracking-[0.32em] text-cyan-100/30">Dashboard</p>

        <div className="mt-8">
          <p className="mb-4 text-xs uppercase tracking-[0.32em] text-cyan-300">Recommendation</p>
          <div className="space-y-4">
            {styleCards.map((style) => (
              <RecommendationCard
                key={style.id}
                style={style}
                isSelected={selectedStyle === style.id}
                isHovered={hoveredStyleId === style.id}
                carouselIndex={hoveredStyleId === style.id ? styleCarouselIndex : 0}
                onSelect={handleStyleSelect}
                onHoverStart={handleStyleHoverStart}
                onHoverEnd={handleStyleHoverEnd}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="flex min-h-full min-w-0 flex-col px-3 py-6 sm:px-5 lg:px-4 xl:px-5">
        {!bookingComplete ? (
          <>
            <div className="border-b border-white/8 pb-7">
              <div className="grid grid-cols-5 items-center gap-2 lg:gap-3">
                {STEPS.map((step) => (
                  <StepPill key={step.id} step={step} currentStep={currentStep} />
                ))}
              </div>
            </div>

            <div className="mt-8 flex-1">
              {currentStep === 2 ? (
                <div className="space-y-8">
                  <div>
                    <h1 className="text-3xl font-semibold uppercase tracking-tight text-white sm:text-4xl xl:text-5xl 2xl:text-6xl">
                      Book an Appointment
                    </h1>
                  </div>

                  <div className="border border-cyan-400/10 bg-[linear-gradient(180deg,rgba(9,13,20,0.94),rgba(7,10,16,0.98))] px-5 py-6 shadow-[0_0_0_1px_rgba(103,232,249,0.03)] sm:px-7 sm:py-8 xl:px-9 xl:py-10">
                    <h2 className="text-2xl font-semibold uppercase text-white sm:text-3xl xl:text-4xl">Artist & Schedule</h2>

                    <div className="mt-10">
                      <div className="flex items-center gap-3 text-sm uppercase tracking-[0.28em] text-white/35">
                        <User className="h-4 w-4" />
                        Choose Your Artist
                      </div>

                      <div className="mt-5 space-y-4">
                        {artists.map((artist) => {
                          const isSelected = selectedArtistId === artist.id
                          const isAvailable = artist.availability !== false

                          return (
                            <button
                              key={artist.id}
                              type="button"
                              onClick={() => isAvailable && handleArtistChange(artist.id)}
                              className={`flex w-full items-center justify-between border px-6 py-5 text-left transition ${
                                isSelected
                                  ? 'border-cyan-400/40 bg-[#10161f] shadow-[0_0_20px_rgba(34,211,238,0.08)]'
                                  : 'border-white/8 bg-[#0f141c] hover:border-cyan-400/18'
                              } ${!isAvailable ? 'opacity-40' : ''}`}
                            >
                              <div className="flex items-center gap-5">
                                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#121b25] text-xl text-cyan-200">
                                  {(artist.name || 'A').slice(0, 1).toUpperCase()}
                                </div>
                                <div>
                                  <p className="text-lg text-white sm:text-xl xl:text-2xl">{artist.name}</p>
                                  <p className="mt-1 text-base text-white/35">
                                    {artist.specialty || 'Tattoo artist'}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-4">
                                <p className={isAvailable ? 'text-[#24db5d]' : 'text-white/25'}>
                                  {isAvailable ? 'Available' : 'Booked'}
                                </p>
                                <ChevronRight className="h-5 w-5 text-white/25" />
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <div className="mt-10 grid gap-6 xl:grid-cols-2">
                      <div>
                        <label className="mb-3 block text-xs uppercase tracking-[0.3em] text-white/35" htmlFor="date">
                          Date
                        </label>
                        <div className="relative">
                          <CalendarDays className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/25" />
                          <input
                            id="date"
                            name="date"
                            type="date"
                            value={form.date}
                            onChange={handleFormChange}
                            className="w-full border border-cyan-400/10 bg-[#101722] px-11 py-4 text-base text-white outline-none transition focus:border-cyan-400/65 focus:shadow-[0_0_0_3px_rgba(34,211,238,0.08)]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-3 block text-xs uppercase tracking-[0.3em] text-white/35" htmlFor="time">
                          Time
                        </label>
                        <div className="relative">
                          <Clock3 className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/25" />
                          <select
                            id="time"
                            name="time"
                            value={form.time}
                            onChange={handleFormChange}
                            disabled={!selectedArtistId || timeOptions.length === 0}
                            className="w-full border border-cyan-400/10 bg-[#101722] px-11 py-4 text-base text-white outline-none transition focus:border-cyan-400/65 focus:shadow-[0_0_0_3px_rgba(34,211,238,0.08)] disabled:text-white/25"
                          >
                            <option value="">Select time</option>
                            {timeOptions.map((slot) => (
                              <option key={slot} value={slot}>
                                {slot}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="mt-10">
                      <p className="mb-3 text-xs uppercase tracking-[0.3em] text-white/35">Preferred Timeline</p>
                      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                        {TIMELINE_OPTIONS.map((option) => (
                          <label
                            key={option}
                            className={`cursor-pointer border px-4 py-4 text-sm transition ${
                              form.preferredTimeline === option
                                ? 'border-cyan-400/35 bg-cyan-400/12 text-cyan-100'
                                : 'border-white/10 bg-[#0f141c] text-white/55 hover:border-cyan-400/20 hover:text-cyan-100'
                            }`}
                          >
                            <input
                              type="radio"
                              name="preferredTimeline"
                              value={option}
                              checked={form.preferredTimeline === option}
                              onChange={handleFormChange}
                              className="sr-only"
                            />
                            {option}
                          </label>
                        ))}
                      </div>
                    </div>

                    {scheduleEntries.length > 0 ? (
                      <div className="mt-10">
                        <p className="mb-3 text-xs uppercase tracking-[0.3em] text-white/35">Schedule Snapshot</p>
                        <div className="grid gap-3 xl:grid-cols-4">
                          {scheduleEntries.slice(0, 4).map((entry) => (
                            <div key={entry.day} className="border border-cyan-400/8 bg-[#0f141c] px-4 py-4">
                              <p className="text-sm text-white">{formatDayLabel(entry.day)}</p>
                              <div className="mt-3 flex flex-wrap gap-2">
                                {entry.slots.length > 0 ? (
                                  entry.slots.slice(0, 3).map((slot) => (
                                    <span key={`${entry.day}-${slot}`} className="border border-white/10 px-2 py-1 text-xs text-white/55">
                                      {slot}
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-xs text-white/35">No slots</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {currentStep === 3 ? (
                  <div className="border border-cyan-400/10 bg-[linear-gradient(180deg,rgba(9,13,20,0.94),rgba(7,10,16,0.98))] px-5 py-6 shadow-[0_0_0_1px_rgba(103,232,249,0.03)] sm:px-7 sm:py-8 xl:px-9 xl:py-10">
                    <h2 className="text-2xl font-semibold uppercase text-white sm:text-3xl xl:text-4xl">Design Details</h2>

                  <div className="mt-8 space-y-8">
                    <div>
                      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs uppercase tracking-[0.3em] text-white/35">Approximate Size</p>
                        {sizeSelectionLocked ? (
                          <button
                            type="button"
                            onClick={unlockSizeSelection}
                            className="inline-flex items-center justify-center rounded-xl border border-cyan-400/14 px-3 py-2 text-xs font-medium uppercase tracking-[0.18em] text-white/65 transition hover:border-cyan-400/40 hover:text-cyan-100"
                          >
                            Change size
                          </button>
                        ) : null}
                      </div>
                      <div className="grid gap-3 xl:grid-cols-5">
                        {SIZE_OPTIONS.map((size) => (
                          <SizeOptionCard
                            key={size.id}
                            size={size}
                            isSelected={selectedSizeId === size.id}
                            isLocked={sizeSelectionLocked && selectedSizeId !== size.id}
                            onSelect={handleSizeSelect}
                          />
                        ))}
                      </div>
                    </div>

                    <div>
                      <label
                        className="mb-3 block text-xs uppercase tracking-[0.3em] text-white/35"
                        htmlFor="designDescription"
                      >
                        Describe Your Vision
                      </label>
                      <textarea
                        id="designDescription"
                        name="designDescription"
                        rows={5}
                        value={form.designDescription}
                        onChange={handleFormChange}
                        placeholder="Describe your tattoo idea in detail - motifs, mood, colors, symbols, story..."
                        className="w-full border border-cyan-400/10 bg-[#101722] px-5 py-4 text-base text-white outline-none transition placeholder:text-white/20 focus:border-cyan-400/65 focus:shadow-[0_0_0_3px_rgba(34,211,238,0.08)]"
                      />
                    </div>

                    <div>
                      <p className="mb-4 text-xs uppercase tracking-[0.3em] text-white/35">Preview Tattoo Design</p>
                      <TattooPreviewStudio
                        embedded
                        confirmLabel="Confirm"
                        onConfirm={handlePreviewConfirm}
                        onExportChange={setPreviewImage}
                        sizePresets={SIZE_OPTIONS}
                        selectedSizePresetId={selectedSizeId}
                        sizeSelectionSource={sizeSelectionSource}
                        onSizePresetAutoChange={handleAutoSizePresetChange}
                        onMetricsChange={handlePreviewMetricsChange}
                        baseRatePerSquareInch={BASE_RATE_PER_SQUARE_INCH}
                      />
                      {previewConfirmed ? (
                        <p className="mt-4 text-sm text-cyan-300">Preview confirmed and ready for review.</p>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}

              {currentStep === 4 ? (
                  <div className="border border-cyan-400/10 bg-[linear-gradient(180deg,rgba(9,13,20,0.94),rgba(7,10,16,0.98))] px-5 py-6 shadow-[0_0_0_1px_rgba(103,232,249,0.03)] sm:px-7 sm:py-8 xl:px-9 xl:py-10">
                    <h2 className="text-2xl font-semibold uppercase text-white sm:text-3xl xl:text-4xl">Payment Method</h2>
                  <p className="mt-4 text-lg text-white/45">A booking deposit secures your appointment slot.</p>

                  <div className="mt-8 border border-cyan-400/18 bg-[#0b141c] px-5 py-5">
                    <div className="flex items-center gap-4 text-white/85">
                      <AlertCircle className="h-5 w-5 text-cyan-300" />
                      <p className="text-lg">
                        A minimum deposit of <span className="text-cyan-300">${selectedSize.deposit}</span> is
                        required to confirm your booking.
                      </p>
                    </div>
                  </div>

                  <div className="mt-10">
                    <p className="mb-4 text-xs uppercase tracking-[0.3em] text-white/35">Select Method</p>
                    <div className="space-y-4">
                      {PAYMENT_OPTIONS.map((option) => {
                        const Icon = option.icon
                        const isSelected = paymentMethod === option.id

                        return (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => setPaymentMethod(option.id)}
                            className={`flex w-full items-center justify-between border px-6 py-5 text-left transition ${
                              isSelected
                                ? 'border-cyan-400/40 bg-[#10161f] shadow-[0_0_20px_rgba(34,211,238,0.08)]'
                                : 'border-white/8 bg-[#0f141c] hover:border-cyan-400/18'
                            }`}
                          >
                            <div className="flex items-center gap-5">
                              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#121b25] text-white/45">
                                <Icon className="h-5 w-5" />
                              </div>
                              <div>
                                <p className="text-lg text-white sm:text-xl xl:text-2xl">{option.label}</p>
                                <p className="mt-1 text-base text-white/35">{option.description}</p>
                              </div>
                            </div>
                            <div className={`h-6 w-6 border ${isSelected ? 'border-cyan-400 bg-cyan-400' : 'border-white/20'}`}>
                              {isSelected ? <Check className="h-5 w-5 text-[#04131a]" /> : null}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="mt-10 flex flex-wrap items-center justify-center gap-10 text-sm text-white/25">
                    <div className="flex items-center gap-2">
                      <Lock className="h-4 w-4" />
                      SSL Encrypted
                    </div>
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4" />
                      PCI Compliant
                    </div>
                    <div className="flex items-center gap-2">
                      <Check className="h-4 w-4" />
                      Secure Checkout
                    </div>
                  </div>
                </div>
              ) : null}

              {currentStep === 5 ? (
                  <div className="border border-cyan-400/10 bg-[linear-gradient(180deg,rgba(9,13,20,0.94),rgba(7,10,16,0.98))] px-5 py-6 shadow-[0_0_0_1px_rgba(103,232,249,0.03)] sm:px-7 sm:py-8 xl:px-9 xl:py-10">
                    <h2 className="text-2xl font-semibold uppercase text-white sm:text-3xl xl:text-4xl">Review & Confirm</h2>
                  <p className="mt-6 text-lg text-white/45">
                    Please review your booking details before submitting. Our team will confirm within 24 hours.
                  </p>

                  <div className="mt-10 grid gap-4 xl:grid-cols-2">
                    {[
                      ['Service', STYLE_PRESETS.find((style) => style.id === selectedStyle)?.label || 'Not selected'],
                      ['Artist', selectedArtist?.name || 'Not selected'],
                      ['Date', form.date || 'Not set'],
                      ['Time', form.time || 'Not set'],
                      [
                        'Size',
                        previewMetrics
                          ? `${(detectedSize || selectedSize).label} (${previewMetrics.widthInches.toFixed(1)}" x ${previewMetrics.heightInches.toFixed(1)}")`
                          : `${selectedSize.label} (${selectedSize.range})`,
                      ],
                      ['Style', STYLE_PRESETS.find((style) => style.id === selectedStyle)?.label || 'Not set'],
                      ['Timeline', form.preferredTimeline || 'Not set'],
                      ['References', previewImage ? '1 preview image' : '0 image(s)'],
                      ['Payment', PAYMENT_OPTIONS.find((option) => option.id === paymentMethod)?.label || 'Not selected'],
                      ['Estimated Price', formatCurrency(referenceEstimate)],
                    ].map(([label, value]) => (
                      <div key={label} className="border border-cyan-400/8 bg-[#0f141c] px-6 py-5">
                        <p className="text-xs uppercase tracking-[0.3em] text-cyan-300">{label}</p>
                        <p className="mt-3 text-xl text-white sm:text-2xl xl:text-3xl">{value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {formError ? (
              <div className="mt-5 border border-cyan-400/20 bg-cyan-500/8 px-4 py-3 text-sm text-cyan-50/85">
                {formError}
              </div>
            ) : null}

            <div className="mt-10 border-t border-white/8 pt-7">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-3 text-xl text-white/65 transition hover:text-white"
                >
                  <ChevronLeft className="h-5 w-5" />
                  Back
                </button>

                <button
                  type={currentStep === 5 ? 'submit' : 'button'}
                  onClick={currentStep === 5 ? undefined : handleNext}
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-3 rounded-xl border border-cyan-400/30 bg-cyan-400 px-9 py-4 text-xl font-medium text-[#04131a] transition hover:bg-cyan-300 hover:shadow-[0_0_28px_rgba(34,211,238,0.22)] disabled:cursor-not-allowed disabled:border-cyan-400/10 disabled:bg-cyan-400/20 disabled:text-white/45"
                >
                  {currentStep === 5 ? (submitting ? 'Submitting' : 'Confirm Booking') : 'Continue'}
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-10 text-center">
            <div className="flex h-24 w-24 items-center justify-center rounded-3xl border border-cyan-400/30 bg-cyan-400/16 text-cyan-100 shadow-[0_0_32px_rgba(34,211,238,0.16)]">
              <Check className="h-10 w-10" />
            </div>
            <h2 className="mt-10 text-3xl font-semibold uppercase tracking-tight text-white sm:text-5xl xl:text-6xl 2xl:text-7xl">
              Booking Confirmed
            </h2>
            <p className="mt-8 max-w-3xl text-2xl text-white/45">
              Your appointment request has been submitted. You'll receive a confirmation within 24 hours.
            </p>

            <div className="mt-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
              {[
                ['Service', STYLE_PRESETS.find((style) => style.id === selectedStyle)?.label || '—'],
                ['Artist', selectedArtist?.name || '—'],
                ['Date', form.date || '—'],
                ['Time', form.time || '—'],
                ['Estimated Price', formatCurrency(referenceEstimate)],
                ['Deposit Paid', `$${selectedSize.deposit}`],
              ].map(([label, value]) => (
                <div key={label} className="min-w-[145px] rounded-2xl border border-cyan-400/8 bg-[#0f141c] px-6 py-5 text-left">
                  <p className="text-xs uppercase tracking-[0.3em] text-cyan-300">{label}</p>
                  <p className="mt-3 text-xl text-white sm:text-2xl xl:text-3xl">{value}</p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleBookAnother}
              className="mt-12 rounded-xl border border-cyan-400/35 px-10 py-5 text-xl uppercase tracking-[0.12em] text-cyan-300 transition hover:bg-cyan-400 hover:text-[#04131a] hover:shadow-[0_0_28px_rgba(34,211,238,0.2)]"
            >
              Book Another
            </button>
          </div>
        )}
      </section>

      <button
        type="button"
        className="fixed bottom-7 right-7 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-400 text-[#04131a] shadow-[0_18px_40px_rgba(34,211,238,0.24)] transition hover:bg-cyan-300"
      >
        <Briefcase className="h-6 w-6" />
      </button>
    </form>
  )
}
