import React from 'react'
import Badge from '@components/common/Badge'

const PAYMENT_STATUS_META = {
  pending_quote: { label: 'Pending Quote', tone: 'gray' },
  deposit_paid: { label: 'Deposit Paid', tone: 'yellow' },
  confirmed: { label: 'Confirmed', tone: 'blue' },
  fully_paid: { label: 'Fully Paid', tone: 'green' },
  no_show: { label: 'No Show', tone: 'red' },
  refunded: { label: 'Refunded', tone: 'gray' },
  pending: { label: 'Pending', tone: 'gray' },
  failed: { label: 'Failed', tone: 'red' },
}

export default function PaymentStatus({ status }) {
  const meta = PAYMENT_STATUS_META[status] || {
    label: String(status || 'Unknown').replace(/_/g, ' '),
    tone: 'gray',
  }

  return <Badge tone={meta.tone}>{meta.label}</Badge>
}
