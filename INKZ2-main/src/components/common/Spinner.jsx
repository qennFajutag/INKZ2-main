import React from 'react'

const sizeClass = {
  sm: 'h-4 w-4 border-2',
  md: 'h-8 w-8 border-2',
  lg: 'h-12 w-12 border-[3px]',
}

export default function Spinner({ className = '', label = 'Loading', size = 'md' }) {
  const ring = sizeClass[size] ?? sizeClass.md
  return (
    <div
      className={`inline-flex items-center justify-center ${className}`}
      role="status"
      aria-label={label}
    >
      <span
        className={`${ring} animate-spin rounded-full border-neutral-600 border-t-yellow-600`}
      />
    </div>
  )
}
