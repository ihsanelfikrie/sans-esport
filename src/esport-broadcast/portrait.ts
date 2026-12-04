import {
  PublicBroadcastConfig,
  getPublicTeamById,
  getPublicTheme,
} from './types'
import { isFootballPreset } from './flowSync'
import {
  PublicAssetBundle,
  drawPixelStairs,
  drawPublicBackdrop,
  drawPublicTeamLogo,
} from './canvasPrimitives'
import { drawPublicBracketScreen } from './bracket'

export function renderPublicPortraitBroadcast(
  ctx: CanvasRenderingContext2D,
  config: PublicBroadcastConfig,
  assets: PublicAssetBundle,
  options: {
    forExport?: boolean
    showSimBg?: boolean
  } = {}
): boolean {
  const { forExport = false, showSimBg = false } = options
  const W = 1080
  const H = 1920
  const theme = getPublicTheme(config.themeId, config.customThemeHex)
  const onLight = theme.isLight

  const t1 = getPublicTeamById(config.teams, config.team1Id) || config.teams[0]
  const t2 =
    getPublicTeamById(config.teams, config.team2Id) ||
    config.teams[1] ||
    config.teams[0]
  const m2t1 =
    getPublicTeamById(config.teams, config.m2Team1Id) ||
    config.teams[2] ||
    t1
  const m2t2 =
    getPublicTeamById(config.teams, config.m2Team2Id) ||
    config.teams[3] ||
    t2

  const side1Color =
    config.hudSideColorMode === 'esport'
      ? '#1D4ED8'
      : config.hudSideColorMode === 'theme'
        ? theme.accentAlt
        : t1.color
  const side2Color =
    config.hudSideColorMode === 'esport'
      ? '#DC2626'
      : config.hudSideColorMode === 'theme'
        ? theme.accent
        : t2.color

  if (config.mode === 'scoreboard') {
    ctx.clearRect(0, 0, W, H)
    if (!forExport && showSimBg) {
      ctx.save()
      ctx.fillStyle = '#0F172A'
      ctx.fillRect(0, 0, W, H)
      ctx.fillStyle = 'rgba(255,255,255,0.05)'
      ctx.font = '900 44px "Anton", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('AREA FEED GAME 9:16 TRANSPARAN', W / 2, H / 2)
      ctx.restore()
    }

    // Compact Portrait Top Scoreboard Bar
    const barW = Math.min(980, Math.round(920 * ((config.hudScale || 100) / 100)))
    const barX = (W - barW) / 2
    const topY = Math.max(20, config.hudTopOffset || 36)
    const mainH = 74
    const stripH = 30

    ctx.save()
    // Top stage pill
    ctx.fillStyle = '#060B26'
    ctx.fillRect(barX + barW * 0.12, topY, barW * 0.76, stripH)
    ctx.font = '800 14px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = '#E5FD5F'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      `${(config.eventName || 'ESPORT LIVE').toUpperCase()} · ${config.roundLabel.toUpperCase()}`,
      W / 2,
      topY + stripH / 2 + 1,
      barW * 0.72
    )

    const y = topY + stripH
    const wingW = Math.round((barW - 110) / 2)
    // Left Wing
    ctx.fillStyle = side1Color
    ctx.fillRect(barX, y, wingW, mainH)
    drawPublicTeamLogo(ctx, assets.teamLogos, t1, barX + 12, y + 11, 52)
    ctx.font = '400 32px "Anton", "Stack Sans", sans-serif'
    ctx.fillStyle = '#FFFFFF'
    ctx.textAlign = 'left'
    ctx.fillText(t1.name.toUpperCase(), barX + 74, y + mainH / 2 + 2, wingW - 140)
    // Score 1
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(barX + wingW - 58, y, 58, mainH)
    ctx.font = '400 46px "Anton", "Stack Sans", sans-serif'
    ctx.fillStyle = side1Color
    ctx.textAlign = 'center'
    ctx.fillText(`${config.score1}`, barX + wingW - 29, y + mainH / 2 + 2)

    // Center Badge
    ctx.fillStyle = '#060B26'
    ctx.fillRect(barX + wingW, y, 110, mainH)
    ctx.font = '800 13px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = '#E5FD5F'
    ctx.fillText(config.gameLabel.toUpperCase(), W / 2, y + 26, 98)
    ctx.font = '700 12px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = '#CBD5E1'
    ctx.fillText(
      isFootballPreset(config) ? (config.sportLabel || 'LIVE').toUpperCase() : `BO${config.boFormat}`,
      W / 2,
      y + 50,
      98
    )

    // Right Wing
    const rx = barX + wingW + 110
    ctx.fillStyle = side2Color
    ctx.fillRect(rx, y, wingW, mainH)
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(rx, y, 58, mainH)
    ctx.font = '400 46px "Anton", "Stack Sans", sans-serif'
    ctx.fillStyle = side2Color
    ctx.textAlign = 'center'
    ctx.fillText(`${config.score2}`, rx + 29, y + mainH / 2 + 2)

    drawPublicTeamLogo(ctx, assets.teamLogos, t2, rx + wingW - 64, y + 11, 52)
    ctx.font = '400 32px "Anton", "Stack Sans", sans-serif'
    ctx.fillStyle = '#FFFFFF'
    ctx.textAlign = 'right'
    ctx.fillText(t2.name.toUpperCase(), rx + wingW - 74, y + mainH / 2 + 2, wingW - 140)

    if (
      config.penaltyEnabled ||
      (config.penScore1 || 0) > 0 ||
      (config.penScore2 || 0) > 0
    ) {
      ctx.fillStyle = '#060B26'
      ctx.fillRect(W / 2 - 190, y + mainH, 380, 34)
      ctx.font = '800 15px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#E5FD5F'
      ctx.textAlign = 'center'
      ctx.fillText(
        `ADU PENALTI : ${config.penScore1 ?? 0} - ${config.penScore2 ?? 0}`,
        W / 2,
        y + mainH + 18
      )
    }

    if (config.showTicker && (config.tickerText || '').trim()) {
      ctx.fillStyle = '#060B26'
      ctx.fillRect(0, H - 56, W, 56)
      ctx.fillStyle = theme.accent
      ctx.fillRect(0, H - 56, W, 4)
      ctx.font = '800 16px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#FFFFFF'
      ctx.textAlign = 'center'
      ctx.fillText(config.tickerText.toUpperCase(), W / 2, H - 27, W - 48)
    }

    ctx.restore()
    return false
  }

  // Opaque modes draw Portrait Backdrop first
  drawPublicBackdrop(ctx, W, H, theme, config.patternStyle, config, assets, true)

  if (config.mode === 'bracket') {
    return drawPublicBracketScreen(ctx, W, H, config, theme, assets, true)
  }

  if (config.mode === 'matchup') {
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    // Top Event Tag
    ctx.fillStyle = '#060B26'
    ctx.beginPath()
    ctx.roundRect(W / 2 - 260, 148, 520, 42, 21)
    ctx.fill()
    ctx.font = '800 17px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = '#E5FD5F'
    ctx.fillText(
      `${(config.eventName || 'TURBO CUP').toUpperCase()} · ${(config.sportLabel || 'LIVE').toUpperCase()}`,
      W / 2,
      170,
      490
    )

    ctx.font = '400 74px "Anton", "Stack Sans", sans-serif'
    ctx.fillStyle = onLight ? '#060B26' : '#FFFFFF'
    ctx.fillText(config.roundLabel.toUpperCase(), W / 2, 250, 960)

    ctx.font = '700 22px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = onLight ? '#334155' : 'rgba(255,255,255,0.88)'
    ctx.fillText(
      isFootballPreset(config)
        ? `${config.gameLabel.toUpperCase()} · ${config.sportLabel.toUpperCase()}`
        : `BEST OF ${config.boFormat} · ${config.gameLabel.toUpperCase()}`,
      W / 2,
      306,
      920
    )

    // Team 1 Card (Top)
    const cardW = 860
    const cardH = 380
    const cardX = (W - cardW) / 2
    const t1Y = 392
    const t2Y = 1048

    const drawTeamMatchupCard = (
      tm: typeof t1,
      y: number,
      accentBar: string,
      sideTitle: string
    ) => {
      ctx.fillStyle = '#060B26'
      ctx.beginPath()
      ctx.roundRect(cardX, y, cardW, cardH, 24)
      ctx.fill()
      ctx.fillStyle = accentBar
      ctx.fillRect(cardX, y, 16, cardH)

      drawPublicTeamLogo(ctx, assets.teamLogos, tm, cardX + 56, y + 65, 250)

      ctx.textAlign = 'left'
      ctx.font = '800 18px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#E5FD5F'
      ctx.fillText(sideTitle, cardX + 344, y + 116)

      ctx.font = '400 84px "Anton", "Stack Sans", sans-serif'
      ctx.fillStyle = '#FFFFFF'
      ctx.fillText(tm.name.toUpperCase(), cardX + 344, y + 196, cardW - 380)

      ctx.font = '700 24px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#CBD5E1'
      ctx.fillText(tm.fullName, cardX + 344, y + 266, cardW - 380)
    }

    drawTeamMatchupCard(t1, t1Y, side1Color, 'TIM 1 · SISI KIRI')
    drawTeamMatchupCard(t2, t2Y, side2Color, 'TIM 2 · SISI KANAN')

    // VS Center Diamond
    const vsY = (t1Y + cardH + t2Y) / 2
    ctx.save()
    ctx.translate(W / 2, vsY)
    ctx.rotate(Math.PI / 4)
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(-74, -74, 148, 148)
    ctx.lineWidth = 6
    ctx.strokeStyle = theme.accent
    ctx.strokeRect(-74, -74, 148, 148)
    ctx.restore()

    ctx.textAlign = 'center'
    ctx.font = '400 72px "Anton", "Stack Sans", sans-serif'
    ctx.fillStyle = '#060B26'
    ctx.fillText('VS', W / 2, vsY + 4)

    // Bottom Match Note Banner
    if ((config.matchNote || '').trim()) {
      ctx.fillStyle = onLight ? '#060B26' : '#FFFFFF'
      ctx.beginPath()
      ctx.roundRect(W / 2 - 420, 1524, 840, 74, 16)
      ctx.fill()
      ctx.font = '800 22px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = onLight ? '#FFFFFF' : '#060B26'
      ctx.fillText(config.matchNote.toUpperCase(), W / 2, 1562, 790)
    }

    ctx.restore()
    return false
  }

  if (config.mode === 'break' || config.mode === 'winner') {
    const isWinnerMode = config.mode === 'winner'
    const isPes = isFootballPreset(config)
    const titleInk = onLight ? '#060B26' : '#FFFFFF'
    const subInk = onLight ? '#334155' : 'rgba(255,255,255,0.9)'
    const numInk = theme.accent

    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    ctx.font = '800 20px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = subInk
    ctx.fillText(
      `${(config.eventName || 'TURBO CUP').toUpperCase()} · ${config.roundLabel.toUpperCase()}`,
      W / 2,
      176,
      940
    )

    const headline = isWinnerMode
      ? isPes
        ? 'FULL TIME'
        : 'MATCH WINNER'
      : config.breakTitle.toUpperCase()
    ctx.font = `400 ${headline.length > 18 ? 78 : 108}px "Anton", "Stack Sans", sans-serif`
    ctx.fillStyle = titleInk
    ctx.fillText(headline, W / 2, 266, 980)

    if (!isWinnerMode && (config.breakSubtitle || '').trim()) {
      ctx.font = '700 24px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = subInk
      ctx.fillText(config.breakSubtitle, W / 2, 344, 920)
    } else if (isWinnerMode) {
      const winTeam = config.winnerSide === 2 ? t2 : t1
      ctx.fillStyle = '#060B26'
      ctx.beginPath()
      ctx.roundRect(W / 2 - 260, 324, 520, 52, 26)
      ctx.fill()
      ctx.font = '800 22px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#E5FD5F'
      ctx.fillText(`🏆 ${winTeam.name.toUpperCase()} MENANG`, W / 2, 351, 480)
    }

    // Center Split Pure-White Cards
    const cardW = 410
    const cardH = 420
    const gap = 22
    const leftCardX = W / 2 - gap / 2 - cardW
    const rightCardX = W / 2 + gap / 2
    const cardTopY = 516

    ctx.shadowColor = 'rgba(0,0,0,0.16)'
    ctx.shadowBlur = 32
    ctx.shadowOffsetY = 14
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(leftCardX, cardTopY, cardW, cardH)
    ctx.fillRect(rightCardX, cardTopY, cardW, cardH)
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0

    // Center Diamond Divider
    ctx.save()
    ctx.translate(W / 2, cardTopY + cardH / 2)
    ctx.rotate(Math.PI / 4)
    ctx.fillStyle = theme.bg
    ctx.fillRect(-32, -32, 64, 64)
    ctx.restore()

    // Giant Red/Theme Score Numbers inside White Cards
    ctx.font = '400 290px "Anton", "Stack Sans", sans-serif'
    ctx.fillStyle = numInk
    ctx.fillText(String(config.score1), leftCardX + cardW / 2, cardTopY + cardH / 2 + 12)
    ctx.fillText(String(config.score2), rightCardX + cardW / 2, cardTopY + cardH / 2 + 12)

    // Large Team Logos Flanking/Below Cards
    drawPublicTeamLogo(ctx, assets.teamLogos, t1, leftCardX + 105, 996, 200)
    drawPublicTeamLogo(ctx, assets.teamLogos, t2, rightCardX + 105, 996, 200)

    ctx.font = '400 58px "Anton", "Stack Sans", sans-serif'
    ctx.fillStyle = titleInk
    ctx.fillText(t1.name.toUpperCase(), leftCardX + cardW / 2, 1246, 390)
    ctx.fillText(t2.name.toUpperCase(), rightCardX + cardW / 2, 1246, 390)

    if (
      (Boolean(config.penaltyEnabled) ||
        (config.penScore1 || 0) > 0 ||
        (config.penScore2 || 0) > 0) &&
      config.score1 === config.score2
    ) {
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(W / 2 - 250, 1320, 500, 54)
      ctx.font = '800 22px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = numInk
      ctx.fillText(
        `PENALTI : ${config.penScore1 ?? 0} - ${config.penScore2 ?? 0}`,
        W / 2,
        1348
      )
    }

    if (isWinnerMode && (config.winnerNote || '').trim()) {
      ctx.fillStyle = '#060B26'
      ctx.beginPath()
      ctx.roundRect(W / 2 - 440, 1410, 880, 74, 16)
      ctx.fill()
      ctx.font = '800 22px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#E5FD5F'
      ctx.fillText(config.winnerNote.toUpperCase(), W / 2, 1448, 830)
    }

    ctx.restore()
    return false
  }

  if (config.mode === 'caster') {
    const holes: { x: number; y: number; w: number; h: number; label: string }[] = []

    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '400 58px "Anton", "Stack Sans", sans-serif'
    ctx.fillStyle = onLight ? '#060B26' : '#FFFFFF'
    ctx.fillText(config.casterTitle.toUpperCase(), W / 2, 178, 960)
    ctx.restore()

    if (config.casterLayout === 'dual_caster') {
      const cw = 880
      const ch = 495 // 16:9
      const cx = (W - cw) / 2
      holes.push(
        { x: cx, y: 248, w: cw, h: ch, label: 'KAMERA CASTER 1 (TRANSPARAN)' },
        { x: cx, y: 896, w: cw, h: ch, label: 'KAMERA CASTER 2 (TRANSPARAN)' }
      )
      const drawCamLabel = (y: number, name: string, role: string, accent: string) => {
        ctx.save()
        ctx.lineWidth = 4
        ctx.strokeStyle = accent
        ctx.strokeRect(cx - 2, y - 2, cw + 4, ch + 4)
        ctx.fillStyle = '#060B26'
        ctx.fillRect(cx, y + ch + 10, cw, 78)
        ctx.fillStyle = accent
        ctx.fillRect(cx, y + ch + 10, 12, 78)
        ctx.font = '800 28px "Cabinet Grotesk", "Stack Sans", sans-serif'
        ctx.fillStyle = '#FFFFFF'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(name.toUpperCase(), cx + 30, y + ch + 38)
        ctx.font = '700 15px "Cabinet Grotesk", "Stack Sans", sans-serif'
        ctx.fillStyle = '#E5FD5F'
        ctx.fillText(role.toUpperCase(), cx + 30, y + ch + 68)
        ctx.restore()
      }
      drawCamLabel(248, config.caster1Name, config.caster1Role, '#3B82F6')
      drawCamLabel(896, config.caster2Name || 'CASTER 2', config.caster2Role, theme.accent)
    } else {
      const cw = 920
      const ch = 518
      const cx = (W - cw) / 2
      const cy = 266
      holes.push({ x: cx, y: cy, w: cw, h: ch, label: 'KAMERA CASTER (16:9 TRANSPARAN)' })
      ctx.save()
      ctx.lineWidth = 4
      ctx.strokeStyle = theme.accent
      ctx.strokeRect(cx - 2, cy - 2, cw + 4, ch + 4)
      ctx.fillStyle = '#060B26'
      ctx.fillRect(cx, cy + ch + 16, cw, 110)
      ctx.fillStyle = theme.accent
      ctx.fillRect(cx, cy + ch + 16, 14, 110)
      ctx.font = '800 32px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#FFFFFF'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      const names = config.caster2Name.trim()
        ? `${config.caster1Name.toUpperCase()} & ${config.caster2Name.toUpperCase()}`
        : config.caster1Name.toUpperCase()
      ctx.fillText(names, cx + 34, cy + ch + 54, cw - 68)
      ctx.font = '700 17px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#E5FD5F'
      ctx.fillText(config.caster1Role.toUpperCase(), cx + 34, cy + ch + 92)
      ctx.restore()
    }

    // Score Summary Card near bottom
    ctx.save()
    ctx.fillStyle = '#060B26'
    ctx.beginPath()
    ctx.roundRect(100, 1536, W - 200, 180, 18)
    ctx.fill()
    if (config.casterShowDualInfo) {
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '800 18px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#E5FD5F'
      ctx.fillText('2 MATCH BERJALAN BERSAMAAN', W / 2, 1568)
      ctx.font = '800 32px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#FFFFFF'
      ctx.fillText(
        `M1: ${t1.name.toUpperCase()}  ${config.score1} - ${config.score2}  ${t2.name.toUpperCase()}`,
        W / 2,
        1622,
        W - 250
      )
      ctx.fillStyle = '#E5FD5F'
      ctx.fillText(
        `M2: ${m2t1.name.toUpperCase()}  ${config.m2Score1} - ${config.m2Score2}  ${m2t2.name.toUpperCase()}`,
        W / 2,
        1676,
        W - 250
      )
    } else {
      drawPublicTeamLogo(ctx, assets.teamLogos, t1, 146, 1582, 88)
      drawPublicTeamLogo(ctx, assets.teamLogos, t2, W - 146 - 88, 1582, 88)
      ctx.font = '400 72px "Anton", "Stack Sans", sans-serif'
      ctx.fillStyle = '#E5FD5F'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(`${config.score1} : ${config.score2}`, W / 2, 1628)
      ctx.font = '800 22px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#FFFFFF'
      ctx.fillText(`${t1.name.toUpperCase()}  vs  ${t2.name.toUpperCase()}`, W / 2, 1688, W - 260)
    }
    ctx.restore()

    holes.forEach((h) => {
      ctx.clearRect(h.x, h.y, h.w, h.h)
      if (!forExport && showSimBg) {
        ctx.save()
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
        ctx.fillRect(h.x, h.y, h.w, h.h)
        ctx.font = 'bold 20px "Stack Sans", sans-serif'
        ctx.fillStyle = 'rgba(229, 253, 95, 0.72)'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(h.label, h.x + h.w / 2, h.y + h.h / 2)
        ctx.restore()
      }
    })
    return false
  }

  // MODE DUAL IN PORTRAIT (2 stacked 16:9 games + optional caster cam)
  const gameW = 928
  const gameH = 522
  const gx = (W - gameW) / 2
  const g1BarY = 172
  const g1Y = g1BarY + 64
  const g2BarY = 788
  const g2Y = g2BarY + 64

  const drawPortraitMiniHeader = (
    y: number,
    a: typeof t1,
    b: typeof t2,
    sA: number,
    sB: number,
    label: string
  ) => {
    ctx.save()
    ctx.fillStyle = '#060B26'
    ctx.fillRect(gx, y, gameW, 58)
    drawPublicTeamLogo(ctx, assets.teamLogos, a, gx + 14, y + 7, 44)
    drawPublicTeamLogo(ctx, assets.teamLogos, b, gx + gameW - 58, y + 7, 44)
    ctx.font = '800 22px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = '#FFFFFF'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(`${a.name} (${sA})`, gx + 70, y + 30, 300)
    ctx.textAlign = 'right'
    ctx.fillText(`(${sB}) ${b.name}`, gx + gameW - 70, y + 30, 300)
    ctx.textAlign = 'center'
    ctx.font = '800 14px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.fillStyle = '#E5FD5F'
    ctx.fillText(label.toUpperCase(), W / 2, y + 30, 220)
    ctx.restore()
  }

  drawPortraitMiniHeader(
    g1BarY,
    t1,
    t2,
    config.score1,
    config.score2,
    `${config.roundLabel}`
  )
  drawPortraitMiniHeader(
    g2BarY,
    m2t1,
    m2t2,
    config.m2Score1,
    config.m2Score2,
    `${config.m2RoundLabel}`
  )

  const dHoles: { x: number; y: number; w: number; h: number; label: string }[] = [
    { x: gx, y: g1Y, w: gameW, h: gameH, label: 'LAYAR GAME 1 (16:9 TRANSPARAN)' },
    { x: gx, y: g2Y, w: gameW, h: gameH, label: 'LAYAR GAME 2 (16:9 TRANSPARAN)' },
  ]

  if (config.dualShowCasterCam) {
    const camW = 480
    const camH = 270
    const camX = (W - camW) / 2
    const camY = 1430
    dHoles.push({
      x: camX,
      y: camY,
      w: camW,
      h: camH,
      label: 'KAMERA CASTER (16:9 TRANSPARAN)',
    })
    ctx.save()
    ctx.strokeStyle = '#E5FD5F'
    ctx.lineWidth = 4
    ctx.strokeRect(camX - 2, camY - 2, camW + 4, camH + 4)
    drawPixelStairs(ctx, camX + camW, camY + camH, 10, 'br', theme.stairs)
    ctx.restore()
  }

  dHoles.forEach((h) => {
    ctx.clearRect(h.x, h.y, h.w, h.h)
    if (!forExport && showSimBg) {
      ctx.save()
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
      ctx.fillRect(h.x, h.y, h.w, h.h)
      ctx.font = 'bold 20px "Stack Sans", sans-serif'
      ctx.fillStyle = 'rgba(229, 253, 95, 0.72)'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(h.label, h.x + h.w / 2, h.y + h.h / 2)
      ctx.restore()
    }
  })

  return false
}
