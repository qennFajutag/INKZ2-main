import React from 'react'
import { Banknote, Landmark, Smartphone } from 'lucide-react'

const METHOD_META = {
  gcash: {
    label: 'GCash',
    description: 'Fast mobile wallet deposit confirmation',
    icon: Smartphone,
  },
  dragonpay: {
    label: 'Dragonpay',
    description: 'Online banking / payment center flow',
    icon: Landmark,
  },
  cash: {
    label: 'Cash on Deposit',
    description: 'Studio-recorded cash deposit confirmation',
    icon: Banknote,
  },
}

export default function PaymentOptions({ value, onChange }) {
  return (
    <section className="rounded-[24px] border border-white/10 bg-[#111] p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#C1121F]">
        Payment Method
      </p>
      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {Object.entries(METHOD_META).map(([method, meta]) => {
          const Icon = meta.icon
          const selected = value === method
          return (
            <button
              key={method}
              type="button"
              onClick={() => onChange?.(method)}
              className={`rounded-2xl border p-5 text-left transition ${
                selected
                  ? 'border-[#C1121F] bg-[#1b0f12] shadow-[0_0_24px_rgba(193,18,31,0.12)]'
                  : 'border-white/8 bg-[#171717] hover:border-white/16'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className={`rounded-xl p-3 ${selected ? 'bg-[#C1121F]/15 text-[#F5F5F5]' : 'bg-white/5 text-white/65'}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-lg font-medium text-white">{meta.label}</p>
                  <p className="mt-1 text-sm leading-6 text-white/45">{meta.description}</p>
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
