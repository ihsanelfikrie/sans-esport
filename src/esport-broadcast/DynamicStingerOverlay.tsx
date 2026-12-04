'use client'

import React, { useEffect, useRef, useState } from 'react'
import { PublicBroadcastConfig, getPublicTheme } from './types'

export interface DynamicStingerOverlayProps {
  activeKey: number
  config: PublicBroadcastConfig
  aspectRatio?: '16:9' | '9:16'
  onCutPoint?: () => void
  onFinished?: () => void
}

function easeOutCubic(x: number): number {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3)
}

function easeInCubic(x: number): number {
  return Math.pow(Math.max(0, Math.min(1, x)), 3)
}

export default function DynamicStingerOverlay({
  activeKey,
  config,
  aspectRatio = '16:9',
  onCutPoint,
  onFinished,
}: DynamicStingerOverlayProps) {
  const [visible, setVisible] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const cutFiredRef = useRef(false)
  const finishedRef = useRef(false)
  const logoImgRef = useRef<HTMLImageElement | null>(null)
  const logoSrcRef = useRef<string>('')
  const onCutRef = useRef(onCutPoint)
  const onFinishRef = useRef(onFinished)

  onCutRef.current = onCutPoint
  onFinishRef.current = onFinished

  // Preload custom event logo if configured
  useEffect(() => {
    const src = (config.eventLogoUrl || '').trim()
    if (!src) {
      logoImgRef.current = null
      logoSrcRef.current = ''
      return
    }
    if (logoSrcRef.current === src && logoImgRef.current) return
    logoSrcRef.current = src
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (logoSrcRef.current === src) {
        logoImgRef.current = img
      }
    }
    img.onerror = () => {
      if (logoSrcRef.current === src) {
        logoImgRef.current = null
      }
    }
    img.src = src
  }, [config.eventLogoUrl])

  const stingerEnabled = config.stingerEnabled !== false && config.stingerMode !== 'off'
  const isVideoMode = stingerEnabled && config.stingerMode === 'video_wipe'
  const speed = config.stingerSpeed || 1.4

  const resolvedVideoSrc =
    (config.stingerCustomVideoUrl || '').trim() ||
    (aspectRatio === '9:16'
      ? '/transitions/stinger_pixel_wipe_portrait.webm'
      : '/transitions/stinger_pixel_wipe.webm')

  useEffect(() => {
    if (!activeKey || !stingerEnabled) {
      setVisible(false)
      return
    }

    cutFiredRef.current = false
    finishedRef.current = false
    setVisible(true)

    const fireCut = () => {
      if (cutFiredRef.current) return
      cutFiredRef.current = true
      onCutRef.current?.()
    }

    const fireDone = () => {
      if (finishedRef.current) return
      finishedRef.current = true
      setVisible(false)
      onFinishRef.current?.()
    }

    if (isVideoMode) {
      const vid = videoRef.current
      const safetyCutTimer = window.setTimeout(fireCut, Math.round(450 / speed))
      const safetyEndTimer = window.setTimeout(fireDone, Math.round(2100 / speed))

      if (vid) {
        try {
          vid.currentTime = 0
          vid.playbackRate = speed
          const p = vid.play()
          if (p && typeof p.catch === 'function') {
            p.catch(() => {
              fireCut()
              window.setTimeout(fireDone, 180)
            })
          }
        } catch {
          fireCut()
          window.setTimeout(fireDone, 180)
        }
      }

      return () => {
        window.clearTimeout(safetyCutTimer)
        window.clearTimeout(safetyEndTimer)
      }
    }

    // Native Dynamic Branded Pixel-Wipe Engine (Works reliably everywhere + custom colors/logo)
    const theme = getPublicTheme(config.themeId, config.customThemeHex)
    const logicalW = aspectRatio === '9:16' ? 720 : 1280
    const logicalH = aspectRatio === '9:16' ? 1280 : 720
    const totalDuration = Math.round(1220 / speed)
    const startTime = performance.now()
    let rafId = 0

    const cols = aspectRatio === '9:16' ? 12 : 20
    const rows = aspectRatio === '9:16' ? 20 : 12
    const cellW = Math.ceil(logicalW / cols)
    const cellH = Math.ceil(logicalH / rows)

    const drawFrame = (now: number) => {
      const elapsed = now - startTime
      const p = Math.max(0, Math.min(1, elapsed / totalDuration))
      const canvas = canvasRef.current
      if (!canvas) {
        if (p < 1) {
          rafId = requestAnimationFrame(drawFrame)
        } else {
          fireCut()
          fireDone()
        }
        return
      }

      if (canvas.width !== logicalW || canvas.height !== logicalH) {
        canvas.width = logicalW
        canvas.height = logicalH
      }
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      ctx.clearRect(0, 0, logicalW, logicalH)

      if (p >= 0.44) {
        fireCut()
      }

      // Background wipe progress:
      // 0..0.34 -> blocks sweep in
      // 0.34..0.64 -> full solid branded curtain hold
      // 0.64..1.0 -> blocks sweep out to right/diagonal
      const inPhase = p <= 0.5
      const wipeInP = Math.min(1, p / 0.34)
      const wipeOutP = Math.max(0, (p - 0.64) / 0.36)

      // Solid accent under-layer during hold
      if (p > 0.28 && p < 0.72) {
        const holdAlpha =
          p < 0.34
            ? (p - 0.28) / 0.06
            : p > 0.64
              ? (0.72 - p) / 0.08
              : 1
        ctx.save()
        ctx.globalAlpha = Math.max(0, Math.min(1, holdAlpha))
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, logicalW, logicalH)
        ctx.restore()
      }

      // Draw pixel mosaic tiles
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const diagOrder = (c / cols) * 0.68 + (r / rows) * 0.22 + (((r * 7 + c * 13) % 5) * 0.02)
          let tileCover = 0
          if (inPhase) {
            const local = (wipeInP * 1.35 - diagOrder) / 0.35
            tileCover = easeOutCubic(local)
          } else {
            const localOut = (wipeOutP * 1.35 - diagOrder) / 0.35
            tileCover = 1 - easeInCubic(localOut)
          }

          if (tileCover <= 0.01) continue
          const isAccentBand = (r + c) % 4 === 0
          const isAltTile = (r * 3 + c * 5) % 7 === 0
          ctx.fillStyle = isAltTile
            ? theme.accentAlt
            : isAccentBand
              ? theme.accent
              : theme.bg

          const w = Math.ceil(cellW * Math.min(1, tileCover + 0.04))
          const h = Math.ceil(cellH * Math.min(1, tileCover + 0.04))
          const x = c * cellW + (inPhase ? 0 : cellW - w)
          const y = r * cellH
          ctx.fillRect(x, y, w, h)
        }
      }

      // Draw dark frame stripe & brand emblem during middle hold
      const brandVis =
        p < 0.24
          ? 0
          : p < 0.38
            ? easeOutCubic((p - 0.24) / 0.14)
            : p <= 0.62
              ? 1
              : p < 0.78
                ? 1 - easeInCubic((p - 0.62) / 0.16)
                : 0

      if (brandVis > 0.02) {
        const cx = logicalW / 2
        const cy = logicalH / 2
        const logoScale = 0.88 + brandVis * 0.12

        ctx.save()
        ctx.globalAlpha = brandVis
        ctx.translate(cx, cy)
        ctx.scale(logoScale, logoScale)

        // Contrast backdrop strip behind center mark
        ctx.fillStyle = theme.card
        const pillW = Math.min(logicalW - 100, 620)
        const pillH = aspectRatio === '9:16' ? 280 : 210
        ctx.beginPath()
        ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 22)
        ctx.fill()

        ctx.lineWidth = 4
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'
        ctx.stroke()

        const loadedImg = logoImgRef.current
        if (loadedImg && loadedImg.complete && loadedImg.naturalWidth > 0) {
          const maxBox = 98
          const ratio = loadedImg.naturalWidth / loadedImg.naturalHeight
          const drawW = ratio >= 1 ? maxBox : maxBox * ratio
          const drawH = ratio >= 1 ? maxBox / ratio : maxBox
          ctx.drawImage(loadedImg, -drawW / 2, -pillH / 2 + 22, drawW, drawH)
        } else {
          // Sharp dynamic octagon monogram badge
          ctx.fillStyle = theme.bg
          ctx.beginPath()
          ctx.roundRect(-52, -pillH / 2 + 24, 104, 72, 16)
          ctx.fill()
          ctx.strokeStyle = '#FFFFFF'
          ctx.lineWidth = 3
          ctx.stroke()

          ctx.fillStyle = theme.bannerText
          ctx.font = '900 30px "Barlow Condensed", "Arial Black", sans-serif'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(
            (config.eventBadgeText || 'LIVE').toUpperCase().slice(0, 6),
            0,
            -pillH / 2 + 60
          )
        }

        // Event Name
        ctx.fillStyle = '#FFFFFF'
        ctx.font = '900 42px "Barlow Condensed", "Arial Black", sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(
          (config.eventName || 'ESPORT BROADCAST').toUpperCase().slice(0, 32),
          0,
          38,
          pillW - 48
        )

        // Sub label strip
        ctx.fillStyle = theme.accentAlt
        ctx.font = '800 18px "Inter", "Arial", sans-serif'
        ctx.fillText(
          (config.sportLabel || config.eventRightSub || 'LIVE STREAMING').toUpperCase().slice(0, 36),
          0,
          76
        )

        ctx.restore()
      }

      if (p < 1) {
        rafId = requestAnimationFrame(drawFrame)
      } else {
        fireCut()
        fireDone()
      }
    }

    rafId = requestAnimationFrame(drawFrame)
    return () => cancelAnimationFrame(rafId)
  }, [
    activeKey,
    stingerEnabled,
    isVideoMode,
    speed,
    aspectRatio,
    config.themeId,
    config.customThemeHex,
    config.eventBadgeText,
    config.eventName,
    config.sportLabel,
    config.eventRightSub,
  ])

  if (!visible || !stingerEnabled) return null

  return (
    <div
      className="fixed inset-0 z-[999] pointer-events-none select-none overflow-hidden"
      aria-hidden="true"
    >
      {isVideoMode ? (
        <video
          ref={videoRef}
          src={resolvedVideoSrc}
          muted
          playsInline
          autoPlay
          className="w-full h-full object-cover"
          onTimeUpdate={(e) => {
            const vid = e.currentTarget
            if (vid.duration && vid.currentTime >= vid.duration * 0.44 && !cutFiredRef.current) {
              cutFiredRef.current = true
              onCutRef.current?.()
            }
          }}
          onEnded={() => {
            if (!cutFiredRef.current) {
              cutFiredRef.current = true
              onCutRef.current?.()
            }
            if (!finishedRef.current) {
              finishedRef.current = true
              setVisible(false)
              onFinishRef.current?.()
            }
          }}
          onError={() => {
            if (!cutFiredRef.current) {
              cutFiredRef.current = true
              onCutRef.current?.()
            }
            if (!finishedRef.current) {
              finishedRef.current = true
              setVisible(false)
              onFinishRef.current?.()
            }
          }}
        />
      ) : (
        <canvas ref={canvasRef} className="w-full h-full block" />
      )}
    </div>
  )
}
