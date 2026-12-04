import {
  PublicBroadcastConfig,
  getPublicTeamById,
  getPublicTheme,
  resolvePublicPesScoreboardLayout,
} from './types'
import { isFootballPreset } from './flowSync'
import {
  PublicAssetBundle,
  drawEventEmblemBadge,
  drawPixelStairs,
  drawPublicBackdrop,
  drawPublicTeamLogo,
} from './canvasPrimitives'
import { drawPublicBracketScreen } from './bracket'
import { renderPublicPortraitBroadcast } from './portrait'

export * from './types'
export type { PublicAssetBundle } from './canvasPrimitives'

export function renderPublicBroadcastCanvas(
  ctx: CanvasRenderingContext2D,
  config: PublicBroadcastConfig,
  assets: PublicAssetBundle,
  options: {
    forExport?: boolean
    showSimBg?: boolean
    scaleFactor?: number
  } = {}
): boolean {
  const { forExport = false, showSimBg = false, scaleFactor = 1 } = options
  const aspect = config.aspectRatio || '16:9'
  const W = aspect === '9:16' ? 1080 : 1920
  const H = aspect === '9:16' ? 1920 : 1080

  ctx.save()
  ctx.setTransform(scaleFactor, 0, 0, scaleFactor, 0, 0)

  try {
    if (aspect === '9:16') {
      return renderPublicPortraitBroadcast(ctx, config, assets, {
        forExport,
        showSimBg,
      })
    }

    const theme = getPublicTheme(config.themeId, config.customThemeHex)
    const onLight = theme.isLight
    const t1 =
      getPublicTeamById(config.teams, config.team1Id) || config.teams[0]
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

    const isPes = isFootballPreset(config)
    const numInk = onLight ? '#060B26' : theme.bg
    const titleInk = onLight ? '#060B26' : '#FFFFFF'
    const subInk = onLight ? '#334155' : theme.textMuted

    // ───────────────────────────────────────────────────────────────
    // MODE 1: IN-GAME SCOREBOARD HUD (TRANSPARENT OVERLAY)
    // ───────────────────────────────────────────────────────────────
    if (config.mode === 'scoreboard') {
      ctx.clearRect(0, 0, W, H)

      if (!forExport && showSimBg) {
        ctx.save()
        const bgGrad = ctx.createLinearGradient(0, 0, W, H)
        bgGrad.addColorStop(0, '#091529')
        bgGrad.addColorStop(0.5, '#0F223A')
        bgGrad.addColorStop(1, '#111827')
        ctx.fillStyle = bgGrad
        ctx.fillRect(0, 0, W, H)

        ctx.strokeStyle = 'rgba(255,255,255,0.06)'
        ctx.lineWidth = 2
        if (isPes) {
          // Pitch markings simulation
          ctx.strokeRect(120, 90, W - 240, H - 180)
          ctx.beginPath()
          ctx.moveTo(W / 2, 90)
          ctx.lineTo(W / 2, H - 90)
          ctx.stroke()
          ctx.beginPath()
          ctx.arc(W / 2, H / 2, 130, 0, Math.PI * 2)
          ctx.stroke()
        } else {
          // MOBA lane diagonal guideline simulation
          ctx.beginPath()
          ctx.moveTo(180, H - 180)
          ctx.lineTo(W - 180, 180)
          ctx.stroke()
        }

        ctx.font = '800 18px "Cabinet Grotesk", "Stack Sans", sans-serif'
        ctx.fillStyle = 'rgba(255,255,255,0.18)'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(
          isPes
            ? 'SIMULASI FEED GAME SEPAK BOLA / FUTSAL (AREA TENGAH TRANSPARAN)'
            : 'SIMULASI FEED GAME 16:9 (AREA GAMEPLAY TRANSPARAN)',
          W / 2,
          H / 2 + 24
        )
        ctx.restore()
      }

      if (config.scoreboardFramed) {
        ctx.save()
        ctx.strokeStyle = theme.accent
        ctx.lineWidth = 8
        ctx.strokeRect(4, 4, W - 8, H - 8)
        drawPixelStairs(ctx, W - 4, H - 4, 16, 'br', theme.stairs)
        drawPixelStairs(ctx, 4, H - 4, 16, 'bl', theme.stairs)
        ctx.restore()
      }

      if (isPes) {
        const layout = resolvePublicPesScoreboardLayout(config)

        // Optional Right/Left Corner Tournament Brand Card
        if (layout.cornerPos !== 'hidden') {
          const cw = 328
          const ch = 64
          const cx = layout.cornerPos === 'top_left' ? 32 : W - cw - 32
          const cy = 22
          ctx.save()
          ctx.fillStyle = theme.card
          ctx.beginPath()
          ctx.roundRect(cx, cy, cw, ch, 10)
          ctx.fill()
          ctx.fillStyle = theme.accent
          ctx.fillRect(
            layout.cornerPos === 'top_left' ? cx : cx + cw - 8,
            cy,
            8,
            ch
          )

          drawEventEmblemBadge(ctx, config, assets, theme, cx + 16, cy + 10, 44)
          ctx.textAlign = 'left'
          ctx.textBaseline = 'middle'
          ctx.font = '900 20px "Barlow Condensed", "Anton", sans-serif'
          ctx.fillStyle = '#FFFFFF'
          ctx.fillText(
            (config.eventRightTitle || config.eventName || 'TURBO CUP').toUpperCase(),
            cx + 72,
            cy + 23,
            cw - 92
          )
          ctx.font = '800 12px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = '#E5FD5F'
          ctx.fillText(
            (config.eventRightSub || config.sportLabel || 'LIVE').toUpperCase(),
            cx + 72,
            cy + 45,
            cw - 92
          )
          ctx.restore()
        }

        // Flexible PES Scoreboard HUD
        ctx.save()
        ctx.translate(layout.x, layout.y)
        ctx.scale(layout.scale, layout.scale)
        const baseW = layout.baseW
        const stripH = layout.showStageBadge ? (layout.style === 'compact_pill' ? 24 : 28) : 0

        if (layout.showStageBadge) {
          const stW = Math.min(baseW - 12, Math.max(240, baseW * 0.78))
          const stX = (baseW - stW) / 2
          ctx.fillStyle = '#060B26'
          ctx.beginPath()
          ctx.roundRect(stX, 0, stW, stripH, [8, 8, 0, 0])
          ctx.fill()
          ctx.font = '800 12px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = '#E5FD5F'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(
            `${config.roundLabel.toUpperCase()}  ·  ${config.gameLabel.toUpperCase()}`,
            baseW / 2,
            stripH / 2 + 1,
            stW - 18
          )
        }

        const barY = stripH
        if (layout.style === 'stacked_corner') {
          const mainH = 102
          const rowH = 51
          const drawRow = (ry: number, tm: typeof t1, sc: number, scColor: string) => {
            ctx.fillStyle = '#060B26'
            ctx.fillRect(0, ry, baseW, rowH)
            ctx.fillStyle = scColor
            ctx.fillRect(0, ry, 8, rowH)
            drawPublicTeamLogo(ctx, assets.teamLogos, tm, 18, ry + 8, 35)
            ctx.font = '800 22px "Barlow Condensed", "Anton", sans-serif'
            ctx.fillStyle = '#FFFFFF'
            ctx.textAlign = 'left'
            ctx.textBaseline = 'middle'
            ctx.fillText(tm.name.toUpperCase(), 64, ry + rowH / 2 + 1, baseW - 134)

            ctx.fillStyle = '#FFFFFF'
            ctx.fillRect(baseW - 60, ry, 60, rowH)
            ctx.font = '400 32px "Anton", "Stack Sans", sans-serif'
            ctx.fillStyle = scColor
            ctx.textAlign = 'center'
            ctx.fillText(String(sc), baseW - 30, ry + rowH / 2 + 1)
          }
          drawRow(barY, t1, config.score1, side1Color)
          ctx.fillStyle = 'rgba(255,255,255,0.12)'
          ctx.fillRect(0, barY + rowH - 1, baseW, 1)
          drawRow(barY + rowH, t2, config.score2, side2Color)

          if (layout.showPenBar) {
            const penY = barY + mainH
            ctx.fillStyle = '#0D1438'
            ctx.fillRect(0, penY, baseW, 34)
            ctx.font = '800 14px "Cabinet Grotesk", "Stack Sans", sans-serif'
            ctx.fillStyle = '#E5FD5F'
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText(
              `ADU PENALTI · ${config.penScore1 ?? 0} - ${config.penScore2 ?? 0}`,
              baseW / 2,
              penY + 17
            )
          }
        } else {
          // 'broadcast_wide' & 'compact_pill'
          const isCompact = layout.style === 'compact_pill'
          const mainH = isCompact ? 52 : 62
          const centerW = isCompact ? 90 : 124
          const wingW = (baseW - centerW) / 2
          const scBoxW = isCompact ? 48 : 58

          // Left Wing
          ctx.fillStyle = side1Color
          ctx.fillRect(0, barY, wingW, mainH)
          drawPublicTeamLogo(
            ctx,
            assets.teamLogos,
            t1,
            12,
            barY + (isCompact ? 6 : 8),
            isCompact ? 40 : 46
          )
          ctx.font = `400 ${isCompact ? 26 : 30}px "Anton", "Stack Sans", sans-serif`
          ctx.fillStyle = '#FFFFFF'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'middle'
          ctx.fillText(
            t1.name.toUpperCase(),
            isCompact ? 60 : 68,
            barY + mainH / 2 + 1,
            wingW - scBoxW - 72
          )

          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(wingW - scBoxW, barY, scBoxW, mainH)
          ctx.font = `400 ${isCompact ? 34 : 42}px "Anton", "Stack Sans", sans-serif`
          ctx.fillStyle = side1Color
          ctx.textAlign = 'center'
          ctx.fillText(String(config.score1), wingW - scBoxW / 2, barY + mainH / 2 + 2)

          // Center Block
          ctx.fillStyle = '#060B26'
          ctx.fillRect(wingW, barY, centerW, mainH)
          drawEventEmblemBadge(
            ctx,
            config,
            assets,
            theme,
            wingW + centerW / 2 - (isCompact ? 16 : 20),
            barY + (isCompact ? 5 : 6),
            isCompact ? 32 : 40
          )
          if (!isCompact) {
            ctx.font = '800 10px "Cabinet Grotesk", "Stack Sans", sans-serif'
            ctx.fillStyle = '#CBD5E1'
            ctx.fillText(
              (config.eventBadgeText || 'LIVE').toUpperCase(),
              wingW + centerW / 2,
              barY + 53
            )
          }

          // Right Wing
          const rx = wingW + centerW
          ctx.fillStyle = side2Color
          ctx.fillRect(rx, barY, wingW, mainH)
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(rx, barY, scBoxW, mainH)
          ctx.font = `400 ${isCompact ? 34 : 42}px "Anton", "Stack Sans", sans-serif`
          ctx.fillStyle = side2Color
          ctx.textAlign = 'center'
          ctx.fillText(String(config.score2), rx + scBoxW / 2, barY + mainH / 2 + 2)

          drawPublicTeamLogo(
            ctx,
            assets.teamLogos,
            t2,
            rx + wingW - 12 - (isCompact ? 40 : 46),
            barY + (isCompact ? 6 : 8),
            isCompact ? 40 : 46
          )
          ctx.font = `400 ${isCompact ? 26 : 30}px "Anton", "Stack Sans", sans-serif`
          ctx.fillStyle = '#FFFFFF'
          ctx.textAlign = 'right'
          ctx.fillText(
            t2.name.toUpperCase(),
            rx + wingW - (isCompact ? 60 : 68),
            barY + mainH / 2 + 1,
            wingW - scBoxW - 72
          )

          if (layout.showPenBar) {
            const penY = barY + mainH
            const penH = isCompact ? 34 : 38
            ctx.fillStyle = '#060B26'
            ctx.fillRect(baseW / 2 - 190, penY, 380, penH)
            ctx.font = '800 15px "Cabinet Grotesk", "Stack Sans", sans-serif'
            ctx.fillStyle = '#E5FD5F'
            ctx.textAlign = 'center'
            ctx.fillText(
              `ADU PENALTI  ·  PEN  ${config.penScore1 ?? 0}  -  ${config.penScore2 ?? 0}`,
              baseW / 2,
              penY + penH / 2 + 1
            )
          }
        }
        ctx.restore()

        if (config.showTicker && (config.tickerText || '').trim()) {
          ctx.save()
          ctx.fillStyle = '#060B26'
          ctx.fillRect(0, H - 42, W, 42)
          ctx.fillStyle = theme.accent
          ctx.fillRect(0, H - 42, W, 3)
          ctx.font = 'bold 15px "Stack Sans", "Poppins", sans-serif'
          ctx.fillStyle = '#F8FAFC'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(config.tickerText.toUpperCase(), W / 2, H - 20, W - 48)
          ctx.restore()
        }

        return false
      }

      // MLBB / ESPORT TRAPEZOID HUD (Top Center)
      const leftMargin = config.cornerLeftMargin ?? 285
      if (config.showCornerBranding) {
        // Left emblem block
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(leftMargin, 0)
        ctx.lineTo(leftMargin + 135, 0)
        ctx.lineTo(leftMargin + 112, 54)
        ctx.lineTo(leftMargin, 54)
        ctx.closePath()
        ctx.fillStyle = theme.card
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = side1Color
        ctx.stroke()

        drawEventEmblemBadge(
          ctx,
          config,
          assets,
          theme,
          leftMargin + 40,
          5,
          44
        )
        ctx.restore()

        // Right Tournament Banner
        ctx.save()
        const rw = 390
        const rx = W - rw
        ctx.beginPath()
        ctx.moveTo(rx + 28, 0)
        ctx.lineTo(W, 0)
        ctx.lineTo(W, 64)
        ctx.lineTo(rx, 64)
        ctx.closePath()
        ctx.fillStyle = theme.accent
        ctx.fill()
        ctx.fillStyle = theme.stairs[1]
        ctx.fillRect(W - 14, 0, 14, 14)
        ctx.fillRect(W - 28, 0, 14, 14)
        ctx.fillStyle = theme.stairs[2]
        ctx.fillRect(W - 14, 14, 14, 14)
        ctx.fillStyle = theme.stairs[1]
        ctx.fillRect(rx + 4, 62, rw - 4, 3)

        ctx.font = 'bold 25px "Stack Sans", "Poppins", sans-serif'
        ctx.fillStyle = theme.bannerText
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(
          (config.eventRightTitle || config.eventName || 'TURBO CUP').toUpperCase(),
          rx + rw / 2 + 6,
          24,
          rw - 48
        )
        ctx.font = 'bold 13px "Stack Sans", "Poppins", sans-serif'
        ctx.fillStyle = '#FFFFFF'
        ctx.fillText(
          (config.eventRightSub || config.sportLabel || 'LIVE').toUpperCase(),
          rx + rw / 2 + 6,
          48,
          rw - 48
        )
        ctx.restore()
      }

      // Center Esport Trapezoid Score Bar
      const hudS = Math.max(0.7, Math.min(1.35, (config.hudScale ?? 100) / 100))
      const topY = Math.max(0, config.hudTopOffset ?? 24)
      ctx.save()
      ctx.translate(W / 2, topY)
      ctx.scale(hudS, hudS)

      const wingH = 52
      const centerTopW = 240
      const wingW = 310

      // Left Trapezoid Wing
      ctx.beginPath()
      ctx.moveTo(-centerTopW / 2 - wingW, 0)
      ctx.lineTo(-centerTopW / 2, 0)
      ctx.lineTo(-centerTopW / 2 + 14, wingH)
      ctx.lineTo(-centerTopW / 2 - wingW + 22, wingH)
      ctx.closePath()
      ctx.fillStyle = side1Color
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.font = 'bold 26px "Stack Sans", "Poppins", sans-serif'
      ctx.fillStyle = '#FFFFFF'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(
        t1.name.toUpperCase(),
        -centerTopW / 2 - wingW / 2 + 8,
        wingH / 2 + 1,
        wingW - 44
      )

      // Right Trapezoid Wing
      ctx.beginPath()
      ctx.moveTo(centerTopW / 2, 0)
      ctx.lineTo(centerTopW / 2 + wingW, 0)
      ctx.lineTo(centerTopW / 2 + wingW - 22, wingH)
      ctx.lineTo(centerTopW / 2 - 14, wingH)
      ctx.closePath()
      ctx.fillStyle = side2Color
      ctx.fill()
      ctx.stroke()
      ctx.fillText(
        t2.name.toUpperCase(),
        centerTopW / 2 + wingW / 2 - 8,
        wingH / 2 + 1,
        wingW - 44
      )

      // Center Plate
      ctx.beginPath()
      ctx.moveTo(-centerTopW / 2, 0)
      ctx.lineTo(centerTopW / 2, 0)
      ctx.lineTo(centerTopW / 2 - 14, wingH + 22)
      ctx.lineTo(-centerTopW / 2 + 14, wingH + 22)
      ctx.closePath()
      ctx.fillStyle = '#060B26'
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'
      ctx.stroke()

      drawPublicTeamLogo(ctx, assets.teamLogos, t1, -104, 6, 44)
      drawEventEmblemBadge(ctx, config, assets, theme, -21, 8, 42)
      drawPublicTeamLogo(ctx, assets.teamLogos, t2, 60, 6, 44)

      // BO/Score Pips below center plate
      ctx.font = '900 22px "Barlow Condensed", "Anton", sans-serif'
      ctx.fillStyle = '#E5FD5F'
      ctx.fillText(`${config.score1}   :   ${config.score2}`, 0, 60)

      ctx.fillStyle = theme.accent
      ctx.beginPath()
      ctx.roundRect(-84, 74, 168, 22, 6)
      ctx.fill()
      ctx.font = '800 11px "Cabinet Grotesk", sans-serif'
      ctx.fillStyle = '#FFFFFF'
      ctx.fillText(
        `${config.roundLabel.toUpperCase()} · ${config.gameLabel.toUpperCase()}`,
        0,
        85,
        156
      )

      ctx.restore()

      if (config.showTicker && (config.tickerText || '').trim()) {
        ctx.save()
        ctx.fillStyle = '#060B26'
        ctx.fillRect(0, H - 42, W, 42)
        ctx.fillStyle = theme.accent
        ctx.fillRect(0, H - 42, W, 3)
        ctx.font = 'bold 15px "Stack Sans", "Poppins", sans-serif'
        ctx.fillStyle = '#F8FAFC'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(config.tickerText.toUpperCase(), W / 2, H - 20, W - 48)
        ctx.restore()
      }

      return false
    }

    // ───────────────────────────────────────────────────────────────
    // ALL OPAQUE MODES USE DYNAMIC BRANDED BACKDROP
    // ───────────────────────────────────────────────────────────────
    drawPublicBackdrop(
      ctx,
      W,
      H,
      theme,
      config.patternStyle,
      config,
      assets,
      false
    )

    // MODE 7: BRACKET
    if (config.mode === 'bracket') {
      return drawPublicBracketScreen(ctx, W, H, config, theme, assets, false)
    }

    // MODE 2: MATCHUP / VS (1920x1080)
    if (config.mode === 'matchup') {
      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      ctx.fillStyle = '#060B26'
      ctx.beginPath()
      ctx.roundRect(W / 2 - 280, 114, 560, 40, 20)
      ctx.fill()
      ctx.font = '800 16px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = '#E5FD5F'
      ctx.fillText(
        `${(config.eventName || 'TURBO CUP').toUpperCase()} · ${(config.sportLabel || 'LIVE').toUpperCase()}`,
        W / 2,
        135,
        520
      )

      ctx.font = '400 78px "Anton", "Stack Sans", sans-serif'
      ctx.fillStyle = titleInk
      ctx.fillText(config.roundLabel.toUpperCase(), W / 2, 206, 1300)

      ctx.font = '700 20px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = subInk
      ctx.fillText(
        isPes
          ? `${config.gameLabel.toUpperCase()} · ${(config.sportLabel || 'LIVE').toUpperCase()}`
          : `BEST OF ${config.boFormat} · ${config.gameLabel.toUpperCase()}`,
        W / 2,
        262
      )

      // Flanking Dark Team Cards
      const cardW = 640
      const cardH = 448
      const cardY = 326
      const lx = 128
      const rx = W - 128 - cardW

      const drawMatchupWing = (
        tm: typeof t1,
        cx: number,
        accent: string,
        sideText: string,
        isLeft: boolean
      ) => {
        ctx.fillStyle = '#060B26'
        ctx.beginPath()
        ctx.roundRect(cx, cardY, cardW, cardH, 24)
        ctx.fill()
        ctx.fillStyle = accent
        ctx.fillRect(isLeft ? cx : cx + cardW - 14, cardY, 14, cardH)

        const logoS = 224
        drawPublicTeamLogo(
          ctx,
          assets.teamLogos,
          tm,
          cx + cardW / 2 - logoS / 2,
          cardY + 46,
          logoS
        )

        ctx.font = '800 14px "Cabinet Grotesk", "Stack Sans", sans-serif'
        ctx.fillStyle = '#E5FD5F'
        ctx.fillText(sideText, cx + cardW / 2, cardY + 296)

        ctx.font = '400 64px "Anton", "Stack Sans", sans-serif'
        ctx.fillStyle = '#FFFFFF'
        ctx.fillText(tm.name.toUpperCase(), cx + cardW / 2, cardY + 354, cardW - 60)

        ctx.font = '700 18px "Cabinet Grotesk", "Stack Sans", sans-serif'
        ctx.fillStyle = '#CBD5E1'
        ctx.fillText(tm.fullName, cx + cardW / 2, cardY + 404, cardW - 60)
      }

      drawMatchupWing(t1, lx, side1Color, 'TIM 1 · SISI KIRI', true)
      drawMatchupWing(t2, rx, side2Color, 'TIM 2 · SISI KANAN', false)

      // Center White VS Diamond
      const vsY = cardY + cardH / 2
      ctx.save()
      ctx.translate(W / 2, vsY)
      ctx.rotate(Math.PI / 4)
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(-74, -74, 148, 148)
      ctx.lineWidth = 6
      ctx.strokeStyle = theme.accent
      ctx.strokeRect(-74, -74, 148, 148)
      ctx.restore()

      ctx.font = '400 74px "Anton", "Stack Sans", sans-serif'
      ctx.fillStyle = '#060B26'
      ctx.fillText('VS', W / 2, vsY + 4)

      if ((config.matchNote || '').trim()) {
        ctx.fillStyle = onLight ? '#060B26' : '#FFFFFF'
        ctx.fillRect(W / 2 - 460, 842, 920, 60)
        ctx.font = '800 20px "Cabinet Grotesk", "Stack Sans", sans-serif'
        ctx.fillStyle = onLight ? '#FFFFFF' : numInk
        ctx.fillText(config.matchNote.toUpperCase(), W / 2, 873, 880)
      }

      ctx.restore()
      return false
    }

    // MODE 3: BREAK / HALF TIME (SPLIT WHITE CARDS + EDGE-BLEED MASCOTS)
    if (config.mode === 'break') {
      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      ctx.font = '800 18px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = subInk
      ctx.fillText(
        `${(config.eventName || 'TURBO CUP').toUpperCase()}  ·  ${(config.sportLabel || 'LIVE').toUpperCase()}`,
        W / 2,
        134,
        1200
      )

      const titleTxt = config.breakTitle.toUpperCase()
      ctx.font = `400 ${titleTxt.length > 20 ? 64 : 76}px "Anton", "Stack Sans", sans-serif`
      ctx.fillStyle = titleInk
      ctx.fillText(titleTxt, W / 2, 196, 1340)

      if (config.showUpNextInBreak) {
        const showScoreCards =
          titleTxt.includes('HALF') ||
          titleTxt.includes('JEDA') ||
          config.score1 > 0 ||
          config.score2 > 0

        if (showScoreCards) {
          const cardW = 316
          const cardH = 388
          const cardTopY = 264
          const cardGap = 16
          const lx = W / 2 - cardGap / 2 - cardW
          const rx = W / 2 + cardGap / 2

          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(lx, cardTopY, cardW, cardH)
          ctx.fillRect(rx, cardTopY, cardW, cardH)
          if (onLight) {
            ctx.strokeStyle = 'rgba(6, 11, 38, 0.16)'
            ctx.lineWidth = 3
            ctx.strokeRect(lx, cardTopY, cardW, cardH)
            ctx.strokeRect(rx, cardTopY, cardW, cardH)
          }

          const numSize = config.score1 > 9 || config.score2 > 9 ? 210 : 276
          ctx.font = `400 ${numSize}px "Anton", "Stack Sans", sans-serif`
          ctx.fillStyle = numInk
          ctx.fillText(String(config.score1), lx + cardW / 2, cardTopY + cardH / 2 + 12, cardW - 24)
          ctx.fillText(String(config.score2), rx + cardW / 2, cardTopY + cardH / 2 + 12, cardW - 24)

          // Center diamond matching bg
          const dSize = 68
          ctx.save()
          ctx.translate(W / 2, cardTopY + cardH / 2)
          ctx.rotate(Math.PI / 4)
          ctx.fillStyle = theme.bg
          ctx.fillRect(-dSize / 2, -dSize / 2, dSize, dSize)
          ctx.restore()

          const logoSize = 236
          const leftCx = 460
          const rightCx = W - 460
          drawPublicTeamLogo(ctx, assets.teamLogos, t1, leftCx - logoSize / 2, 264, logoSize)
          drawPublicTeamLogo(ctx, assets.teamLogos, t2, rightCx - logoSize / 2, 264, logoSize)

          ctx.font = '400 72px "Anton", "Stack Sans", sans-serif'
          ctx.fillStyle = titleInk
          ctx.fillText(t1.name.toUpperCase(), leftCx, 550, 310)
          ctx.fillText(t2.name.toUpperCase(), rightCx, 550, 310)

          ctx.font = '700 19px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = subInk
          ctx.fillText(t1.fullName, leftCx, 600, 320)
          ctx.fillText(t2.fullName, rightCx, 600, 320)

          const hasBreakPen =
            isPes &&
            (Boolean(config.penaltyEnabled) ||
              (config.penScore1 || 0) > 0 ||
              (config.penScore2 || 0) > 0) &&
            config.score1 === config.score2
          if (hasBreakPen) {
            ctx.fillStyle = '#FFFFFF'
            ctx.fillRect(W / 2 - 190, 696, 380, 44)
            ctx.font = '800 20px "Cabinet Grotesk", "Stack Sans", sans-serif'
            ctx.fillStyle = numInk
            ctx.fillText(`ADU PENALTI : ${config.penScore1 ?? 0} - ${config.penScore2 ?? 0}`, W / 2, 719)
          }

          const metaY = hasBreakPen ? 780 : 746
          ctx.font = '800 26px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = titleInk
          ctx.fillText(
            `${config.roundLabel.toUpperCase()}  ·  ${config.gameLabel.toUpperCase()}`,
            W / 2,
            metaY,
            880
          )
          ctx.font = '700 19px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = subInk
          ctx.fillText(config.breakSubtitle, W / 2, metaY + 38, 880)
        } else {
          // Pre-match break (Starting Soon)
          const logoSize = 276
          const logoY = 274
          const leftCx = 480
          const rightCx = W - 480
          drawPublicTeamLogo(ctx, assets.teamLogos, t1, leftCx - logoSize / 2, logoY, logoSize)
          drawPublicTeamLogo(ctx, assets.teamLogos, t2, rightCx - logoSize / 2, logoY, logoSize)

          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(W / 2 - 84, logoY + 54, 168, 168)
          if (onLight) {
            ctx.strokeStyle = 'rgba(6, 11, 38, 0.16)'
            ctx.lineWidth = 3
            ctx.strokeRect(W / 2 - 84, logoY + 54, 168, 168)
          }
          ctx.font = '400 88px "Anton", "Stack Sans", sans-serif'
          ctx.fillStyle = numInk
          ctx.fillText('VS', W / 2, logoY + 142)

          ctx.font = '400 76px "Anton", "Stack Sans", sans-serif'
          ctx.fillStyle = titleInk
          ctx.fillText(t1.name.toUpperCase(), leftCx, 598, 400)
          ctx.fillText(t2.name.toUpperCase(), rightCx, 598, 400)

          ctx.font = '700 20px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = subInk
          ctx.fillText(t1.fullName, leftCx, 644, 400)
          ctx.fillText(t2.fullName, rightCx, 644, 400)

          ctx.font = '800 24px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = titleInk
          ctx.fillText(`UP NEXT  ·  ${config.roundLabel.toUpperCase()}  ·  BO${config.boFormat}`, W / 2, 766, 880)
          ctx.font = '700 19px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = subInk
          ctx.fillText(config.breakSubtitle, W / 2, 806, 880)
        }
      } else {
        ctx.font = '700 28px "Cabinet Grotesk", "Stack Sans", sans-serif'
        ctx.fillStyle = subInk
        ctx.fillText(config.breakSubtitle, W / 2, 490, 1200)
      }

      ctx.restore()
      return false
    }

    // MODE 4: FULL TIME / WINNER (SPLIT WHITE CARDS + EDGE-BLEED MASCOTS)
    if (config.mode === 'winner') {
      const winTeam = config.winnerSide === 1 ? t1 : t2

      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      ctx.font = '800 18px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = subInk
      ctx.fillText(
        `${(config.eventName || 'TURBO CUP').toUpperCase()}  ·  ${(config.sportLabel || 'LIVE').toUpperCase()}  ·  ${config.roundLabel.toUpperCase()}`,
        W / 2,
        134,
        1200
      )

      ctx.font = '400 76px "Anton", "Stack Sans", sans-serif'
      ctx.fillStyle = titleInk
      ctx.fillText(isPes ? 'FULL-TIME' : 'FULL-TIME · WINNER', W / 2, 196)

      const cardW = 316
      const cardH = 388
      const cardTopY = 264
      const cardGap = 16
      const lx = W / 2 - cardGap / 2 - cardW
      const rx = W / 2 + cardGap / 2

      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(lx, cardTopY, cardW, cardH)
      ctx.fillRect(rx, cardTopY, cardW, cardH)
      if (onLight) {
        ctx.strokeStyle = 'rgba(6, 11, 38, 0.16)'
        ctx.lineWidth = 3
        ctx.strokeRect(lx, cardTopY, cardW, cardH)
        ctx.strokeRect(rx, cardTopY, cardW, cardH)
      }

      const numSize = config.score1 > 9 || config.score2 > 9 ? 210 : 276
      ctx.font = `400 ${numSize}px "Anton", "Stack Sans", sans-serif`
      ctx.fillStyle = numInk
      ctx.fillText(String(config.score1), lx + cardW / 2, cardTopY + cardH / 2 + 12, cardW - 24)
      ctx.fillText(String(config.score2), rx + cardW / 2, cardTopY + cardH / 2 + 12, cardW - 24)

      const dSize = 68
      ctx.save()
      ctx.translate(W / 2, cardTopY + cardH / 2)
      ctx.rotate(Math.PI / 4)
      ctx.fillStyle = theme.bg
      ctx.fillRect(-dSize / 2, -dSize / 2, dSize, dSize)
      ctx.restore()

      const logoSize = 236
      const leftCx = 460
      const rightCx = W - 460
      drawPublicTeamLogo(ctx, assets.teamLogos, t1, leftCx - logoSize / 2, 264, logoSize)
      drawPublicTeamLogo(ctx, assets.teamLogos, t2, rightCx - logoSize / 2, 264, logoSize)

      const winCx = config.winnerSide === 1 ? leftCx : rightCx
      ctx.fillStyle = onLight ? '#060B26' : '#FFFFFF'
      ctx.fillRect(winCx - 110, 216, 220, 34)
      ctx.font = '800 15px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = onLight ? '#FFFFFF' : numInk
      ctx.fillText('🏆 WINNER · LOLOS', winCx, 234)

      ctx.font = '400 72px "Anton", "Stack Sans", sans-serif'
      ctx.fillStyle = titleInk
      ctx.fillText(t1.name.toUpperCase(), leftCx, 550, 310)
      ctx.fillText(t2.name.toUpperCase(), rightCx, 550, 310)

      ctx.font = '700 19px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = subInk
      ctx.fillText(t1.fullName, leftCx, 600, 320)
      ctx.fillText(t2.fullName, rightCx, 600, 320)

      const hasWinnerPenalty =
        isPes &&
        (Boolean(config.penaltyEnabled) ||
          (config.penScore1 || 0) > 0 ||
          (config.penScore2 || 0) > 0) &&
        config.score1 === config.score2

      if (hasWinnerPenalty) {
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(W / 2 - 200, 696, 400, 44)
        ctx.font = '800 20px "Cabinet Grotesk", "Stack Sans", sans-serif'
        ctx.fillStyle = numInk
        ctx.fillText(
          `MENANG PENALTI : ${config.penScore1 ?? 0} - ${config.penScore2 ?? 0}`,
          W / 2,
          719
        )
      }

      const bannerY = hasWinnerPenalty ? 766 : 734
      ctx.fillStyle = onLight ? '#060B26' : '#FFFFFF'
      ctx.fillRect(W / 2 - 460, bannerY, 920, 62)
      ctx.font = '800 22px "Cabinet Grotesk", "Stack Sans", sans-serif'
      ctx.fillStyle = onLight ? '#FFFFFF' : numInk
      ctx.fillText(
        `${winTeam.name.toUpperCase()}  ·  ${config.winnerNote.toUpperCase()}`,
        W / 2,
        bannerY + 32,
        900
      )

      ctx.restore()
      return false
    }

    // MODE 5: CASTER CAM / DRAFT PICK FRAME
    if (config.mode === 'caster') {
      const holes: { x: number; y: number; w: number; h: number; label: string }[] = []

      if (config.casterLayout === 'single_cam_full') {
        const cStartY = 134
        ctx.save()
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        if (onLight) {
          ctx.fillStyle = '#060B26'
          ctx.fillRect(W / 2 - 460, cStartY, 920, 88)
        }
        ctx.font = '800 18px "Cabinet Grotesk", "Stack Sans", sans-serif'
        ctx.fillStyle = '#E5FD5F'
        ctx.fillText(
          `${(config.eventName || 'TURBO CUP').toUpperCase()} · ${config.roundLabel.toUpperCase()} (BO${config.boFormat})`,
          W / 2,
          cStartY + 18,
          900
        )
        ctx.font = '400 52px "Anton", "Stack Sans", sans-serif'
        ctx.fillStyle = '#FFFFFF'
        ctx.fillText(config.casterTitle.toUpperCase(), W / 2, cStartY + 62, 1180)
        ctx.restore()

        const camW = 1056
        const camH = 594
        const camX = (W - camW) / 2
        const camY = cStartY + 110

        holes.push({
          x: camX,
          y: camY,
          w: camW,
          h: camH,
          label: '1 KAMERA CASTER BERSAMA (16:9 TRANSPARAN)',
        })

        ctx.save()
        ctx.lineWidth = 4
        ctx.strokeStyle = theme.accent
        ctx.strokeRect(camX - 2, camY - 2, camW + 4, camH + 4)

        const barY = camY + camH + 20
        ctx.fillStyle = '#060B26'
        ctx.fillRect(camX, barY, camW, 98)
        ctx.fillStyle = theme.accent
        ctx.fillRect(camX, barY, 12, 98)

        ctx.font = '800 28px "Cabinet Grotesk", "Stack Sans", sans-serif'
        ctx.fillStyle = '#FFFFFF'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        const duoNames = config.caster2Name.trim()
          ? `${config.caster1Name.toUpperCase()}  &  ${config.caster2Name.toUpperCase()}`
          : config.caster1Name.toUpperCase()
        ctx.fillText(duoNames, camX + 34, barY + 34, camW - 420)

        ctx.font = '700 15px "Cabinet Grotesk", "Stack Sans", sans-serif'
        ctx.fillStyle = '#E5FD5F'
        const roleSub = config.caster2Name.trim()
          ? `${config.caster1Role.toUpperCase()} · ${config.caster2Role.toUpperCase()}`
          : `${config.caster1Role.toUpperCase()} · ${(config.eventName || 'LIVE').toUpperCase()}`
        ctx.fillText(roleSub, camX + 34, barY + 68, camW - 420)

        if (config.casterShowDualInfo) {
          ctx.font = '800 20px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = '#FFFFFF'
          ctx.textAlign = 'right'
          ctx.fillText(
            `M1: ${t1.name}  ${config.score1} - ${config.score2}  ${t2.name}`,
            camX + camW - 32,
            barY + 32,
            380
          )
          ctx.fillStyle = '#E5FD5F'
          ctx.fillText(
            `M2: ${m2t1.name}  ${config.m2Score1} - ${config.m2Score2}  ${m2t2.name}`,
            camX + camW - 32,
            barY + 66,
            380
          )
        } else {
          drawPublicTeamLogo(ctx, assets.teamLogos, t1, camX + camW - 352, barY + 21, 56)
          ctx.font = '400 36px "Anton", "Stack Sans", sans-serif'
          ctx.fillStyle = '#FFFFFF'
          ctx.textAlign = 'center'
          ctx.fillText(
            `${t1.name}  ${config.score1} : ${config.score2}  ${t2.name}`,
            camX + camW - 196,
            barY + 51,
            200
          )
          drawPublicTeamLogo(ctx, assets.teamLogos, t2, camX + camW - 88, barY + 21, 56)
        }
        ctx.restore()
      } else if (config.casterLayout === 'dual_caster') {
        const cStartY = 151
        ctx.save()
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        if (onLight) {
          ctx.fillStyle = '#060B26'
          ctx.fillRect(W / 2 - 460, cStartY, 920, 88)
        }
        ctx.font = '800 18px "Cabinet Grotesk", "Stack Sans", sans-serif'
        ctx.fillStyle = '#E5FD5F'
        ctx.fillText(
          `${(config.eventName || 'TURBO CUP').toUpperCase()} · ${config.roundLabel.toUpperCase()} (BO${config.boFormat})`,
          W / 2,
          cStartY + 18,
          900
        )
        ctx.font = '400 52px "Anton", "Stack Sans", sans-serif'
        ctx.fillStyle = '#FFFFFF'
        ctx.fillText(config.casterTitle.toUpperCase(), W / 2, cStartY + 62, 1180)
        ctx.restore()

        const camW = 800
        const camH = 450
        const camY = cStartY + 112
        const c1X = 110
        const c2X = W - 110 - camW

        holes.push(
          { x: c1X, y: camY, w: camW, h: camH, label: 'SLOT KAMERA CASTER 1 (TRANSPARAN)' },
          { x: c2X, y: camY, w: camW, h: camH, label: 'SLOT KAMERA CASTER 2 (TRANSPARAN)' }
        )

        const drawCasterBox = (x: number, name: string, role: string, accent: string) => {
          ctx.save()
          ctx.lineWidth = 4
          ctx.strokeStyle = accent
          ctx.strokeRect(x - 2, camY - 2, camW + 4, camH + 4)

          ctx.fillStyle = '#060B26'
          ctx.fillRect(x, camY + camH + 18, camW, 84)
          ctx.fillStyle = accent
          ctx.fillRect(x, camY + camH + 18, 12, 84)

          ctx.font = '800 28px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = '#FFFFFF'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'middle'
          ctx.fillText(name.toUpperCase(), x + 34, camY + camH + 46, camW - 60)

          ctx.font = '700 15px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = '#E5FD5F'
          ctx.fillText(role.toUpperCase(), x + 34, camY + camH + 78, camW - 60)
          ctx.restore()
        }

        drawCasterBox(c1X, config.caster1Name, config.caster1Role, '#3B82F6')
        drawCasterBox(c2X, config.caster2Name || 'CASTER 2', config.caster2Role, theme.accent)

        const scoreBarY = camY + camH + 130
        ctx.save()
        ctx.fillStyle = '#060B26'
        ctx.fillRect(W / 2 - 440, scoreBarY, 880, 96)
        ctx.fillStyle = theme.accent
        ctx.fillRect(W / 2 - 440, scoreBarY, 10, 96)
        ctx.fillStyle = theme.accentAlt
        ctx.fillRect(W / 2 + 430, scoreBarY, 10, 96)

        drawPublicTeamLogo(ctx, assets.teamLogos, t1, W / 2 - 404, scoreBarY + 18, 60)
        ctx.font = '400 40px "Anton", "Stack Sans", sans-serif'
        ctx.fillStyle = '#FFFFFF'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(t1.name.toUpperCase(), W / 2 - 328, scoreBarY + 50, 230)

        ctx.font = '400 54px "Anton", "Stack Sans", sans-serif'
        ctx.fillStyle = '#E5FD5F'
        ctx.textAlign = 'center'
        ctx.fillText(`${config.score1}  :  ${config.score2}`, W / 2, scoreBarY + 50)

        drawPublicTeamLogo(ctx, assets.teamLogos, t2, W / 2 + 404 - 60, scoreBarY + 18, 60)
        ctx.font = '400 40px "Anton", "Stack Sans", sans-serif'
        ctx.fillStyle = '#FFFFFF'
        ctx.textAlign = 'right'
        ctx.fillText(t2.name.toUpperCase(), W / 2 + 328, scoreBarY + 50, 230)
        ctx.restore()
      } else {
        // single_cam_draft
        const cStartY = 148
        ctx.save()
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.font = '400 46px "Anton", "Stack Sans", sans-serif'
        ctx.fillStyle = titleInk
        ctx.fillText(config.casterTitle.toUpperCase(), W / 2, cStartY + 24, 960)
        ctx.restore()

        const draftX = 68
        const draftY = cStartY + 74
        const draftW = 1280
        const draftH = 720
        const sideX = 1372
        const sideW = 480
        const sideH = 270
        const sideY = draftY

        holes.push(
          { x: draftX, y: draftY, w: draftW, h: draftH, label: 'AREA GAME / DRAFT PICK (TRANSPARAN)' },
          { x: sideX, y: sideY, w: sideW, h: sideH, label: 'KAMERA CASTER (16:9 TRANSPARAN)' }
        )

        ctx.save()
        ctx.lineWidth = 4
        ctx.strokeStyle = theme.accent
        ctx.strokeRect(draftX - 2, draftY - 2, draftW + 4, draftH + 4)

        ctx.strokeStyle = '#3B82F6'
        ctx.strokeRect(sideX - 2, sideY - 2, sideW + 4, sideH + 4)

        ctx.fillStyle = '#060B26'
        ctx.fillRect(sideX, sideY + sideH + 18, sideW, 96)
        ctx.fillStyle = theme.accent
        ctx.fillRect(sideX, sideY + sideH + 18, 10, 96)

        ctx.font = '800 22px "Cabinet Grotesk", "Stack Sans", sans-serif'
        ctx.fillStyle = '#FFFFFF'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        const casterLabel = config.caster2Name.trim()
          ? `${config.caster1Name.toUpperCase()} & ${config.caster2Name.toUpperCase()}`
          : config.caster1Name.toUpperCase()
        ctx.fillText(casterLabel, sideX + 24, sideY + sideH + 48, sideW - 38)

        ctx.font = '700 13px "Stack Sans", "Poppins", sans-serif'
        ctx.fillStyle = '#E5FD5F'
        const casterSubLabel = config.caster2Name.trim()
          ? 'CASTER DESK · ON THE MIC'
          : `${config.caster1Role.toUpperCase()} · ON THE MIC`
        ctx.fillText(casterSubLabel, sideX + 24, sideY + sideH + 82, sideW - 38)

        const cardY = sideY + sideH + 138
        const cardH = draftY + draftH - cardY
        ctx.fillStyle = '#060B26'
        ctx.fillRect(sideX, cardY, sideW, cardH)
        ctx.fillStyle = '#3B82F6'
        ctx.fillRect(sideX, cardY, sideW, 4)

        if (config.casterShowDualInfo) {
          ctx.font = '800 14px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = '#E5FD5F'
          ctx.textAlign = 'center'
          ctx.fillText('2 MATCH BERJALAN BERSAMAAN', sideX + sideW / 2, cardY + 32)

          ctx.fillStyle = 'rgba(255,255,255,0.06)'
          ctx.fillRect(sideX + 20, cardY + 56, sideW - 40, 106)
          drawPublicTeamLogo(ctx, assets.teamLogos, t1, sideX + 34, cardY + 78, 60)
          drawPublicTeamLogo(ctx, assets.teamLogos, t2, sideX + sideW - 34 - 60, cardY + 78, 60)
          ctx.font = '800 22px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = '#FFFFFF'
          ctx.fillText(
            `${t1.name}  ${config.score1} - ${config.score2}  ${t2.name}`,
            sideX + sideW / 2,
            cardY + 95,
            sideW - 190
          )
          ctx.font = '700 12px "Stack Sans", "Poppins", sans-serif'
          ctx.fillStyle = '#CBD5E1'
          ctx.fillText(
            `${config.roundLabel.toUpperCase()} · ${config.gameLabel.toUpperCase()}`,
            sideX + sideW / 2,
            cardY + 128,
            sideW - 190
          )

          ctx.fillStyle = 'rgba(255,255,255,0.06)'
          ctx.fillRect(sideX + 20, cardY + 180, sideW - 40, 106)
          drawPublicTeamLogo(ctx, assets.teamLogos, m2t1, sideX + 34, cardY + 202, 60)
          drawPublicTeamLogo(ctx, assets.teamLogos, m2t2, sideX + sideW - 34 - 60, cardY + 202, 60)
          ctx.font = '800 22px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = '#FFFFFF'
          ctx.fillText(
            `${m2t1.name}  ${config.m2Score1} - ${config.m2Score2}  ${m2t2.name}`,
            sideX + sideW / 2,
            cardY + 219,
            sideW - 190
          )
          ctx.font = '700 12px "Stack Sans", "Poppins", sans-serif'
          ctx.fillStyle = '#CBD5E1'
          ctx.fillText(
            `${config.m2RoundLabel.toUpperCase()} · ${config.m2GameLabel.toUpperCase()}`,
            sideX + sideW / 2,
            cardY + 252,
            sideW - 190
          )
        } else {
          ctx.font = '800 15px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = '#E5FD5F'
          ctx.textAlign = 'center'
          ctx.fillText(`${config.roundLabel.toUpperCase()} · BO${config.boFormat}`, sideX + sideW / 2, cardY + 42)

          drawPublicTeamLogo(ctx, assets.teamLogos, t1, sideX + 46, cardY + 86, 104)
          ctx.font = '400 58px "Anton", "Stack Sans", sans-serif'
          ctx.fillStyle = '#FFFFFF'
          ctx.fillText(`${config.score1} : ${config.score2}`, sideX + sideW / 2, cardY + 140)
          drawPublicTeamLogo(ctx, assets.teamLogos, t2, sideX + sideW - 46 - 104, cardY + 86, 104)

          ctx.font = '400 32px "Anton", "Stack Sans", sans-serif'
          ctx.fillStyle = '#FFFFFF'
          ctx.fillText(t1.name.toUpperCase(), sideX + 100, cardY + 228, 170)
          ctx.fillText(t2.name.toUpperCase(), sideX + sideW - 100, cardY + 228, 170)

          ctx.font = '700 14px "Cabinet Grotesk", "Stack Sans", sans-serif'
          ctx.fillStyle = '#94A3B8'
          ctx.fillText(config.gameLabel.toUpperCase(), sideX + sideW / 2, cardY + 274)
        }
        ctx.restore()
      }

      holes.forEach((h) => {
        ctx.clearRect(h.x, h.y, h.w, h.h)
        if (!forExport && showSimBg) {
          ctx.save()
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
          ctx.fillRect(h.x, h.y, h.w, h.h)
          ctx.font = 'bold 18px "Stack Sans", "Poppins", sans-serif'
          ctx.fillStyle = 'rgba(229, 253, 95, 0.65)'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(h.label, h.x + h.w / 2, h.y + h.h / 2)
          ctx.restore()
        }
      })

      return false
    }

    // MODE 6: DUAL MATCH (2 GAME BERSAMAAN 16:9 + OPTIONAL CASTER CAM)
    const dualTotalH = config.dualShowCasterCam ? 870 : 754
    const dStartY = Math.round(545 - dualTotalH / 2)

    ctx.save()
    ctx.font = '800 15px "Cabinet Grotesk", "Stack Sans", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const d1 = (config.sportLabel || 'LIVE BROADCAST').toUpperCase()
    const d2 = 'DUAL MATCH LIVE'
    const dw1 = Math.ceil(ctx.measureText(d1).width) + 32
    const dw2 = Math.ceil(ctx.measureText(d2).width) + 32
    const dx0 = W / 2 - (dw1 + 10 + dw2) / 2
    ctx.fillStyle = theme.accent
    ctx.fillRect(dx0, dStartY, dw1, 36)
    ctx.fillStyle = '#FFFFFF'
    ctx.fillText(d1, dx0 + dw1 / 2, dStartY + 19)
    ctx.fillStyle = '#060B26'
    ctx.fillRect(dx0 + dw1 + 10, dStartY, dw2, 36)
    ctx.fillStyle = '#FFFFFF'
    ctx.fillText(d2, dx0 + dw1 + 10 + dw2 / 2, dStartY + 19)
    ctx.restore()

    const gameW = 832
    const gameH = 468
    const barY = dStartY + (config.dualShowCasterCam ? 54 : 60)
    const gameY = barY + 62
    const g1X = 72
    const g2X = W - 72 - gameW

    const drawMiniScoreHeader = (
      x: number,
      w: number,
      y: number,
      teamA: typeof t1,
      teamB: typeof t2,
      scA: number,
      scB: number,
      roundTxt: string,
      gameTxt: string
    ) => {
      const h = 58
      const wingW = 300
      const s1C =
        config.hudSideColorMode === 'esport'
          ? '#1D4ED8'
          : config.hudSideColorMode === 'theme'
            ? theme.accentAlt
            : teamA.color
      const s2C =
        config.hudSideColorMode === 'esport'
          ? '#DC2626'
          : config.hudSideColorMode === 'theme'
            ? theme.accent
            : teamB.color

      ctx.save()
      ctx.fillStyle = s1C
      ctx.fillRect(x, y, wingW, h)
      drawPublicTeamLogo(ctx, assets.teamLogos, teamA, x + 12, y + 6, 46)
      ctx.font = 'bold 22px "Stack Sans", "Poppins", sans-serif'
      ctx.fillStyle = '#FFFFFF'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(teamA.name.toUpperCase(), x + 66, y + h / 2 + 1, wingW - 122)

      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(x + wingW - 48, y, 48, h)
      ctx.font = 'bold 28px "Stack Sans", "Poppins", sans-serif'
      ctx.fillStyle = s1C
      ctx.textAlign = 'center'
      ctx.fillText(scA.toString(), x + wingW - 24, y + h / 2 + 1)

      const midW = w - wingW * 2
      ctx.fillStyle = '#0D1233'
      ctx.fillRect(x + wingW, y, midW, h)
      ctx.fillStyle = theme.accent
      ctx.fillRect(x + wingW, y + h - 3, midW, 3)

      ctx.font = 'bold 13px "Stack Sans", "Poppins", sans-serif'
      ctx.fillStyle = '#E5FD5F'
      ctx.fillText(roundTxt.toUpperCase(), x + w / 2, y + 20, midW - 16)
      ctx.font = 'bold 12px "Stack Sans", "Poppins", sans-serif'
      ctx.fillStyle = '#CBD5E1'
      ctx.fillText(gameTxt.toUpperCase(), x + w / 2, y + 40, midW - 16)

      const rx = x + wingW + midW
      ctx.fillStyle = s2C
      ctx.fillRect(rx, y, wingW, h)
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(rx, y, 48, h)
      ctx.font = 'bold 28px "Stack Sans", "Poppins", sans-serif'
      ctx.fillStyle = s2C
      ctx.textAlign = 'center'
      ctx.fillText(scB.toString(), rx + 24, y + h / 2 + 1)

      drawPublicTeamLogo(ctx, assets.teamLogos, teamB, rx + wingW - 12 - 46, y + 6, 46)
      ctx.font = 'bold 22px "Stack Sans", "Poppins", sans-serif'
      ctx.fillStyle = '#FFFFFF'
      ctx.textAlign = 'right'
      ctx.fillText(teamB.name.toUpperCase(), rx + wingW - 66, y + h / 2 + 1, wingW - 122)
      ctx.restore()
    }

    drawMiniScoreHeader(
      g1X,
      gameW,
      barY,
      t1,
      t2,
      config.score1,
      config.score2,
      config.roundLabel,
      config.gameLabel
    )
    drawMiniScoreHeader(
      g2X,
      gameW,
      barY,
      m2t1,
      m2t2,
      config.m2Score1,
      config.m2Score2,
      config.m2RoundLabel,
      config.m2GameLabel
    )

    ctx.save()
    ctx.lineWidth = 3
    ctx.strokeStyle = '#3B82F6'
    ctx.strokeRect(g1X - 1.5, gameY - 1.5, gameW + 3, gameH + 3)
    ctx.strokeStyle = '#E11D48'
    ctx.strokeRect(g2X - 1.5, gameY - 1.5, gameW + 3, gameH + 3)
    ctx.restore()

    const dualHoles: { x: number; y: number; w: number; h: number; label: string }[] = [
      { x: g1X, y: gameY, w: gameW, h: gameH, label: 'LAYAR GAME 1 (16:9 TRANSPARAN)' },
      { x: g2X, y: gameY, w: gameW, h: gameH, label: 'LAYAR GAME 2 (16:9 TRANSPARAN)' },
    ]

    if (config.dualShowCasterCam) {
      const camW = 384
      const camH = 216
      const camX = (W - camW) / 2
      const camY = gameY + gameH + 22
      dualHoles.push({
        x: camX,
        y: camY,
        w: camW,
        h: camH,
        label: 'KAMERA CASTER (16:9 TRANSPARAN)',
      })

      ctx.save()
      ctx.lineWidth = 3
      ctx.strokeStyle = '#E5FD5F'
      ctx.strokeRect(camX - 1.5, camY - 1.5, camW + 3, camH + 3)

      ctx.fillStyle = '#0D1233'
      ctx.fillRect(camX, camY + camH + 6, camW, 42)
      ctx.fillStyle = theme.accent
      ctx.fillRect(camX, camY + camH + 6, 8, 42)

      const duoLabel = config.caster2Name.trim()
        ? `${config.caster1Name.toUpperCase()} & ${config.caster2Name.toUpperCase()}`
        : config.caster1Name.toUpperCase()
      ctx.font = 'bold 15px "Stack Sans", "Poppins", sans-serif'
      ctx.fillStyle = '#FFFFFF'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(`CASTER: ${duoLabel}`, W / 2, camY + camH + 27, camW - 24)

      const sideY = camY + Math.round((camH + 48 - 156) / 2)
      const drawSideInfo = (ix: number, iw: number, label: string, sub: string, border: string) => {
        ctx.beginPath()
        ctx.roundRect(ix, sideY, iw, 156, 14)
        ctx.fillStyle = '#0D1233'
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = border
        ctx.stroke()

        ctx.font = 'bold 14px "Stack Sans", "Poppins", sans-serif'
        ctx.fillStyle = '#E5FD5F'
        ctx.textAlign = 'center'
        ctx.fillText(label, ix + iw / 2, sideY + 54, iw - 28)

        ctx.font = 'bold 26px "Stack Sans", "Poppins", sans-serif'
        ctx.fillStyle = '#FFFFFF'
        ctx.fillText(sub, ix + iw / 2, sideY + 104, iw - 28)
      }

      drawSideInfo(
        g1X,
        620,
        `MATCH 1 · ${config.roundLabel.toUpperCase()} (${config.gameLabel.toUpperCase()})`,
        `${t1.name}  ${config.score1}  -  ${config.score2}  ${t2.name}`,
        'rgba(59, 130, 246, 0.45)'
      )
      drawSideInfo(
        W - g1X - 620,
        620,
        `MATCH 2 · ${config.m2RoundLabel.toUpperCase()} (${config.m2GameLabel.toUpperCase()})`,
        `${m2t1.name}  ${config.m2Score1}  -  ${config.m2Score2}  ${m2t2.name}`,
        'rgba(225, 29, 72, 0.45)'
      )
      ctx.restore()
    } else {
      ctx.save()
      const cy = gameY + gameH + 28
      const drawBottomCard = (
        cx: number,
        teamA: typeof t1,
        teamB: typeof t2,
        scA: number,
        scB: number,
        title: string,
        border: string
      ) => {
        const ch = 136
        ctx.beginPath()
        ctx.roundRect(cx, cy, gameW, ch, 14)
        ctx.fillStyle = '#0D1233'
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = border
        ctx.stroke()

        ctx.font = 'bold 14px "Stack Sans", "Poppins", sans-serif'
        ctx.fillStyle = '#E5FD5F'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(title, cx + gameW / 2, cy + 34, gameW - 32)

        drawPublicTeamLogo(ctx, assets.teamLogos, teamA, cx + 44, cy + 52, 64)
        drawPublicTeamLogo(ctx, assets.teamLogos, teamB, cx + gameW - 44 - 64, cy + 52, 64)

        ctx.font = 'bold 30px "Stack Sans", "Poppins", sans-serif'
        ctx.fillStyle = '#FFFFFF'
        ctx.fillText(
          `${teamA.name}   ${scA}  -  ${scB}   ${teamB.name}`,
          cx + gameW / 2,
          cy + 86,
          gameW - 260
        )
      }

      drawBottomCard(
        g1X,
        t1,
        t2,
        config.score1,
        config.score2,
        `MATCH 1 · ${config.roundLabel.toUpperCase()} · ${config.gameLabel.toUpperCase()}`,
        'rgba(59, 130, 246, 0.45)'
      )
      drawBottomCard(
        g2X,
        m2t1,
        m2t2,
        config.m2Score1,
        config.m2Score2,
        `MATCH 2 · ${config.m2RoundLabel.toUpperCase()} · ${config.m2GameLabel.toUpperCase()}`,
        'rgba(225, 29, 72, 0.45)'
      )
      ctx.restore()
    }

    dualHoles.forEach((h) => {
      ctx.clearRect(h.x, h.y, h.w, h.h)
      if (!forExport && showSimBg) {
        ctx.save()
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
        ctx.fillRect(h.x, h.y, h.w, h.h)
        ctx.font = 'bold 17px "Stack Sans", "Poppins", sans-serif'
        ctx.fillStyle = 'rgba(229, 253, 95, 0.7)'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(h.label, h.x + h.w / 2, h.y + h.h / 2)
        ctx.restore()
      }
    })

    return false
  } finally {
    ctx.restore()
  }
}
