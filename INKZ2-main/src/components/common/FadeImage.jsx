import React from 'react'

export default function FadeImage({
  src,
  fallbackSrc = '',
  alt,
  className = '',
  onClick,
  loading = 'lazy',
  decoding = 'async',
}) {
  const [resolvedSrc, setResolvedSrc] = React.useState(src || fallbackSrc || '')
  const [loaded, setLoaded] = React.useState(false)

  React.useEffect(() => {
    setResolvedSrc(src || fallbackSrc || '')
    setLoaded(false)
  }, [src, fallbackSrc])

  if (!resolvedSrc) return null

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      decoding={decoding}
      onClick={onClick}
      onLoad={() => setLoaded(true)}
      onError={() => {
        if (fallbackSrc && resolvedSrc !== fallbackSrc) {
          setResolvedSrc(fallbackSrc)
          setLoaded(false)
        }
      }}
      className={`${className} transition-opacity duration-500 ease-out ${loaded ? 'opacity-100' : 'opacity-0'}`}
    />
  )
}
