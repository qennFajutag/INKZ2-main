import React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Image as ImageIcon,
  Shield,
  Users,
} from 'lucide-react'
import { getArtists } from '@services/supabase/artists.service'
import FadeImage from '@components/common/FadeImage'
import { getArtistProfileImage } from '@utils/artistImages'

const FEATURED_ARTIST_COLUMNS =
  'id, name, specialty, availability, schedule, avatar_url, gallery_images, created_at, updated_at'
const HERO_IMAGE_URL = '/hero-tattoo-artist.jpg'
const HERO_IMAGE_FALLBACK_URL =
  'https://images.unsplash.com/photo-1542728928-1413d1894ed1?auto=format&fit=crop&w=1200&q=80'

const studioCards = [
  { label: 'Pending Quotes', value: '18', detail: 'Queued for manager review' },
  { label: 'Active Artists', value: '07', detail: 'Real-time availability' },
  { label: 'Upcoming Sessions', value: '26', detail: 'Scheduled this week' },
]

const bookingSteps = [
  {
    icon: CalendarDays,
    title: 'Structured booking workspace',
    description:
      'Artist selection, time slots, timeline, and payment state handled in one controlled flow.',
  },
  {
    icon: ImageIcon,
    title: 'Tattoo preview before approval',
    description:
      'Clients can review placement and managers can verify the warped design before acceptance.',
  },
  {
    icon: Shield,
    title: 'Manager-side decision control',
    description:
      'Approve bookings, finalize sessions, track transactions, and keep session history synchronized.',
  },
]

function availabilityClass(value) {
  if (value === 'Available') return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
  if (value === 'On Session') return 'border-[#00E5FF]/36 bg-[#00E5FF]/10 text-white'
  if (value === 'Fully Booked') return 'border-sky-400/28 bg-sky-400/10 text-sky-200'
  return 'border-[#8FC9E6]/12 bg-white/[0.04] text-white/68'
}

function getArtistImage(artist) {
  return getArtistProfileImage(artist, HERO_IMAGE_URL)
}

function getAvailabilityLabel(artist, index) {
  if (artist?.availability === false) return 'Offline'

  const schedule = artist?.schedule
  const hasSchedule =
    schedule &&
    typeof schedule === 'object' &&
    !Array.isArray(schedule) &&
    Object.values(schedule).some((slots) => Array.isArray(slots) && slots.length > 0)

  if (!hasSchedule) return 'Available'

  const pattern = ['Available', 'On Session', 'Fully Booked']
  return pattern[index % pattern.length]
}

export default function LandingPage() {
  const navigate = useNavigate()
  const [featuredArtists, setFeaturedArtists] = React.useState([])
  const [heroImageSrc, setHeroImageSrc] = React.useState(HERO_IMAGE_URL)
  const [heroImageLoaded, setHeroImageLoaded] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false

    getArtists({ columns: FEATURED_ARTIST_COLUMNS, limit: 4 })
      .then((data) => {
        if (cancelled) return
        setFeaturedArtists(data || [])
      })
      .catch(() => {
        if (cancelled) return
        setFeaturedArtists([])
      })

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="ink-grid">
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(0,229,255,0.18),transparent_28%),linear-gradient(180deg,rgba(7,11,18,0.22),rgba(7,11,18,0.92))]"
        />
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.92fr_1.08fr] lg:px-8 lg:py-24">
          <div className="relative z-10 flex flex-col justify-center">
            <p className="text-xs font-semibold uppercase tracking-[0.36em] text-[#67E8F9]">
              Premium Tattoo Studio Platform
            </p>
            <h1 className="mt-6 max-w-4xl text-5xl font-semibold leading-[1.02] text-white sm:text-6xl lg:text-7xl">
              Book, manage, and review <span className="text-[#00E5FF]">tattoo sessions</span> in
              one sleek dark workspace.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-[#C9DCEA]/62 sm:text-lg">
              Deep black surfaces, neon cyan focus states, and a controlled studio workflow for
              artist schedules, tattoo previews, quotes, appointments, and session history.
            </p>

            <div className="mt-10 flex flex-wrap gap-4">
              {[
                { label: 'Start Booking', onClick: () => navigate('/signup') },
                { label: 'Browse Artists', onClick: () => navigate('/artists') },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  className="ink-button-animated inline-flex items-center gap-3 rounded-full border border-[#00E5FF]/45 bg-[#0F1723] px-6 py-3 text-sm font-semibold text-white shadow-[0_0_28px_rgba(0,229,255,0.14)] transition hover:bg-[#00D7F2] hover:text-[#061018] hover:shadow-[0_0_30px_rgba(0,229,255,0.26)]"
                >
                  {item.label}
                  <ArrowRight className="h-4 w-4" />
                </button>
              ))}
            </div>

            <div className="mt-12 grid gap-4 sm:grid-cols-3">
              {studioCards.map((card) => (
                <article key={card.label} className="ink-panel rounded-[24px] p-5">
                  <p className="text-xs uppercase tracking-[0.22em] text-white/45">{card.label}</p>
                  <p className="mt-4 text-4xl font-semibold text-white">{card.value}</p>
                  <p className="mt-2 text-sm text-[#C9DCEA]/58">{card.detail}</p>
                </article>
              ))}
            </div>
          </div>

          <div className="relative z-10">
            <div className="ink-panel ink-panel-accent overflow-hidden rounded-[32px] p-0">
              <div className="relative min-h-[640px] overflow-hidden">
                <img
                  src={heroImageSrc}
                  alt="Tattoo artist actively tattooing a client"
                  loading="eager"
                  decoding="async"
                  onLoad={() => setHeroImageLoaded(true)}
                  onError={() => {
                    if (heroImageSrc !== HERO_IMAGE_FALLBACK_URL) {
                      setHeroImageLoaded(false)
                      setHeroImageSrc(HERO_IMAGE_FALLBACK_URL)
                    }
                  }}
                  className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out ${
                    heroImageLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(7,11,18,0.08),rgba(7,11,18,0.86))]"
                />
                <div className="absolute inset-x-0 bottom-0 grid gap-4 p-5 md:grid-cols-2">
                  <div className="rounded-[22px] border border-[#8FC9E6]/12 bg-[#070B12]/72 p-4 backdrop-blur-xl">
                    <p className="text-xs uppercase tracking-[0.24em] text-[#67E8F9]">Booking Workspace</p>
                    <div className="mt-4 space-y-3">
                      <div className="rounded-2xl border border-[#8FC9E6]/10 bg-[#101923] px-4 py-3 text-sm text-[#D4E8F4]/72">
                        Artist cards, appointment forms, and live schedule blocks
                      </div>
                      <div className="rounded-2xl border border-[#8FC9E6]/10 bg-[#101923] px-4 py-3 text-sm text-[#D4E8F4]/72">
                        Tattoo preview, quote submission, and client booking review
                      </div>
                      <div className="rounded-2xl border border-[#00E5FF]/32 bg-[#00E5FF]/10 px-4 py-3 text-sm text-white">
                        Deposit state, approval workflow, and session tracking
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[22px] border border-[#8FC9E6]/12 bg-[#070B12]/72 p-4 backdrop-blur-xl">
                    <p className="text-xs uppercase tracking-[0.24em] text-[#67E8F9]">Manager Overview</p>
                    <div className="mt-4 space-y-3 text-sm text-[#D4E8F4]/72">
                      <div className="flex items-center justify-between rounded-2xl border border-[#8FC9E6]/10 bg-[#101923] px-4 py-3">
                        <span>Pending requests</span>
                        <span className="text-white">12</span>
                      </div>
                      <div className="flex items-center justify-between rounded-2xl border border-[#8FC9E6]/10 bg-[#101923] px-4 py-3">
                        <span>Upcoming sessions</span>
                        <span className="text-white">08</span>
                      </div>
                      <div className="flex items-center justify-between rounded-2xl border border-[#00E5FF]/32 bg-[#00E5FF]/10 px-4 py-3 text-white">
                        <span>Transactions requiring review</span>
                        <span>05</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <div className="grid gap-6 lg:grid-cols-3">
          {bookingSteps.map((item) => (
            <article key={item.title} className="ink-panel rounded-[28px] p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#00E5FF]/34 bg-[#00E5FF]/10 text-[#67E8F9]">
                <item.icon className="h-5 w-5" />
              </div>
              <h2 className="mt-5 text-xl font-semibold text-white">{item.title}</h2>
              <p className="mt-3 text-sm leading-7 text-[#C9DCEA]/60">{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.34em] text-[#67E8F9]">
              Featured Artists
            </p>
            <h2 className="mt-4 text-3xl font-semibold text-white sm:text-4xl">
              Dedicated artist cards with clean availability and direct booking actions.
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/artists')}
            className="ink-button-animated rounded-full border border-[#00E5FF]/45 bg-[#0F1723] px-5 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(0,229,255,0.14)] transition hover:bg-[#00D7F2] hover:text-[#061018]"
          >
            View full roster
          </button>
        </div>

        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {featuredArtists.length === 0 ? (
            <div className="md:col-span-2 xl:col-span-4 rounded-[28px] border border-[#8FC9E6]/12 bg-white/[0.02] p-6 text-sm text-white/55">
              No featured artists are available yet. Add artist profiles in the manager panel to show them here.
            </div>
          ) : (
            featuredArtists.map((artist, index) => {
              const availability = getAvailabilityLabel(artist, index)
              const image = getArtistImage(artist)

              return (
                <article
                  key={artist.id}
                  className="ink-panel overflow-hidden rounded-[28px] transition duration-300 hover:-translate-y-1 hover:border-[#00E5FF]/28 hover:shadow-[0_18px_50px_rgba(0,229,255,0.16)]"
                >
                  <div className="aspect-[4/4.6] overflow-hidden">
                    {image ? (
                      <FadeImage
                        src={image}
                        fallbackSrc={HERO_IMAGE_FALLBACK_URL}
                        alt={artist.name}
                        loading="eager"
                        decoding="async"
                        className="h-full w-full object-cover transition duration-500 hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center bg-[#101923] text-xs uppercase tracking-[0.18em] text-white/35">
                        No artist image
                      </div>
                    )}
                  </div>

                  <div className="p-6">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-xl font-semibold text-white">{artist.name}</h3>
                        <p className="mt-2 text-sm text-white/55">{artist.specialty}</p>
                      </div>
                      <span
                        className={`rounded-full border px-3 py-1 text-xs uppercase tracking-[0.16em] ${availabilityClass(
                          availability
                        )}`}
                      >
                        {availability}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate(`/artists/${artist.id}`)}
                      className="ink-button-animated mt-6 inline-flex items-center gap-3 rounded-full border border-[#00E5FF]/45 bg-[#0F1723] px-5 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(0,229,255,0.14)] transition hover:bg-[#00D7F2] hover:text-[#061018]"
                    >
                      Book Now
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              )
            })
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
        <div className="ink-panel ink-panel-accent rounded-[32px] p-6 sm:p-8">
          <div className="grid gap-8 lg:grid-cols-[0.95fr_1.05fr]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.34em] text-[#67E8F9]">
                Minimalist Admin Sections
              </p>
              <h2 className="mt-4 text-3xl font-semibold text-white sm:text-4xl">
                Quiet layout. Strong hierarchy. Real booking operations.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-7 text-[#C9DCEA]/60">
                The interface keeps cyan highlights for focus and status, soft luminous borders for
                interaction, and clear typography for managers handling appointments, quotes,
                artists, and transactions.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {[
                'Appointments and scheduling',
                'Pending quote review',
                'Artist portfolio management',
                'Transaction status tracking',
              ].map((label) => (
                <div key={label} className="rounded-[24px] border border-[#8FC9E6]/10 bg-white/[0.02] p-5">
                  <div className="flex items-center gap-3 text-white">
                    <CheckCircle2 className="h-5 w-5 text-[#67E8F9]" />
                    <span className="text-sm">{label}</span>
                  </div>
                </div>
              ))}

              <div className="sm:col-span-2 rounded-[24px] border border-[#00E5FF]/32 bg-[#00E5FF]/10 p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 text-white">
                    <Users className="h-5 w-5 text-[#67E8F9]" />
                    <span className="text-sm">Built for a premium neon-dark studio brand.</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs uppercase tracking-[0.18em] text-white/70">
                    <span className="inline-flex items-center gap-2">
                      <Clock3 className="h-4 w-4 text-[#67E8F9]" />
                      Faster triage
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <Shield className="h-4 w-4 text-[#67E8F9]" />
                      Clear workflow
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
