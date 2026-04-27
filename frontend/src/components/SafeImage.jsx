import { useEffect, useState } from "react"

const FALLBACKS = {
  default: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 160'%3E%3Crect width='160' height='160' fill='%23e5e7eb'/%3E%3Cpath d='M44 96l24-24 20 20 16-16 28 28v20H28V112l16-16z' fill='%239ca3af'/%3E%3Ccircle cx='112' cy='52' r='16' fill='%23cbd5e1'/%3E%3C/svg%3E",
  player: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 160'%3E%3Crect width='160' height='160' fill='%23e5e7eb'/%3E%3Ccircle cx='80' cy='58' r='30' fill='%239ca3af'/%3E%3Cpath d='M28 142c8-34 32-52 52-52s44 18 52 52' fill='%239ca3af'/%3E%3C/svg%3E",
  team: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 160'%3E%3Crect width='160' height='160' rx='28' fill='%23e5e7eb'/%3E%3Cpath d='M80 24l48 18v34c0 32-20 52-48 62-28-10-48-30-48-62V42l48-18z' fill='%239ca3af'/%3E%3Cpath d='M80 44l24 9v23c0 17-9 29-24 37-15-8-24-20-24-37V53l24-9z' fill='%23f8fafc'/%3E%3C/svg%3E",
  news: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 160'%3E%3Crect width='240' height='160' fill='%23e5e7eb'/%3E%3Crect x='32' y='38' width='176' height='16' rx='4' fill='%239ca3af'/%3E%3Crect x='32' y='72' width='128' height='12' rx='4' fill='%23cbd5e1'/%3E%3Crect x='32' y='98' width='152' height='12' rx='4' fill='%23cbd5e1'/%3E%3C/svg%3E",
}

const SafeImage = ({ src, alt = "", fallback = "default", onError, ...props }) => {
  const fallbackSrc = FALLBACKS[fallback] || FALLBACKS.default
  const [imgSrc, setImgSrc] = useState(src || fallbackSrc)

  useEffect(() => {
    setImgSrc(src || fallbackSrc)
  }, [src, fallbackSrc])

  return (
    <img
      {...props}
      src={imgSrc}
      alt={alt}
      onError={(event) => {
        if (imgSrc !== fallbackSrc) {
          setImgSrc(fallbackSrc)
        }
        onError?.(event)
      }}
    />
  )
}

export default SafeImage
