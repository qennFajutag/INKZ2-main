import React from 'react'

function formatPeso(value) {
  const numeric = Number(value || 0)
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(Number.isNaN(numeric) ? 0 : numeric)
}

export default function DepositSummary({
  artistName,
  appointmentDate,
  appointmentTime,
  totalPrice,
  depositAmount,
  remainingBalance,
}) {
  return (
    <section className="rounded-[24px] border border-white/10 bg-[#111] p-6 shadow-[0_0_24px_rgba(193,18,31,0.08)]">
      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#C1121F]">
        Payment Summary
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/8 bg-[#171717] p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-white/35">Artist</p>
          <p className="mt-2 text-lg text-white">{artistName || 'Artist TBD'}</p>
        </div>
        <div className="rounded-2xl border border-white/8 bg-[#171717] p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-white/35">Appointment</p>
          <p className="mt-2 text-lg text-white">
            {appointmentDate || 'To be confirmed'}{appointmentTime ? ` · ${appointmentTime}` : ''}
          </p>
        </div>
        <div className="rounded-2xl border border-white/8 bg-[#171717] p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-white/35">Quoted Total</p>
          <p className="mt-2 text-xl font-semibold text-white">{formatPeso(totalPrice)}</p>
        </div>
        <div className="rounded-2xl border border-[#C1121F]/20 bg-[#1a1113] p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-white/35">Deposit Due</p>
          <p className="mt-2 text-xl font-semibold text-[#F5F5F5]">{formatPeso(depositAmount)}</p>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-white/8 bg-[#171717] p-4">
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm uppercase tracking-[0.18em] text-white/35">Remaining balance on the day</p>
          <p className="text-2xl font-semibold text-[#C1121F]">{formatPeso(remainingBalance)}</p>
        </div>
      </div>
    </section>
  )
}
