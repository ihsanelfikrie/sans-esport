import {
  PixelPatternStyle,
  PublicBroadcastConfig,
  PublicTeam,
  PublicTheme,
  getPublicTheme,
} from './types'

export interface PublicAssetBundle {
  headerLogo?: HTMLImageElement | null
  eventLogo?: HTMLImageElement | null
  teamLogos: Record<string, HTMLImageElement | null>
}

export function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
) {
  const natW = img.naturalWidth || img.width || boxW
  const natH = img.naturalHeight || img.height || boxH
  if (natW <= 0 || natH <= 0) return
  const scale = Math.min(boxW / natW, boxH / natH)
  const w = natW * scale
  const h = natH * scale
  const dx = boxX + (boxW - w) / 2
  const dy = boxY + (boxH - h) / 2
  ctx.drawImage(img, dx, dy, w, h)
}

export function drawPublicTeamLogo(
  ctx: CanvasRenderingContext2D,
  logos: Record<string, HTMLImageElement | null>,
  team: PublicTeam,
  x: number,
  y: number,
  size: number
) {
  const img = logos[team.id]
  if (img && img.complete && img.naturalWidth > 0) {
    drawImageContain(ctx, img, x, y, size, size)
    return
  }

  // Fallback high-contrast vector esport shield when user has not uploaded PNG yet
  ctx.save()
  const cx = x + size / 2
  const cy = y + size / 2
  const r = size * 0.44

  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.lineTo(cx + r * 0.88, cy - r * 0.62)
  ctx.lineTo(cx + r * 0.72, cy + r * 0.34)
  ctx.lineTo(cx, cy + r)
  ctx.lineTo(cx - r * 0.72, cy + r * 0.34)
  ctx.lineTo(cx - r * 0.88, cy - r * 0.62)
  ctx.closePath()
  ctx.fillStyle = team.color || '#2563EB'
  ctx.fill()

  // Diagonal highlight facet
  ctx.save()
  ctx.clip()
  ctx.fillStyle = 'rgba(255,255,255,0.14)'
  ctx.beginPath()
  ctx.moveTo(cx - r, cy - r)
  ctx.lineTo(cx + r, cy - r)
  ctx.lineTo(cx - r * 0.25, cy + r)
  ctx.lineTo(cx - r, cy + r)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  ctx.lineWidth = Math.max(2, size * 0.05)
  ctx.strokeStyle = '#FFFFFF'
  ctx.stroke()

  ctx.fillStyle = '#FFFFFF'
  ctx.font = `900 ${Math.max(11, Math.round(size * 0.28))}px "Barlow Condensed", "Anton", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(
    (team.shortName || team.name || 'TM').toUpperCase().slice(0, 4),
    cx,
    cy + size * 0.02
  )
  ctx.restore()
}

export function drawPixelStairs(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  corner: 'tr' | 'bl' | 'tl' | 'br',
  colors: [string, string, string]
) {
  const blocks: [number, number, string][] = [
    [0, 0, colors[0]],
    [1, 0, colors[1]],
    [2, 0, colors[1]],
    [3, 0, colors[2]],
    [0, 1, colors[1]],
    [1, 1, colors[2]],
    [2, 1, colors[0]],
    [0, 2, colors[2]],
    [1, 2, colors[0]],
    [0, 3, colors[1]],
  ]
  ctx.save()
  blocks.forEach(([col, row, c]) => {
    ctx.fillStyle = c
    let bx = x
    let by = y
    if (corner === 'tr') {
      bx = x - (col + 1) * cell
      by = y + row * cell
    } else if (corner === 'bl') {
      bx = x + col * cell
      by = y - (row + 1) * cell
    } else if (corner === 'tl') {
      bx = x + col * cell
      by = y + row * cell
    } else {
      bx = x - (col + 1) * cell
      by = y - (row + 1) * cell
    }
    ctx.fillRect(bx, by, cell - 1, cell - 1)
  })
  ctx.restore()
}

export function drawPixelDitherCorner(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  theme: PublicTheme,
  pattern: PixelPatternStyle,
  isPortrait = false
) {
  if (pattern === 'clean') return
  const cell = isPortrait ? 32 : 40
  const maxStep = isPortrait ? 6 : 8

  ctx.save()
  if (pattern === 'ketupat') {
    for (let r = 0; r < maxStep; r++) {
      for (let c = 0; c < maxStep - r; c++) {
        const isChecker = (r + c) % 2 === 0
        ctx.fillStyle = isChecker ? theme.dither[0] : theme.dither[1]
        ctx.globalAlpha = isChecker ? 0.62 : 0.36
        const bx = W - (c + 1) * cell
        const by = r * cell
        ctx.fillRect(bx, by, cell - 1, cell - 1)
      }
    }
    for (let r = 0; r < maxStep - 1; r++) {
      for (let c = 0; c < maxStep - 1 - r; c++) {
        const isChecker = (r + c) % 2 === 0
        ctx.fillStyle = isChecker ? theme.dither[1] : theme.dither[0]
        ctx.globalAlpha = isChecker ? 0.56 : 0.32
        const bx = c * cell
        const by = H - (r + 1) * cell
        ctx.fillRect(bx, by, cell - 1, cell - 1)
      }
    }
  } else {
    // 'bayer' corner frame
    for (let i = 0; i < 6; i++) {
      ctx.globalAlpha = 0.52 - i * 0.06
      ctx.fillStyle = i % 2 === 0 ? theme.dither[0] : theme.dither[1]
      ctx.fillRect(W - (i + 1) * cell, 0, cell - 1, cell - 1)
      ctx.fillRect(W - cell, i * cell, cell - 1, cell - 1)
      ctx.fillRect(i * cell, H - cell, cell - 1, cell - 1)
      ctx.fillRect(0, H - (i + 1) * cell, cell - 1, cell - 1)
    }
  }
  ctx.restore()
}

export function drawEventEmblemBadge(
  ctx: CanvasRenderingContext2D,
  config: PublicBroadcastConfig,
  assets: PublicAssetBundle,
  theme: PublicTheme,
  x: number,
  y: number,
  size: number
) {
  if (assets.eventLogo && assets.eventLogo.complete && assets.eventLogo.naturalWidth > 0) {
    drawImageContain(ctx, assets.eventLogo, x, y, size, size)
    return
  }

  ctx.save()
  const cx = x + size / 2
  const cy = y + size / 2
  const r = size * 0.45

  ctx.fillStyle = theme.card
  ctx.beginPath()
  ctx.roundRect(cx - r, cy - r, r * 2, r * 2, Math.max(8, size * 0.2))
  ctx.fill()

  ctx.lineWidth = Math.max(2, size * 0.05)
  ctx.strokeStyle = theme.isLight ? theme.card : 'rgba(255,255,255,0.85)'
  ctx.stroke()

  ctx.fillStyle = '#E5FD5F'
  ctx.font = `900 ${Math.max(11, Math.round(size * 0.3))}px "Barlow Condensed", "Anton", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(
    (config.eventBadgeText || 'LIVE').toUpperCase().slice(0, 6),
    cx,
    cy + 1
  )
  ctx.restore()
}

export function drawPublicBackdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  theme: PublicTheme,
  pattern: PixelPatternStyle,
  config: PublicBroadcastConfig,
  assets: PublicAssetBundle,
  isPortrait = false
) {
  ctx.fillStyle = theme.bg
  ctx.fillRect(0, 0, W, H)

  drawPixelDitherCorner(ctx, W, H, theme, pattern, isPortrait)

  const marginX = isPortrait ? 44 : 58
  const topY = isPortrait ? 34 : 30

  // TOP-LEFT HEADER (Custom Uploaded Logo + Editable Text)
  const leftText = (config.headerLeftText || '').trim()
  const hasLeftLogo = Boolean(config.headerShowLeftLogo)
  const loadedHeaderLogo =
    assets.headerLogo &&
    assets.headerLogo.complete &&
    assets.headerLogo.naturalWidth > 0
      ? assets.headerLogo
      : null

  if (hasLeftLogo || leftText) {
    ctx.save()
    let textStartX = marginX
    const logoH = isPortrait ? 46 : 44

    if (hasLeftLogo) {
      if (loadedHeaderLogo) {
        const natW = loadedHeaderLogo.naturalWidth || 120
        const natH = loadedHeaderLogo.naturalHeight || 44
        const maxW = isPortrait ? 190 : 210
        const scale = Math.min(maxW / natW, logoH / natH)
        const drawW = natW * scale
        const drawH = natH * scale
        ctx.drawImage(
          loadedHeaderLogo,
          marginX,
          topY + (logoH - drawH) / 2,
          drawW,
          drawH
        )
        textStartX = marginX + drawW + 16
      } else {
        // Sharp compact badge when header logo not uploaded yet
        const badgeW = Math.max(
          54,
          Math.min(110, (config.eventBadgeText || 'LIVE').length * 14 + 22)
        )
        ctx.fillStyle = theme.card
        ctx.beginPath()
        ctx.roundRect(marginX, topY + 2, badgeW, logoH - 4, 8)
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = theme.isLight ? theme.card : 'rgba(255,255,255,0.35)'
        ctx.stroke()

        ctx.fillStyle = '#E5FD5F'
        ctx.font = `900 ${isPortrait ? 18 : 17}px "Barlow Condensed", "Anton", sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(
          (config.eventBadgeText || 'LIVE').toUpperCase().slice(0, 6),
          marginX + badgeW / 2,
          topY + logoH / 2 + 1
        )
        textStartX = marginX + badgeW + 14
      }
    }

    if (leftText) {
      ctx.fillStyle = theme.isLight ? '#060B26' : '#FFFFFF'
      ctx.font = `800 ${isPortrait ? 15 : 15}px "Cabinet Grotesk", "Stack Sans", sans-serif`
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(
        leftText.toUpperCase(),
        textStartX,
        topY + logoH / 2 + 1,
        isPortrait ? W - textStartX - 130 : 540
      )
    }
    ctx.restore()
  }

  // TOP-RIGHT EVENT LOGO (Uploaded or Auto Badge)
  const rightSize = isPortrait ? 64 : 68
  drawEventEmblemBadge(
    ctx,
    config,
    assets,
    theme,
    W - marginX - rightSize,
    topY - 6,
    rightSize
  )

  // BOTTOM-LEFT SOCIAL FOOTER
  if (config.footerEnabled !== false && (config.footerText || '').trim()) {
    const footY = H - (isPortrait ? 48 : 34)
    const iconSize = 18
    const gap = 8
    const ink = theme.isLight ? '#060B26' : '#FFFFFF'
    let cursorX = marginX

    ctx.save()
    if (config.footerShowSocialIcons !== false) {
      ctx.strokeStyle = ink
      ctx.fillStyle = ink
      ctx.lineWidth = 1.8

      // 1. IG square icon
      const iy = footY - iconSize / 2
      ctx.beginPath()
      ctx.roundRect(cursorX, iy, iconSize, iconSize, 4)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(cursorX + iconSize / 2, footY, 4.2, 0, Math.PI * 2)
      ctx.stroke()
      cursorX += iconSize + gap

      // 2. YouTube play pill
      ctx.beginPath()
      ctx.roundRect(cursorX, iy + 2, iconSize + 4, iconSize - 4, 4)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cursorX + 9, footY - 3.5)
      ctx.lineTo(cursorX + 9, footY + 3.5)
      ctx.lineTo(cursorX + 15, footY)
      ctx.closePath()
      ctx.fill()
      cursorX += iconSize + 4 + gap

      // 3. Broadcast signal dot
      ctx.beginPath()
      ctx.arc(cursorX + 8, footY, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(cursorX + 8, footY, 8, -0.7, 0.7)
      ctx.stroke()
      cursorX += 20 + gap
    }

    ctx.fillStyle = ink
    ctx.font = `700 ${isPortrait ? 15 : 15}px "Cabinet Grotesk", "Stack Sans", sans-serif`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      config.footerText.trim(),
      cursorX,
      footY + 1,
      W - cursorX - marginX
    )
    ctx.restore()
  }
}
