/**
 * components/SansLogo.tsx
 * Logo SANS Design — pakai <img> dari /public/logo-sans.svg
 * SVG path asli fill white, jadi cocok langsung di atas background biru.
 * Untuk variant white (bg putih), pakai CSS filter invert.
 */

interface SansLogoProps {
  /** 'white' = logo putih (default, untuk bg biru), 'blue' = logo biru (untuk bg putih) */
  variant?: 'white' | 'blue'
  className?: string
  width?: number
}

export default function SansLogo({ variant = 'white', width = 52, className = '' }: SansLogoProps) {
  const height = Math.round(width * (374 / 494))

  // SVG asli fill white — untuk bg putih, pakai CSS filter agar jadi biru SANS
  const filterStyle =
    variant === 'blue'
      ? { filter: 'brightness(0) saturate(100%) invert(12%) sepia(95%) saturate(6000%) hue-rotate(235deg) brightness(85%)' }
      : {}

  return (
    <img
      src="/logo-sans.svg"
      alt="SANS Design Logo"
      width={width}
      height={height}
      className={className}
      style={filterStyle}
      draggable={false}
    />
  )
}
