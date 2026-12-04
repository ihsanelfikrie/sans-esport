import {
  BracketMatchSnapshot,
  BracketZoomFocus,
  PublicBroadcastConfig,
  PublicTheme,
  getPublicTeamById,
} from './types'
import { propagatePublicBracketSnapshots } from './flowSync'
import { PublicAssetBundle, drawPublicTeamLogo } from './canvasPrimitives'

interface ZoomMorphState {
  currentCx: number
  currentCy: number
  currentScale: number
  startCx: number
  startCy: number
  startScale: number
  targetCx: number
  targetCy: number
  targetScale: number
  targetFocus: BracketZoomFocus
  startTime: number
}

const zoomStateMap = new WeakMap<HTMLCanvasElement, ZoomMorphState>()
const ZOOM_DURATION_MS = 680

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 4)
}

function getTargetCamera(
  focus: BracketZoomFocus,
  isPortrait: boolean,
  W: number,
  H: number
): { cx: number; cy: number; scale: number } {
  if (isPortrait) {
    switch (focus) {
      case 'pool_atas':
        return { cx: W / 2, cy: 520, scale: 1.52 }
      case 'pool_bawah':
        return { cx: W / 2, cy: 980, scale: 1.52 }
      case 'final':
        return { cx: W / 2, cy: 1410, scale: 1.56 }
      default:
        return { cx: W / 2, cy: H / 2, scale: 1 }
    }
  }

  switch (focus) {
    case 'pool_atas':
      return { cx: 430, cy: 530, scale: 1.48 }
    case 'pool_bawah':
      return { cx: 1490, cy: 530, scale: 1.48 }
    case 'final':
      return { cx: 960, cy: 526, scale: 1.48 }
    default:
      return { cx: W / 2, cy: H / 2, scale: 1 }
  }
}

export function drawPublicBracketScreen(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  config: PublicBroadcastConfig,
  theme: PublicTheme,
  assets: PublicAssetBundle,
  isPortrait = false
): boolean {
  const focus: BracketZoomFocus = config.bracketZoomFocus || 'full'
  const matches = propagatePublicBracketSnapshots(
    config.bracketMatchesSnapshot,
    config.teams
  )
  const byKey = new Map<string, BracketMatchSnapshot>(
    matches.map((m) => [m.key, m])
  )

  const targetCam = getTargetCamera(focus, isPortrait, W, H)
  let animating = false

  // Animate Zoom Morph per canvas element when focus changes
  const canvasEl = ctx.canvas
  let camCx = targetCam.cx
  let camCy = targetCam.cy
  let camScale = targetCam.scale

  if (canvasEl && typeof performance !== 'undefined') {
    const now = performance.now()
    let st = zoomStateMap.get(canvasEl)
    if (!st) {
      st = {
        currentCx: targetCam.cx,
        currentCy: targetCam.cy,
        currentScale: targetCam.scale,
        startCx: targetCam.cx,
        startCy: targetCam.cy,
        startScale: targetCam.scale,
        targetCx: targetCam.cx,
        targetCy: targetCam.cy,
        targetScale: targetCam.scale,
        targetFocus: focus,
        startTime: now - ZOOM_DURATION_MS,
      }
      zoomStateMap.set(canvasEl, st)
    } else if (
      st.targetFocus !== focus ||
      Math.abs(st.targetCx - targetCam.cx) > 2 ||
      Math.abs(st.targetScale - targetCam.scale) > 0.02
    ) {
      st.startCx = st.currentCx
      st.startCy = st.currentCy
      st.startScale = st.currentScale
      st.targetCx = targetCam.cx
      st.targetCy = targetCam.cy
      st.targetScale = targetCam.scale
      st.targetFocus = focus
      st.startTime = now
    }

    const elapsed = now - st.startTime
    const rawT = Math.max(0, Math.min(1, elapsed / ZOOM_DURATION_MS))
    const eased = easeOutQuart(rawT)
    st.currentCx = st.startCx + (st.targetCx - st.startCx) * eased
    st.currentCy = st.startCy + (st.targetCy - st.startCy) * eased
    st.currentScale = st.startScale + (st.targetScale - st.startScale) * eased

    camCx = st.currentCx
    camCy = st.currentCy
    camScale = st.currentScale
    animating = rawT < 1
  }

  ctx.save()

  // Clip zoomed bracket inside backdrop safe zone so zoomed cards never bleed over header logos or footer
  ctx.beginPath()
  if (isPortrait) {
    ctx.rect(24, 108, W - 48, H - 180)
  } else {
    ctx.rect(24, 96, W - 48, H - 156)
  }
  ctx.clip()

  // Apply Zoom Camera transform centered within safe area
  if (Math.abs(camScale - 1) > 0.005) {
    ctx.translate(W / 2, H / 2)
    ctx.scale(camScale, camScale)
    ctx.translate(-camCx, -camCy)
  }

  const onLight = theme.isLight
  const inkHead = onLight ? '#060B26' : '#FFFFFF'
  const subHead = onLight ? '#334155' : 'rgba(255,255,255,0.85)'

  const drawMatchCard = (
    match: BracketMatchSnapshot,
    x: number,
    y: number,
    w: number,
    h: number,
    highlightColor?: string
  ) => {
    const t1 = getPublicTeamById(config.teams, match.team1Id)
    const t2 = getPublicTeamById(config.teams, match.team2Id)
    const isActive = config.activeBracketKey === match.key
    const win1 = Boolean(match.winnerId && match.winnerId === match.team1Id)
    const win2 = Boolean(match.winnerId && match.winnerId === match.team2Id)

    ctx.save()
    // Card background
    ctx.fillStyle = '#060B26'
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 10)
    ctx.fill()

    // Active / highlight border
    ctx.lineWidth = isActive ? 3.5 : 2
    ctx.strokeStyle = isActive
      ? '#E5FD5F'
      : highlightColor || 'rgba(255,255,255,0.18)'
    ctx.stroke()

    // Top mini header strip
    const headH = 26
    ctx.fillStyle = isActive ? '#E5FD5F' : highlightColor || theme.accent
    ctx.beginPath()
    ctx.roundRect(x, y, w, headH, [10, 10, 0, 0])
    ctx.fill()

    ctx.font = '800 12px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = isActive ? '#060B26' : '#FFFFFF'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      `${match.key} · ${match.title.toUpperCase()}`,
      x + 12,
      y + headH / 2 + 1,
      w - 76
    )

    ctx.textAlign = 'right'
    ctx.fillText(`BO${match.bo}`, x + w - 12, y + headH / 2 + 1)

    const bodyH = h - headH
    const rowH = bodyH / 2

    const drawRow = (
      rowIdx: 0 | 1,
      team: ReturnType<typeof getPublicTeamById>,
      score: number,
      pen: number,
      isWinner: boolean
    ) => {
      const ry = y + headH + rowIdx * rowH
      if (isWinner) {
        ctx.fillStyle = 'rgba(229, 253, 95, 0.14)'
        ctx.fillRect(x + 2, ry + 1, w - 4, rowH - 2)
      }

      if (rowIdx === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)'
        ctx.fillRect(x + 8, ry + rowH - 1, w - 16, 1)
      }

      // Color bar
      ctx.fillStyle = team ? team.color : 'rgba(255,255,255,0.16)'
      ctx.fillRect(x + 4, ry + 7, 5, rowH - 14)

      if (team) {
        const logoSize = Math.min(28, rowH - 12)
        drawPublicTeamLogo(
          ctx,
          assets.teamLogos,
          team,
          x + 15,
          ry + (rowH - logoSize) / 2,
          logoSize
        )
        ctx.font = `${isWinner ? '900' : '700'} 16px "Cabinet Grotesk", "Stack Sans", sans-serif`
        ctx.fillStyle = isWinner ? '#E5FD5F' : '#FFFFFF'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(
          team.name.toUpperCase(),
          x + 15 + logoSize + 10,
          ry + rowH / 2 + 1,
          w - logoSize - 76
        )
      } else {
        ctx.font = '700 13px "Cabinet Grotesk", "Stack Sans", sans-serif'
        ctx.fillStyle = 'rgba(255,255,255,0.42)'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText('MENUNGGU PEMENANG', x + 18, ry + rowH / 2 + 1, w - 70)
      }

      // Score box on right
      const scBoxW = 42
      ctx.fillStyle = isWinner ? '#E5FD5F' : 'rgba(255,255,255,0.1)'
      ctx.beginPath()
      ctx.roundRect(x + w - scBoxW - 8, ry + 7, scBoxW, rowH - 14, 6)
      ctx.fill()

      ctx.font = '900 18px "Barlow Condensed", "Anton", sans-serif'
      ctx.fillStyle = isWinner ? '#060B26' : '#FFFFFF'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const penSuffix = pen > 0 ? `(${pen})` : ''
      ctx.fillText(
        `${score}${penSuffix}`,
        x + w - scBoxW / 2 - 8,
        ry + rowH / 2 + 1,
        scBoxW - 4
      )
    }

    drawRow(0, t1, match.score1, match.penScore1 || 0, win1)
    drawRow(1, t2, match.score2, match.penScore2 || 0, win2)

    ctx.restore()
  }

  const drawConnectorLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    highlight = false
  ) => {
    ctx.save()
    const midX = (x1 + x2) / 2
    ctx.strokeStyle = highlight ? '#E5FD5F' : 'rgba(255,255,255,0.45)'
    ctx.lineWidth = highlight ? 3.5 : 2.5
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(midX, y1)
    ctx.lineTo(midX, y2)
    ctx.lineTo(x2, y2)
    ctx.stroke()
    ctx.restore()
  }

  if (isPortrait) {
    // 1080x1920 Portrait Bracket Layout
    const pHeaderFade = Math.max(0, Math.min(1, 1 - (camScale - 1.05) / 0.25))
    if (pHeaderFade > 0.02) {
      ctx.save()
      ctx.globalAlpha = pHeaderFade
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      ctx.fillStyle = '#060B26'
      ctx.beginPath()
      ctx.roundRect(W / 2 - 220, 128, 440, 38, 19)
      ctx.fill()
      ctx.font = '800 15px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#E5FD5F'
      ctx.fillText(
        `${(config.eventName || 'ESPORT CUP').toUpperCase()} · ${(config.sportLabel || 'LIVE').toUpperCase()}`,
        W / 2,
        148,
        410
      )

      ctx.font = '400 66px "Anton", "Stack Sans", sans-serif'
      ctx.fillStyle = inkHead
      ctx.fillText('SKEMA TURNAMEN', W / 2, 212)

      ctx.font = '700 19px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = subHead
      ctx.fillText('8 TIM TERBAIK · PEREMPAT FINAL HINGGA GRAND FINAL', W / 2, 260)
      ctx.restore()
    }

    const qf1 = byKey.get('QF1')!
    const qf2 = byKey.get('QF2')!
    const qf3 = byKey.get('QF3')!
    const qf4 = byKey.get('QF4')!
    const sf1 = byKey.get('SF1')!
    const sf2 = byKey.get('SF2')!
    const b3 = byKey.get('B3')!
    const gf = byKey.get('GF')!

    const cardW = 460
    const cardH = 128

    // Pool Atas Label
    ctx.save()
    ctx.font = '800 16px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = '#E5FD5F'
    ctx.textAlign = 'center'
    ctx.fillText('POOL A (ATAS)', W / 2, 310)
    ctx.restore()

    drawMatchCard(qf1, 56, 332, cardW, cardH)
    drawMatchCard(qf2, W - 56 - cardW, 332, cardW, cardH)
    drawConnectorLine(56 + cardW / 2, 332 + cardH, W / 2 - 80, 496, Boolean(qf1.winnerId))
    drawConnectorLine(W - 56 - cardW / 2, 332 + cardH, W / 2 + 80, 496, Boolean(qf2.winnerId))
    drawMatchCard(sf1, W / 2 - 245, 496, 490, cardH, '#3B82F6')

    // Pool Bawah Label
    ctx.save()
    ctx.font = '800 16px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = '#E5FD5F'
    ctx.textAlign = 'center'
    ctx.fillText('POOL B (BAWAH)', W / 2, 686)
    ctx.restore()

    drawMatchCard(qf3, 56, 708, cardW, cardH)
    drawMatchCard(qf4, W - 56 - cardW, 708, cardW, cardH)
    drawConnectorLine(56 + cardW / 2, 708 + cardH, W / 2 - 80, 872, Boolean(qf3.winnerId))
    drawConnectorLine(W - 56 - cardW / 2, 708 + cardH, W / 2 + 80, 872, Boolean(qf4.winnerId))
    drawMatchCard(sf2, W / 2 - 245, 872, 490, cardH, '#E11D48')

    // Championship Section
    ctx.save()
    ctx.font = '800 17px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = '#E5FD5F'
    ctx.textAlign = 'center'
    ctx.fillText('CHAMPIONSHIP STAGE', W / 2, 1086)
    ctx.restore()

    drawMatchCard(gf, W / 2 - 280, 1112, 560, 146, '#F59E0B')
    drawMatchCard(b3, W / 2 - 250, 1286, 500, 124, '#64748B')

    // Champion banner
    const champ = getPublicTeamById(config.teams, gf.winnerId)
    ctx.save()
    ctx.fillStyle = '#060B26'
    ctx.beginPath()
    ctx.roundRect(W / 2 - 280, 1442, 560, 104, 16)
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = champ ? '#F59E0B' : 'rgba(255,255,255,0.2)'
    ctx.stroke()
    ctx.font = '800 14px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = '#FCD34D'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('JUARA 1 TURNAMEN', W / 2, 1472)
    ctx.font = '400 38px "Anton", "Stack Sans", sans-serif'
    ctx.fillStyle = '#FFFFFF'
    ctx.fillText(
      champ ? champ.name.toUpperCase() : 'MENUNGGU GRAND FINAL',
      W / 2,
      1516,
      520
    )
    ctx.restore()

    ctx.restore()
    return animating
  }

  // 1920x1080 Mirrored Landscape Bracket Layout
  // Fade out global banner smoothly when zoomed into Pool A, Pool B, or Final
  const headerFade = Math.max(0, Math.min(1, 1 - (camScale - 1.05) / 0.25))
  if (headerFade > 0.02) {
    ctx.save()
    ctx.globalAlpha = headerFade
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    ctx.fillStyle = '#060B26'
    ctx.beginPath()
    ctx.roundRect(W / 2 - 260, 108, 520, 34, 17)
    ctx.fill()
    ctx.font = '800 14px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = '#E5FD5F'
    ctx.fillText(
      `${(config.eventName || 'TURBO CUP').toUpperCase()} · ${(config.sportLabel || 'LIVE').toUpperCase()}`,
      W / 2,
      126,
      490
    )

    ctx.font = '400 58px "Anton", "Stack Sans", sans-serif'
    ctx.fillStyle = inkHead
    ctx.fillText('SKEMA TURNAMEN 8 TIM', W / 2, 182)

    ctx.font = '700 16px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = subHead
    ctx.fillText(
      'PEREMPAT FINAL · SEMI FINAL · JUARA 3 · GRAND FINAL',
      W / 2,
      224
    )
    ctx.restore()
  }

  const qf1 = byKey.get('QF1')!
  const qf2 = byKey.get('QF2')!
  const qf3 = byKey.get('QF3')!
  const qf4 = byKey.get('QF4')!
  const sf1 = byKey.get('SF1')!
  const sf2 = byKey.get('SF2')!
  const b3 = byKey.get('B3')!
  const gf = byKey.get('GF')!

  const qfW = 316
  const qfH = 142
  const sfW = 304
  const sfH = 142
  const centerW = 376

  const leftQfX = 72
  const leftSfX = 432
  const centerX = (W - centerW) / 2 // 772
  const rightSfX = W - 432 - sfW // 1184
  const rightQfX = W - 72 - qfW // 1532

  const topQfY = 302
  const botQfY = 620
  const sfY = 461

  // Wing Headers
  ctx.save()
  ctx.font = '800 14px "Cabinet Grotesk", "Stack Sans", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = onLight ? '#060B26' : '#E5FD5F'
  ctx.fillText('POOL A · PEREMPAT & SEMI FINAL', leftQfX + 340, 276)
  ctx.fillText('POOL B · PEREMPAT & SEMI FINAL', rightQfX - 18, 276)
  ctx.restore()

  // Left Wing (Pool A)
  drawMatchCard(qf1, leftQfX, topQfY, qfW, qfH)
  drawMatchCard(qf2, leftQfX, botQfY, qfW, qfH)
  drawConnectorLine(leftQfX + qfW, topQfY + qfH / 2, leftSfX, sfY + sfH / 2, Boolean(qf1.winnerId))
  drawConnectorLine(leftQfX + qfW, botQfY + qfH / 2, leftSfX, sfY + sfH / 2, Boolean(qf2.winnerId))
  drawMatchCard(sf1, leftSfX, sfY, sfW, sfH, '#3B82F6')

  // Right Wing (Pool B)
  drawMatchCard(qf3, rightQfX, topQfY, qfW, qfH)
  drawMatchCard(qf4, rightQfX, botQfY, qfW, qfH)
  drawConnectorLine(rightQfX, topQfY + qfH / 2, rightSfX + sfW, sfY + sfH / 2, Boolean(qf3.winnerId))
  drawConnectorLine(rightQfX, botQfY + qfH / 2, rightSfX + sfW, sfY + sfH / 2, Boolean(qf4.winnerId))
  drawMatchCard(sf2, rightSfX, sfY, sfW, sfH, '#E11D48')

  // Connectors SF1 & SF2 to Center Grand Final
  const gfY = 434
  const gfH = 158
  drawConnectorLine(leftSfX + sfW, sfY + sfH / 2, centerX, gfY + gfH / 2, Boolean(sf1.winnerId))
  drawConnectorLine(rightSfX, sfY + sfH / 2, centerX + centerW, gfY + gfH / 2, Boolean(sf2.winnerId))

  // Center Champion Crown Box
  const champTeam = getPublicTeamById(config.teams, gf.winnerId)
  ctx.save()
  ctx.fillStyle = '#060B26'
  ctx.beginPath()
  ctx.roundRect(centerX + 18, 294, centerW - 36, 112, 14)
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = champTeam ? '#F59E0B' : 'rgba(255,255,255,0.22)'
  ctx.stroke()

  if (champTeam) {
    drawPublicTeamLogo(ctx, assets.teamLogos, champTeam, centerX + 36, 320, 62)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = '800 13px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = '#FCD34D'
    ctx.fillText('JUARA 1 TURNAMEN', centerX + 114, 334)
    ctx.font = '400 32px "Anton", "Stack Sans", sans-serif'
    ctx.fillStyle = '#FFFFFF'
    ctx.fillText(champTeam.name.toUpperCase(), centerX + 114, 368, centerW - 160)
  } else {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '800 13px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = '#FCD34D'
    ctx.fillText('🏆 JUARA 1 TURNAMEN', W / 2, 334)
    ctx.font = '700 18px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    ctx.fillText('MENUNGGU PEMENANG GRAND FINAL', W / 2, 366)
  }
  ctx.restore()

  // Center Grand Final & Juara 3
  drawMatchCard(gf, centerX, gfY, centerW, gfH, '#F59E0B')
  drawMatchCard(b3, centerX + 14, 626, centerW - 28, 134, '#64748B')

  // Dynamic Participant Roster Legend Strip (Bottom)
  const displayTeams = config.teams.slice(0, 8)
  if (displayTeams.length > 0) {
    const stripY = 858
    const pillW = Math.min(208, Math.floor((W - 144 - (displayTeams.length - 1) * 12) / displayTeams.length))
    const totalW = displayTeams.length * pillW + (displayTeams.length - 1) * 12
    const startX = (W - totalW) / 2

    displayTeams.forEach((tm, idx) => {
      const px = startX + idx * (pillW + 12)
      ctx.save()
      ctx.fillStyle = 'rgba(6, 11, 38, 0.9)'
      ctx.beginPath()
      ctx.roundRect(px, stripY, pillW, 56, 10)
      ctx.fill()
      ctx.fillStyle = tm.color
      ctx.fillRect(px, stripY, 5, 56)

      drawPublicTeamLogo(ctx, assets.teamLogos, tm, px + 13, stripY + 11, 34)
      ctx.font = '800 14px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#FFFFFF'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(tm.name.toUpperCase(), px + 56, stripY + 23, pillW - 64)

      ctx.font = '700 11px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#94A3B8'
      ctx.fillText(tm.shortName.toUpperCase(), px + 56, stripY + 41, pillW - 64)
      ctx.restore()
    })
  }

  ctx.restore()
  return animating
}
