import type { PeerJSOption } from 'peerjs'
import {
  BracketMatchSnapshot,
  DEFAULT_PUBLIC_BROADCAST_CONFIG,
  DEFAULT_PUBLIC_TEAMS,
  PublicBroadcastConfig,
  PublicSportPresetKey,
  PublicTeam,
  buildDefaultPublicBracket,
  getPublicTeamById,
} from './types'

export interface PublicFlowStageItem {
  key: string
  shortLabel: string
  label: string
  hint: string
  mode: PublicBroadcastConfig['mode']
}

export const PUBLIC_PEER_CONFIG: PeerJSOption = {
  debug: 1,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
    ],
  },
}

export function sanitizeRoomId(raw?: string | null): string {
  return (raw || 'LIVE1').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'LIVE1'
}

export function getPublicPeerHostId(room?: string | null): string {
  const clean = sanitizeRoomId(room).replace(/[^A-Z0-9]/g, '') || 'LIVE1'
  return `sanspub${clean}`
}

export function getPublicChannelName(room?: string | null): string {
  return `pub-obs-${sanitizeRoomId(room)}`
}

export function getPublicStorageKey(room?: string | null): string {
  return `sans_public_broadcast_v1_${sanitizeRoomId(room)}`
}

export function hasValidSupabaseConfig(): boolean {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().toLowerCase()
  const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim()
  return (
    Boolean(url) &&
    Boolean(key) &&
    !url.includes('placeholder') &&
    !url.includes('your-project-id') &&
    !url.includes('example.supabase') &&
    url.startsWith('http')
  )
}

export function isFootballPreset(config: PublicBroadcastConfig): boolean {
  return config.sportPreset === 'pes' || config.sportPreset === 'futsal'
}

export function resizeImageFileToDataUrl(
  file: File,
  maxDim = 256
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('File harus berupa gambar PNG/JPG/WebP/SVG.'))
      return
    }
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'))
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      if (!result) {
        reject(new Error('Data gambar kosong.'))
        return
      }
      const img = new Image()
      img.onerror = () => reject(new Error('Gambar tidak valid atau rusak.'))
      img.onload = () => {
        const w = img.naturalWidth || img.width || maxDim
        const h = img.naturalHeight || img.height || maxDim
        const scale = Math.min(1, maxDim / Math.max(w, h))
        const targetW = Math.max(16, Math.round(w * scale))
        const targetH = Math.max(16, Math.round(h * scale))
        const canvas = document.createElement('canvas')
        canvas.width = targetW
        canvas.height = targetH
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(result)
          return
        }
        ctx.clearRect(0, 0, targetW, targetH)
        ctx.drawImage(img, 0, 0, targetW, targetH)
        try {
          resolve(canvas.toDataURL('image/png'))
        } catch {
          resolve(result)
        }
      }
      img.src = result
    }
    reader.readAsDataURL(file)
  })
}

export function computeMatchWinnerId(
  match: Pick<
    BracketMatchSnapshot,
    | 'team1Id'
    | 'team2Id'
    | 'score1'
    | 'score2'
    | 'penScore1'
    | 'penScore2'
    | 'winnerId'
    | 'isFinished'
    | 'bo'
  >
): string | null {
  const {
    team1Id,
    team2Id,
    score1,
    score2,
    penScore1 = 0,
    penScore2 = 0,
    winnerId,
    isFinished,
    bo,
  } = match
  if (!team1Id || !team2Id) return null
  if (winnerId && (winnerId === team1Id || winnerId === team2Id)) {
    return winnerId
  }

  if (bo > 1) {
    const needed = Math.ceil(bo / 2)
    if (score1 >= needed && score1 > score2) return team1Id
    if (score2 >= needed && score2 > score1) return team2Id
    return null
  }

  // Wait until match finishes before auto-promoting BO1/football winners (prevents Half Time false advance)
  if (isFinished === false) return null

  if (score1 > score2) return team1Id
  if (score2 > score1) return team2Id
  if (score1 === score2 && penScore1 !== penScore2) {
    return penScore1 > penScore2 ? team1Id : team2Id
  }
  return null
}

export function computeMatchLoserId(match: BracketMatchSnapshot): string | null {
  const winnerId = computeMatchWinnerId(match)
  if (!winnerId || !match.team1Id || !match.team2Id) return null
  return winnerId === match.team1Id ? match.team2Id : match.team1Id
}

export function propagatePublicBracketSnapshots(
  rawMatches: BracketMatchSnapshot[] | undefined,
  teams: PublicTeam[] = DEFAULT_PUBLIC_TEAMS
): BracketMatchSnapshot[] {
  const base = buildDefaultPublicBracket(teams, 1)
  const map = new Map<string, BracketMatchSnapshot>()
  for (const item of base) {
    map.set(item.key, { ...item })
  }
  if (Array.isArray(rawMatches)) {
    for (const incoming of rawMatches) {
      if (!incoming?.key) continue
      const existing = map.get(incoming.key)
      map.set(incoming.key, {
        ...(existing || {
          key: incoming.key,
          title: incoming.title || incoming.key,
          pool: incoming.pool || 'A',
          score1: 0,
          score2: 0,
          bo: 1,
        }),
        ...incoming,
      })
    }
  }

  const validIds = new Set(teams.map((t) => t.id))
  const cleanId = (id?: string | null) => (id && validIds.has(id) ? id : null)

  for (const m of map.values()) {
    m.team1Id = cleanId(m.team1Id)
    m.team2Id = cleanId(m.team2Id)
    m.winnerId = computeMatchWinnerId(m)
  }

  const qf1 = map.get('QF1')!
  const qf2 = map.get('QF2')!
  const qf3 = map.get('QF3')!
  const qf4 = map.get('QF4')!
  const sf1 = map.get('SF1')!
  const sf2 = map.get('SF2')!
  const b3 = map.get('B3')!
  const gf = map.get('GF')!

  const qf1W = computeMatchWinnerId(qf1)
  const qf2W = computeMatchWinnerId(qf2)
  const qf3W = computeMatchWinnerId(qf3)
  const qf4W = computeMatchWinnerId(qf4)

  if (qf1W) sf1.team1Id = qf1W
  else if (sf1.team1Id && (sf1.team1Id === qf1.team1Id || sf1.team1Id === qf1.team2Id)) sf1.team1Id = null

  if (qf2W) sf1.team2Id = qf2W
  else if (sf1.team2Id && (sf1.team2Id === qf2.team1Id || sf1.team2Id === qf2.team2Id)) sf1.team2Id = null

  if (qf3W) sf2.team1Id = qf3W
  else if (sf2.team1Id && (sf2.team1Id === qf3.team1Id || sf2.team1Id === qf3.team2Id)) sf2.team1Id = null

  if (qf4W) sf2.team2Id = qf4W
  else if (sf2.team2Id && (sf2.team2Id === qf4.team1Id || sf2.team2Id === qf4.team2Id)) sf2.team2Id = null

  sf1.winnerId = computeMatchWinnerId(sf1)
  sf2.winnerId = computeMatchWinnerId(sf2)

  const sf1W = computeMatchWinnerId(sf1)
  const sf1L = computeMatchLoserId(sf1)
  const sf2W = computeMatchWinnerId(sf2)
  const sf2L = computeMatchLoserId(sf2)

  if (sf1W) gf.team1Id = sf1W
  else if (gf.team1Id && (gf.team1Id === sf1.team1Id || gf.team1Id === sf1.team2Id)) gf.team1Id = null

  if (sf2W) gf.team2Id = sf2W
  else if (gf.team2Id && (gf.team2Id === sf2.team1Id || gf.team2Id === sf2.team2Id)) gf.team2Id = null

  if (sf1L) b3.team1Id = sf1L
  else if (b3.team1Id && (b3.team1Id === sf1.team1Id || b3.team1Id === sf1.team2Id)) b3.team1Id = null

  if (sf2L) b3.team2Id = sf2L
  else if (b3.team2Id && (b3.team2Id === sf2.team1Id || b3.team2Id === sf2.team2Id)) b3.team2Id = null

  b3.winnerId = computeMatchWinnerId(b3)
  gf.winnerId = computeMatchWinnerId(gf)

  const order = ['QF1', 'QF2', 'QF3', 'QF4', 'SF1', 'SF2', 'B3', 'GF']
  return order.map((k) => map.get(k)!)
}

export function sanitizePublicConfig(
  raw: Partial<PublicBroadcastConfig> | null | undefined
): PublicBroadcastConfig {
  const def = DEFAULT_PUBLIC_BROADCAST_CONFIG
  const safeTeams: PublicTeam[] =
    Array.isArray(raw?.teams) && raw.teams.length >= 2
      ? raw.teams.map((t, i) => ({
          id: (t?.id || `team_${i + 1}`).trim(),
          name: (t?.name || `TIM ${i + 1}`).toString(),
          shortName: (t?.shortName || `T${i + 1}`).toString().slice(0, 6),
          fullName: (t?.fullName || t?.name || `Kontingen ${i + 1}`).toString(),
          color: /^#[0-9A-Fa-f]{3,6}$/.test(t?.color || '') ? t.color : '#2563EB',
          logoUrl: typeof t?.logoUrl === 'string' ? t.logoUrl : '',
        }))
      : def.teams.map((t) => ({ ...t }))

  const pickTeam = (id: unknown, fallbackIdx: number): string => {
    if (typeof id === 'string' && safeTeams.some((t) => t.id === id)) return id
    return safeTeams[fallbackIdx % safeTeams.length]?.id || safeTeams[0].id
  }

  const merged: PublicBroadcastConfig = {
    ...def,
    ...(raw || {}),
    teams: safeTeams,
    team1Id: pickTeam(raw?.team1Id, 0),
    team2Id: pickTeam(raw?.team2Id, 1),
    m2Team1Id: pickTeam(raw?.m2Team1Id, 2),
    m2Team2Id: pickTeam(raw?.m2Team2Id, 3),
    score1: Math.max(0, Number(raw?.score1 ?? def.score1) || 0),
    score2: Math.max(0, Number(raw?.score2 ?? def.score2) || 0),
    penScore1: Math.max(0, Number(raw?.penScore1 ?? 0) || 0),
    penScore2: Math.max(0, Number(raw?.penScore2 ?? 0) || 0),
    m2Score1: Math.max(0, Number(raw?.m2Score1 ?? 0) || 0),
    m2Score2: Math.max(0, Number(raw?.m2Score2 ?? 0) || 0),
    boFormat: raw?.boFormat === 3 || raw?.boFormat === 5 ? raw.boFormat : 1,
    winnerSide: raw?.winnerSide === 2 ? 2 : 1,
    hudTopOffset: Math.max(0, Math.min(200, Number(raw?.hudTopOffset ?? def.hudTopOffset) || 24)),
    hudScale: Math.max(65, Math.min(140, Number(raw?.hudScale ?? def.hudScale) || 100)),
    stingerSpeed:
      raw?.stingerSpeed === 1 || raw?.stingerSpeed === 1.8 ? raw.stingerSpeed : 1.4,
    bracketMatchesSnapshot: propagatePublicBracketSnapshots(
      raw?.bracketMatchesSnapshot,
      safeTeams
    ),
  }

  return merged
}

export function syncCurrentMatchToBracketSnapshot(
  config: PublicBroadcastConfig
): BracketMatchSnapshot[] {
  const list = propagatePublicBracketSnapshots(
    config.bracketMatchesSnapshot,
    config.teams
  )
  const activeKey = config.activeBracketKey
  if (!activeKey) return list

  const existing = list.find((m) => m.key === activeKey)
  const isFinished =
    config.mode === 'winner' ? true : Boolean(existing?.isFinished)

  const winnerId = computeMatchWinnerId({
    team1Id: config.team1Id,
    team2Id: config.team2Id,
    score1: config.score1,
    score2: config.score2,
    penScore1: config.penScore1,
    penScore2: config.penScore2,
    isFinished,
    winnerId:
      config.mode === 'winner'
        ? config.winnerSide === 2
          ? config.team2Id
          : config.team1Id
        : existing?.winnerId || null,
    bo: config.boFormat,
  })

  const updated = list.map((m) =>
    m.key === activeKey
      ? {
          ...m,
          team1Id: config.team1Id,
          team2Id: config.team2Id,
          score1: config.score1,
          score2: config.score2,
          penScore1: config.penScore1 ?? 0,
          penScore2: config.penScore2 ?? 0,
          bo: config.boFormat,
          isFinished,
          winnerId,
        }
      : m
  )

  return propagatePublicBracketSnapshots(updated, config.teams)
}

export function syncRosterEditsToSnapshots(
  config: PublicBroadcastConfig,
  nextTeams: PublicTeam[]
): PublicBroadcastConfig {
  const safeTeams = nextTeams.length >= 2 ? nextTeams : DEFAULT_PUBLIC_TEAMS
  const pickId = (id: string, fallbackIdx: number) =>
    safeTeams.some((t) => t.id === id)
      ? id
      : safeTeams[fallbackIdx % safeTeams.length]?.id || safeTeams[0].id

  return {
    ...config,
    teams: safeTeams,
    team1Id: pickId(config.team1Id, 0),
    team2Id: pickId(config.team2Id, 1),
    m2Team1Id: pickId(config.m2Team1Id, 2),
    m2Team2Id: pickId(config.m2Team2Id, 3),
    bracketMatchesSnapshot: propagatePublicBracketSnapshots(
      config.bracketMatchesSnapshot,
      safeTeams
    ),
  }
}

export function getPublicBroadcastFlow(
  config: PublicBroadcastConfig
): PublicFlowStageItem[] {
  if (isFootballPreset(config)) {
    const showPenalty =
      Boolean(config.penaltyEnabled) ||
      config.score1 === config.score2 ||
      (config.penScore1 || 0) > 0 ||
      (config.penScore2 || 0) > 0 ||
      (config.gameLabel || '').toUpperCase().includes('PENALTI')

    const stages: PublicFlowStageItem[] = [
      {
        key: 'kickoff',
        shortLabel: 'Matchup',
        label: '1. Matchup Kick-Off',
        hint: 'Pengenalan 2 tim sebelum kick-off',
        mode: 'matchup',
      },
      {
        key: 'babak1',
        shortLabel: 'Babak 1',
        label: '2. Live Babak 1',
        hint: 'HUD scoreboard transparan di atas layar game',
        mode: 'scoreboard',
      },
      {
        key: 'halftime',
        shortLabel: 'Half Time',
        label: '3. Half Time (Jeda)',
        hint: 'Layar jeda istirahat pergantian babak',
        mode: 'break',
      },
      {
        key: 'babak2',
        shortLabel: 'Babak 2',
        label: '4. Live Babak 2',
        hint: 'Lanjutan babak kedua hingga full time',
        mode: 'scoreboard',
      },
    ]

    if (showPenalty) {
      stages.push({
        key: 'penalti',
        shortLabel: 'Penalti',
        label: '5. Adu Penalti',
        hint: 'Babak tambahan & skor penalti real-time',
        mode: 'scoreboard',
      })
    }

    stages.push(
      {
        key: 'fulltime',
        shortLabel: 'Full Time',
        label: showPenalty ? '6. Full Time & Pemenang' : '5. Full Time & Pemenang',
        hint: 'Layar hasil akhir & pemenang match',
        mode: 'winner',
      },
      {
        key: 'skema',
        shortLabel: 'Skema',
        label: showPenalty ? '7. Skema Bracket' : '6. Skema Bracket',
        hint: 'Update otomatis skema turnamen 8 tim',
        mode: 'bracket',
      }
    )
    return stages
  }

  return [
    {
      key: 'matchup',
      shortLabel: 'Matchup',
      label: '1. Matchup / VS',
      hint: 'Layar pengenalan dua tim bertanding',
      mode: 'matchup',
    },
    {
      key: 'caster',
      shortLabel: 'Caster',
      label: '2. Caster & Draft',
      hint: 'Kamera caster & draft pick',
      mode: 'caster',
    },
    {
      key: 'ingame',
      shortLabel: 'In-Game',
      label: '3. Scoreboard In-Game',
      hint: 'HUD skor game transparan',
      mode: 'scoreboard',
    },
    {
      key: 'break',
      shortLabel: 'Jeda',
      label: '4. Jeda / Pause',
      hint: 'Layar jeda antar game atau istirahat',
      mode: 'break',
    },
    {
      key: 'winner',
      shortLabel: 'Winner',
      label: '5. Winner Banner',
      hint: 'Pengumuman pemenang & update bracket',
      mode: 'winner',
    },
    {
      key: 'skema',
      shortLabel: 'Skema',
      label: '6. Skema Bracket',
      hint: 'Lihat posisi tim di skema turnamen',
      mode: 'bracket',
    },
  ]
}

export function getCurrentStageKey(config: PublicBroadcastConfig): string {
  if (isFootballPreset(config)) {
    const g = (config.gameLabel || '').toUpperCase()
    if (config.mode === 'matchup') return 'kickoff'
    if (config.mode === 'break') return 'halftime'
    if (config.mode === 'winner') return 'fulltime'
    if (config.mode === 'bracket') return 'skema'
    if (config.mode === 'scoreboard') {
      if (config.penaltyEnabled || g.includes('PENALTI')) return 'penalti'
      if (g.includes('2') || g.includes('SECOND')) return 'babak2'
      return 'babak1'
    }
    return 'babak1'
  }

  if (config.mode === 'matchup') return 'matchup'
  if (config.mode === 'caster') return 'caster'
  if (config.mode === 'scoreboard') return 'ingame'
  if (config.mode === 'break') return 'break'
  if (config.mode === 'winner') return 'winner'
  if (config.mode === 'bracket') return 'skema'
  return 'ingame'
}

export function resolveWinnerSide(config: PublicBroadcastConfig): 1 | 2 {
  if (config.score1 > config.score2) return 1
  if (config.score2 > config.score1) return 2
  if ((config.penScore1 || 0) > (config.penScore2 || 0)) return 1
  if ((config.penScore2 || 0) > (config.penScore1 || 0)) return 2
  return config.winnerSide === 2 ? 2 : 1
}

export function applyStageKeyToPublicConfig(
  config: PublicBroadcastConfig,
  stageKey: string
): PublicBroadcastConfig {
  const withSync: PublicBroadcastConfig = {
    ...config,
    bracketMatchesSnapshot: syncCurrentMatchToBracketSnapshot(config),
  }

  if (isFootballPreset(withSync)) {
    switch (stageKey) {
      case 'kickoff':
        return {
          ...withSync,
          mode: 'matchup',
          gameLabel: 'KICK-OFF',
          penaltyEnabled: false,
        }
      case 'babak1':
        return {
          ...withSync,
          mode: 'scoreboard',
          gameLabel: 'BABAK 1',
          penaltyEnabled: false,
        }
      case 'halftime':
        return {
          ...withSync,
          mode: 'break',
          gameLabel: 'BABAK 1',
          breakTitle: 'HALF TIME · JEDA BABAK 1',
          breakSubtitle: 'Istirahat pergantian babak · Skor sementara tampil di layar',
          showUpNextInBreak: true,
        }
      case 'babak2':
        return {
          ...withSync,
          mode: 'scoreboard',
          gameLabel: 'BABAK 2',
          penaltyEnabled: false,
        }
      case 'penalti':
        return {
          ...withSync,
          mode: 'scoreboard',
          gameLabel: 'ADU PENALTI',
          penaltyEnabled: true,
        }
      case 'fulltime': {
        const wSide = resolveWinnerSide(withSync)
        const nextConf: PublicBroadcastConfig = {
          ...withSync,
          mode: 'winner',
          winnerSide: wSide,
          gameLabel: 'FULL TIME',
        }
        return {
          ...nextConf,
          bracketMatchesSnapshot: syncCurrentMatchToBracketSnapshot(nextConf),
        }
      }
      case 'skema':
        return {
          ...withSync,
          mode: 'bracket',
          bracketMatchesSnapshot: syncCurrentMatchToBracketSnapshot(withSync),
        }
      default:
        return withSync
    }
  }

  switch (stageKey) {
    case 'matchup':
      return { ...withSync, mode: 'matchup' }
    case 'caster':
      return { ...withSync, mode: 'caster' }
    case 'ingame':
      return {
        ...withSync,
        mode: 'scoreboard',
        gameLabel: withSync.gameLabel || 'GAME 1',
      }
    case 'break':
      return {
        ...withSync,
        mode: 'break',
        breakTitle: 'ISTIRAHAT ANTAR GAME',
        breakSubtitle: 'Persiapan game berikutnya · Tetap di layar siaran',
        showUpNextInBreak: true,
      }
    case 'winner': {
      const wSide = resolveWinnerSide(withSync)
      const nextConf: PublicBroadcastConfig = {
        ...withSync,
        mode: 'winner',
        winnerSide: wSide,
      }
      return {
        ...nextConf,
        bracketMatchesSnapshot: syncCurrentMatchToBracketSnapshot(nextConf),
      }
    }
    case 'skema':
      return {
        ...withSync,
        mode: 'bracket',
        bracketMatchesSnapshot: syncCurrentMatchToBracketSnapshot(withSync),
      }
    default:
      return withSync
  }
}

export function loadSnapshotMatchIntoPublicConfig(
  config: PublicBroadcastConfig,
  matchKey: string
): PublicBroadcastConfig {
  const propagated = propagatePublicBracketSnapshots(
    config.bracketMatchesSnapshot,
    config.teams
  )
  const target = propagated.find((m) => m.key === matchKey)
  if (!target) return config

  const team1 =
    getPublicTeamById(config.teams, target.team1Id) || config.teams[0]
  const team2 =
    getPublicTeamById(config.teams, target.team2Id) ||
    config.teams[1] ||
    config.teams[0]

  const isFootball = isFootballPreset(config)
  const hasPen = (target.penScore1 || 0) > 0 || (target.penScore2 || 0) > 0
  const zoomFocus =
    target.key === 'QF1' || target.key === 'QF2' || target.key === 'SF1'
      ? 'pool_atas'
      : target.key === 'QF3' || target.key === 'QF4' || target.key === 'SF2'
        ? 'pool_bawah'
        : 'final'

  return {
    ...config,
    bracketMatchesSnapshot: propagated,
    activeBracketKey: target.key,
    bracketZoomFocus: zoomFocus,
    team1Id: team1.id,
    team2Id: team2.id,
    score1: target.score1 || 0,
    score2: target.score2 || 0,
    penScore1: target.penScore1 || 0,
    penScore2: target.penScore2 || 0,
    penaltyEnabled: hasPen,
    boFormat: target.bo || config.boFormat,
    roundLabel: target.title.toUpperCase(),
    gameLabel: isFootball ? (hasPen ? 'ADU PENALTI' : 'BABAK 1') : 'GAME 1',
    winnerSide:
      target.winnerId === team2.id
        ? 2
        : target.winnerId === team1.id
          ? 1
          : resolveWinnerSide({
              ...config,
              score1: target.score1 || 0,
              score2: target.score2 || 0,
              penScore1: target.penScore1 || 0,
              penScore2: target.penScore2 || 0,
            }),
  }
}

export function buildPublicSportPresetConfig(
  prev: PublicBroadcastConfig,
  preset: PublicSportPresetKey,
  resetMatch = true
): PublicBroadcastConfig {
  const baseScore = resetMatch
    ? { score1: 0, score2: 0, penScore1: 0, penScore2: 0, penaltyEnabled: false, winnerSide: 1 as const }
    : {}

  if (preset === 'mlbb') {
    return {
      ...prev,
      ...baseScore,
      sportPreset: 'mlbb',
      sportLabel: 'MOBILE LEGENDS',
      eventRightSub: 'MLBB · DRAFT & LIVE',
      boFormat: resetMatch ? 3 : prev.boFormat,
      gameLabel: resetMatch ? 'GAME 1' : prev.gameLabel,
      hudSideColorMode: 'esport',
      scoreboardFramed: false,
      breakTitle: 'STARTING SOON · PERSIAPAN DRAFT',
      breakSubtitle: 'Tim sedang bersiap menuju ruang pertandingan',
      matchNote: `Best of ${resetMatch ? 3 : prev.boFormat} · Draft Pick & Live Broadcast`,
    }
  }

  if (preset === 'futsal') {
    return {
      ...prev,
      ...baseScore,
      sportPreset: 'futsal',
      sportLabel: 'FUTSAL / MINI SOCCER',
      eventRightSub: 'FUTSAL · LIVE',
      boFormat: 1,
      gameLabel: resetMatch ? 'BABAK 1' : prev.gameLabel,
      hudSideColorMode: 'faculty',
      scoreboardFramed: false,
      pesHudAnchor: prev.pesHudAnchor || 'top_center',
      pesHudStyle: prev.pesHudStyle || 'broadcast_wide',
      breakTitle: 'HALF TIME · JEDA BABAK 1',
      breakSubtitle: 'Istirahat pergantian babak · Skor sementara tampil di layar',
      matchNote: 'Pertandingan Sistem Gugur · 2 Babak',
    }
  }

  if (preset === 'custom') {
    return {
      ...prev,
      ...baseScore,
      sportPreset: 'custom',
      sportLabel: prev.sportLabel && prev.sportPreset === 'custom' ? prev.sportLabel : 'ESPORT ARENA',
      eventRightSub: 'TOURNAMENT · LIVE',
      boFormat: resetMatch ? 3 : prev.boFormat,
      gameLabel: resetMatch ? 'GAME 1' : prev.gameLabel,
      scoreboardFramed: false,
      breakTitle: 'TECHNICAL PAUSE · JEDA SIARAN',
      breakSubtitle: 'Mohon tunggu sejenak, pertandingan segera dilanjutkan',
    }
  }

  // Default: 'pes'
  return {
    ...prev,
    ...baseScore,
    sportPreset: 'pes',
    sportLabel: 'eFOOTBALL / PES',
    eventRightSub: 'eFOOTBALL · LIVE',
    boFormat: 1,
    gameLabel: resetMatch ? 'BABAK 1' : prev.gameLabel,
    hudSideColorMode: 'faculty',
    scoreboardFramed: false,
    pesHudAnchor: prev.pesHudAnchor || 'top_center',
    pesHudStyle: prev.pesHudStyle || 'broadcast_wide',
    breakTitle: 'HALF TIME · JEDA BABAK 1',
    breakSubtitle: 'Istirahat pergantian babak · Skor sementara tampil di layar',
    matchNote: 'Pemenang melaju ke babak berikutnya',
  }
}
