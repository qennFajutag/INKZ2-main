import React from 'react'

const TONE_STYLES = {
  red: 'border-[#C1121F]/35 bg-[#C1121F]/10 text-[#F5B4B8]',
  green: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200',
  yellow: 'border-amber-500/35 bg-amber-500/10 text-amber-100',
  gray: 'border-white/12 bg-white/[0.05] text-white/60',
  blue: 'border-sky-500/35 bg-sky-500/10 text-sky-100',
}

export default function Badge({ children, tone = 'gray', className = '' }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${TONE_STYLES[tone] || TONE_STYLES.gray} ${className}`}
    >
      {children}
    </span>
  )
}
