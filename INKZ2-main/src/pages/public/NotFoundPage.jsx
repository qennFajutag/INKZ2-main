import React from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '@utils/constants'

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-black text-gray-100 flex flex-col items-center justify-center px-4">
      <h1 className="text-4xl font-bold mb-2">404</h1>
      <p className="text-gray-400 mb-8 text-center">This page does not exist.</p>
      <Link
        to={ROUTES.HOME}
        className="px-6 py-3 bg-yellow-600 text-black font-bold rounded-lg hover:bg-yellow-500 transition"
      >
        Back home
      </Link>
    </div>
  )
}
