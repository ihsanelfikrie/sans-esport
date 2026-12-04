export type BroadcastAspectRatio = '16:9' | '9:16'

export type BroadcastMode =
  | 'scoreboard'
  | 'matchup'
  | 'break'
  | 'winner'
  | 'caster'
  | 'dual'
  | 'bracket'

export type BreakPreset =
  | 'STARTING SOON'
  | 'HALF TIME · JEDA BABAK 1'
  | 'TECHNICAL PAUSE'
  | 'PERTANDINGAN SELANJUTNYA'

export type CasterLayout = 'single_cam_draft' | 'single_cam_full' | 'dual_caster'
export type HudSideColorMode = 'esport' | 'faculty' | 'theme'
export type PesHudAnchor =
  | 'top_center'
  | 'top_left'
  | 'top_right'
  | 'bottom_center'
  | 'bottom_left'
export type PesHudStyle = 'broadcast_wide' | 'compact_pill' | 'stacked_corner'
export type PesCornerPos = 'auto' | 'top_right' | 'top_left' | 'hidden'
export type BracketZoomFocus = 'full' | 'pool_atas' | 'pool_bawah' | 'final'
export type PublicSportPresetKey = 'pes' | 'mlbb' | 'futsal' | 'custom'
export type PublicThemeId =
  | 'hitam'
  | 'oranye'
  | 'merah'
  | 'biru'
  | 'hijau'
  | 'cokelat'
  | 'kuning'
  | 'krem'
  | 'custom'
export type PixelPatternStyle = 'ketupat' | 'bayer' | 'clean'
export type PublicStingerStyle = 'auto_brand' | 'video_wipe' | 'off'

export interface PublicTheme {
  id: PublicThemeId
  name: string
  bg: string
  card: string
  accent: string
  accentAlt: string
  accentText: string
  bannerText: string
  dither: string[]
  stairs: [string, string, string]
  textPrimary: string
  textMuted: string
  isLight: boolean
}

export interface PublicTeam {
  id: string
  name: string
  shortName: string
  fullName: string
  color: string
  logoUrl: string
}

export interface BracketMatchSnapshot {
  key: string
  title: string
  pool: 'A' | 'B' | 'championship'
  team1Id?: string | null
  team2Id?: string | null
  score1: number
  score2: number
  penScore1?: number
  penScore2?: number
  winnerId?: string | null
  isFinished?: boolean
  bo: 1 | 3 | 5
}

export interface PublicBroadcastConfig {
  mode: BroadcastMode
  aspectRatio: BroadcastAspectRatio
  overlayVisible: boolean
  themeId: PublicThemeId
  customThemeHex?: string
  patternStyle: PixelPatternStyle

  // Full Public Event, Header & Footer Customization
  eventName: string
  eventBadgeText: string
  headerShowLeftLogo: boolean
  headerLeftText: string
  headerLogoUrl: string
  eventLogoUrl: string
  footerEnabled: boolean
  footerText: string
  footerShowSocialIcons: boolean

  // Editable Teams Roster
  teams: PublicTeam[]

  // Active Match 1
  team1Id: string
  team2Id: string
  score1: number
  score2: number
  penaltyEnabled?: boolean
  penScore1?: number
  penScore2?: number
  boFormat: 1 | 3 | 5
  roundLabel: string
  gameLabel: string
  matchNote: string

  // Match 2 (Dual Simultaneous Mode)
  m2Team1Id: string
  m2Team2Id: string
  m2Score1: number
  m2Score2: number
  m2RoundLabel: string
  m2GameLabel: string
  dualShowCasterCam: boolean

  // Scoreboard HUD Calibration & Flexible PES Layout
  scoreboardFramed: boolean
  hudTopOffset: number
  hudScale: number
  hudSideColorMode: HudSideColorMode
  showCornerBranding: boolean
  cornerLeftMargin: number
  pesHudAnchor?: PesHudAnchor
  pesHudStyle?: PesHudStyle
  pesHudOffsetX?: number
  pesHudOffsetY?: number
  pesHudShowStageBadge?: boolean
  pesHudCornerPos?: PesCornerPos

  // Corner & Ticker Labels
  eventRightTitle: string
  eventRightSub: string
  sportPreset: PublicSportPresetKey
  sportLabel: string
  showTicker: boolean
  tickerText: string

  // Break / Half Time
  breakTitle: string
  breakSubtitle: string
  showUpNextInBreak: boolean

  // Winner / Full Time
  winnerSide: 1 | 2
  winnerNote: string

  // Caster
  casterLayout: CasterLayout
  caster1Name: string
  caster1Role: string
  caster2Name: string
  caster2Role: string
  casterTitle: string
  casterShowDualInfo: boolean

  // Bracket (8-Team Public Tournament)
  bracketMatchesSnapshot: BracketMatchSnapshot[]
  activeBracketKey?: string | null
  bracketZoomFocus?: BracketZoomFocus

  // In-app Stinger Transition
  stingerEnabled?: boolean
  stingerMode?: PublicStingerStyle
  stingerSpeed?: 1 | 1.4 | 1.8
  stingerCustomVideoUrl?: string
  stingerNonce?: number

  // Sync metadata
  seq?: number
  updatedAt?: number
}

export const PUBLIC_THEME_PRESETS: PublicTheme[] = [
  {
    id: 'hitam',
    name: 'Navy Gelap',
    bg: '#060B26',
    card: '#0D1438',
    accent: '#1E2F6F',
    accentAlt: '#3450CA',
    accentText: '#FFFFFF',
    bannerText: '#FFFFFF',
    dither: ['#121E52', '#1D3078'],
    stairs: ['#15235E', '#121E52', '#1D3078'],
    textPrimary: '#F6F8FC',
    textMuted: '#CBD5E1',
    isLight: false,
  },
  {
    id: 'oranye',
    name: 'Oranye Arena',
    bg: '#EE6C1E',
    card: '#060B26',
    accent: '#D4520B',
    accentAlt: '#F78838',
    accentText: '#FFFFFF',
    bannerText: '#FFFFFF',
    dither: ['#F78838', '#D4520B'],
    stairs: ['#D4520B', '#F78838', '#FBA660'],
    textPrimary: '#FFFFFF',
    textMuted: '#FFEDD5',
    isLight: false,
  },
  {
    id: 'merah',
    name: 'Merah Crimson',
    bg: '#E43E50',
    card: '#060B26',
    accent: '#C22638',
    accentAlt: '#F06677',
    accentText: '#FFFFFF',
    bannerText: '#FFFFFF',
    dither: ['#F06677', '#C22638'],
    stairs: ['#C22638', '#F06677', '#F6929F'],
    textPrimary: '#F6F8FC',
    textMuted: '#FCE7F3',
    isLight: false,
  },
  {
    id: 'biru',
    name: 'Biru Cobalt',
    bg: '#3450CA',
    card: '#060B26',
    accent: '#23399C',
    accentAlt: '#4D6BE8',
    accentText: '#FFFFFF',
    bannerText: '#FFFFFF',
    dither: ['#4D6BE8', '#23399C'],
    stairs: ['#23399C', '#4D6BE8', '#738FF5'],
    textPrimary: '#F6F8FC',
    textMuted: '#DBEAFE',
    isLight: false,
  },
  {
    id: 'hijau',
    name: 'Hijau Emerald',
    bg: '#00A947',
    card: '#060B26',
    accent: '#008236',
    accentAlt: '#24C466',
    accentText: '#FFFFFF',
    bannerText: '#FFFFFF',
    dither: ['#24C466', '#008236'],
    stairs: ['#008236', '#24C466', '#64DC94'],
    textPrimary: '#F6F8FC',
    textMuted: '#DCFCE7',
    isLight: false,
  },
  {
    id: 'cokelat',
    name: 'Cokelat Jingga',
    bg: '#7A4630',
    card: '#060B26',
    accent: '#5C311E',
    accentAlt: '#9A5B40',
    accentText: '#FFFFFF',
    bannerText: '#FFFFFF',
    dither: ['#9A5B40', '#5C311E'],
    stairs: ['#5C311E', '#9A5B40', '#BC785A'],
    textPrimary: '#F6F8FC',
    textMuted: '#FFEDD5',
    isLight: false,
  },
  {
    id: 'kuning',
    name: 'Kuning Emas',
    bg: '#F8A51B',
    card: '#060B26',
    accent: '#D98606',
    accentAlt: '#FBBA42',
    accentText: '#FFFFFF',
    bannerText: '#FFFFFF',
    dither: ['#FBBA42', '#D98606'],
    stairs: ['#D98606', '#FBBA42', '#FDD074'],
    textPrimary: '#FFFFFF',
    textMuted: '#FFFBEB',
    isLight: false,
  },
  {
    id: 'krem',
    name: 'Krem Terang',
    bg: '#F7E1BC',
    card: '#060B26',
    accent: '#DEC08E',
    accentAlt: '#EAD0A2',
    accentText: '#060B26',
    bannerText: '#FFFFFF',
    dither: ['#EAD0A2', '#DEC08E'],
    stairs: ['#DEC08E', '#EAD0A2', '#CBB07E'],
    textPrimary: '#060B26',
    textMuted: '#334155',
    isLight: true,
  },
]

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '').replace('#', '').trim()
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6)
  const num = Number.parseInt(full, 16)
  if (Number.isNaN(num)) return [18, 12, 214]
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgb(hexA)
  const [r2, g2, b2] = hexToRgb(hexB)
  const w = Math.max(0, Math.min(1, weightB))
  const r = Math.round(r1 * (1 - w) + r2 * w)
  const g = Math.round(g1 * (1 - w) + g2 * w)
  const b = Math.round(b1 * (1 - w) + b2 * w)
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

export function buildCustomPublicTheme(customHex?: string): PublicTheme {
  const safeHex = /^#[0-9A-Fa-f]{3,6}$/.test((customHex || '').trim())
    ? (customHex || '#6D28D9').trim()
    : '#6D28D9'
  const [r, g, b] = hexToRgb(safeHex)
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  const isLight = luma > 0.72
  const darkShade = mixHex(safeHex, '#060B26', 0.28)
  const lightShade = mixHex(safeHex, '#FFFFFF', 0.2)
  const midShade = mixHex(safeHex, '#000000', 0.16)

  return {
    id: 'custom',
    name: 'Warna Kustom',
    bg: safeHex,
    card: '#060B26',
    accent: isLight ? midShade : darkShade,
    accentAlt: lightShade,
    accentText: isLight ? '#060B26' : '#FFFFFF',
    bannerText: '#FFFFFF',
    dither: [lightShade, darkShade],
    stairs: [darkShade, lightShade, midShade],
    textPrimary: isLight ? '#060B26' : '#FFFFFF',
    textMuted: isLight ? '#334155' : 'rgba(255,255,255,0.82)',
    isLight,
  }
}

export function getPublicTheme(id?: string, customHex?: string): PublicTheme {
  if (id === 'custom') return buildCustomPublicTheme(customHex)
  return PUBLIC_THEME_PRESETS.find((t) => t.id === id) || PUBLIC_THEME_PRESETS[1]
}

export const DEFAULT_PUBLIC_TEAMS: PublicTeam[] = [
  {
    id: 'team_1',
    name: 'GARUDA FC',
    shortName: 'GAR',
    fullName: 'Kontingen Garuda Nusantara',
    color: '#E11D48',
    logoUrl: '',
  },
  {
    id: 'team_2',
    name: 'RAJAWALI',
    shortName: 'RJW',
    fullName: 'Kontingen Rajawali Muda',
    color: '#2563EB',
    logoUrl: '',
  },
  {
    id: 'team_3',
    name: 'HARIMAU',
    shortName: 'HRM',
    fullName: 'Kontingen Harimau Selatan',
    color: '#EA580C',
    logoUrl: '',
  },
  {
    id: 'team_4',
    name: 'NAGA EMAS',
    shortName: 'NGA',
    fullName: 'Kontingen Naga Emas',
    color: '#D97706',
    logoUrl: '',
  },
  {
    id: 'team_5',
    name: 'SERIGALA',
    shortName: 'SRG',
    fullName: 'Kontingen Serigala Biru',
    color: '#0284C7',
    logoUrl: '',
  },
  {
    id: 'team_6',
    name: 'SINGA HITAM',
    shortName: 'SNG',
    fullName: 'Kontingen Singa United',
    color: '#475569',
    logoUrl: '',
  },
  {
    id: 'team_7',
    name: 'ELANG HIJAU',
    shortName: 'ELG',
    fullName: 'Kontingen Elang Khatulistiwa',
    color: '#00A947',
    logoUrl: '',
  },
  {
    id: 'team_8',
    name: 'TITAN PRO',
    shortName: 'TTN',
    fullName: 'Kontingen Titan Cyber',
    color: '#7C3AED',
    logoUrl: '',
  },
]

export const PIXEL_PATTERN_OPTIONS: { id: PixelPatternStyle; name: string }[] = [
  { id: 'ketupat', name: 'Sudut Pixel Arena' },
  { id: 'bayer', name: 'Bingkai Pixel' },
  { id: 'clean', name: 'Polos Minimalis' },
]

export const STINGER_SPEED_OPTIONS: { value: 1 | 1.4 | 1.8; label: string }[] = [
  { value: 1, label: '1x (Kalem)' },
  { value: 1.4, label: '1.4x (Pas)' },
  { value: 1.8, label: '1.8x (Cepat)' },
]

export const PES_HUD_ANCHOR_OPTIONS: { id: PesHudAnchor; label: string; shortLabel: string }[] = [
  { id: 'top_center', label: 'Atas Tengah', shortLabel: 'Atas Tengah' },
  { id: 'top_left', label: 'Kiri Atas', shortLabel: 'Kiri Atas' },
  { id: 'top_right', label: 'Kanan Atas', shortLabel: 'Kanan Atas' },
  { id: 'bottom_center', label: 'Bawah Tengah', shortLabel: 'Bawah Tengah' },
  { id: 'bottom_left', label: 'Kiri Bawah', shortLabel: 'Kiri Bawah' },
]

export const PES_HUD_STYLE_OPTIONS: { id: PesHudStyle; label: string; desc: string }[] = [
  { id: 'broadcast_wide', label: 'TV Lebar', desc: 'Klasik horizontal lebar' },
  { id: 'compact_pill', label: 'Ringkas UCL', desc: 'Slim & hemat layar' },
  { id: 'stacked_corner', label: 'Kotak Pojok', desc: 'Tumpuk 2 baris pojok' },
]

export const PES_CORNER_POS_OPTIONS: { id: PesCornerPos; label: string }[] = [
  { id: 'auto', label: 'Otomatis' },
  { id: 'top_right', label: 'Kanan Atas' },
  { id: 'top_left', label: 'Kiri Atas' },
  { id: 'hidden', label: 'Sembunyi' },
]

export const BRACKET_ZOOM_OPTIONS: {
  id: BracketZoomFocus
  label: string
  shortLabel: string
}[] = [
  { id: 'full', label: 'Semua Skema', shortLabel: 'Semua' },
  { id: 'pool_atas', label: 'Pool Atas', shortLabel: 'Pool Atas' },
  { id: 'pool_bawah', label: 'Pool Bawah', shortLabel: 'Pool Bawah' },
  { id: 'final', label: 'Final & Juara 3', shortLabel: 'Final & J3' },
]

export const MODE_META: {
  id: BroadcastMode
  label: string
  badge: string
  transparent?: boolean
  desc: string
}[] = [
  {
    id: 'scoreboard',
    label: 'Scoreboard In-Game',
    badge: 'HUD Live',
    transparent: true,
    desc: 'Overlay skor in-game transparan untuk OBS di atas feed game.',
  },
  {
    id: 'dual',
    label: 'Dual Match (2 Game)',
    badge: '2 Game + 1 Cam',
    transparent: true,
    desc: '2 layar pertandingan bersamaan lengkap skor & lubang kamera caster.',
  },
  {
    id: 'matchup',
    label: 'Matchup / VS',
    badge: '1920×1080',
    desc: 'Layar pengenalan dua tim sebelum match dimulai.',
  },
  {
    id: 'break',
    label: 'Half Time / Jeda',
    badge: '1920×1080',
    desc: 'Layar istirahat pergantian babak atau jeda pertandingan.',
  },
  {
    id: 'winner',
    label: 'Full Time / Winner',
    badge: '1920×1080',
    desc: 'Pengumuman pemenang & skor akhir pertandingan.',
  },
  {
    id: 'caster',
    label: 'Caster & Draft Frame',
    badge: 'Cam / Draft',
    transparent: true,
    desc: 'Frame kamera caster transparan (1 cam draft, full cam, atau 2 caster).',
  },
  {
    id: 'bracket',
    label: 'Skema Bracket',
    badge: '8 Tim / Zoom',
    desc: 'Skema turnamen 8 tim otomatis dengan animasi Zoom Morph Pool Atas/Bawah/Final.',
  },
]

export function getPublicTeamById(
  teams: PublicTeam[] | undefined,
  id?: string | null
): PublicTeam | null {
  if (!id) return null
  const list = teams && teams.length > 0 ? teams : DEFAULT_PUBLIC_TEAMS
  return list.find((t) => t.id === id) || null
}

export function buildDefaultPublicBracket(
  teams: PublicTeam[] = DEFAULT_PUBLIC_TEAMS,
  boDefault: 1 | 3 | 5 = 1
): BracketMatchSnapshot[] {
  const t = (idx: number) => teams[idx]?.id || null
  return [
    { key: 'QF1', title: 'Perempat Final 1', pool: 'A', team1Id: t(0), team2Id: t(1), score1: 0, score2: 0, penScore1: 0, penScore2: 0, winnerId: null, bo: boDefault },
    { key: 'QF2', title: 'Perempat Final 2', pool: 'A', team1Id: t(2), team2Id: t(3), score1: 0, score2: 0, penScore1: 0, penScore2: 0, winnerId: null, bo: boDefault },
    { key: 'QF3', title: 'Perempat Final 3', pool: 'B', team1Id: t(4), team2Id: t(5), score1: 0, score2: 0, penScore1: 0, penScore2: 0, winnerId: null, bo: boDefault },
    { key: 'QF4', title: 'Perempat Final 4', pool: 'B', team1Id: t(6), team2Id: t(7), score1: 0, score2: 0, penScore1: 0, penScore2: 0, winnerId: null, bo: boDefault },
    { key: 'SF1', title: 'Semi Final Atas', pool: 'A', team1Id: null, team2Id: null, score1: 0, score2: 0, penScore1: 0, penScore2: 0, winnerId: null, bo: boDefault === 1 ? 1 : 3 },
    { key: 'SF2', title: 'Semi Final Bawah', pool: 'B', team1Id: null, team2Id: null, score1: 0, score2: 0, penScore1: 0, penScore2: 0, winnerId: null, bo: boDefault === 1 ? 1 : 3 },
    { key: 'B3', title: 'Perebutan Juara 3', pool: 'championship', team1Id: null, team2Id: null, score1: 0, score2: 0, penScore1: 0, penScore2: 0, winnerId: null, bo: boDefault === 1 ? 1 : 3 },
    { key: 'GF', title: 'Grand Final', pool: 'championship', team1Id: null, team2Id: null, score1: 0, score2: 0, penScore1: 0, penScore2: 0, winnerId: null, bo: boDefault === 1 ? 1 : 5 },
  ]
}

export const DEFAULT_PUBLIC_BROADCAST_CONFIG: PublicBroadcastConfig = {
  mode: 'matchup',
  aspectRatio: '16:9',
  overlayVisible: true,
  themeId: 'oranye',
  customThemeHex: '#6D28D9',
  patternStyle: 'ketupat',

  eventName: 'TURBO ESPORT CUP 2026',
  eventBadgeText: 'TEC26',
  headerShowLeftLogo: true,
  headerLeftText: 'OFFICIAL LIVE BROADCAST · OPEN TOURNAMENT',
  headerLogoUrl: '',
  eventLogoUrl: '',
  footerEnabled: true,
  footerText: '@esportcup.official · stream@sans.design',
  footerShowSocialIcons: true,

  teams: DEFAULT_PUBLIC_TEAMS,

  team1Id: 'team_1',
  team2Id: 'team_2',
  score1: 0,
  score2: 0,
  penaltyEnabled: false,
  penScore1: 0,
  penScore2: 0,
  boFormat: 1,
  roundLabel: 'PEREMPAT FINAL 1',
  gameLabel: 'BABAK 1',
  matchNote: 'Pemenang melaju ke Semi Final Atas',

  m2Team1Id: 'team_3',
  m2Team2Id: 'team_4',
  m2Score1: 0,
  m2Score2: 0,
  m2RoundLabel: 'PEREMPAT FINAL 2',
  m2GameLabel: 'BABAK 1',
  dualShowCasterCam: true,

  scoreboardFramed: false,
  hudTopOffset: 24,
  hudScale: 100,
  hudSideColorMode: 'faculty',
  showCornerBranding: true,
  cornerLeftMargin: 285,
  pesHudAnchor: 'top_center',
  pesHudStyle: 'broadcast_wide',
  pesHudOffsetX: 0,
  pesHudOffsetY: 0,
  pesHudShowStageBadge: true,
  pesHudCornerPos: 'auto',

  eventRightTitle: 'TURBO CUP',
  eventRightSub: 'eFOOTBALL · LIVE',
  sportPreset: 'pes',
  sportLabel: 'eFOOTBALL / PES',
  showTicker: false,
  tickerText: 'TURBO ESPORT CUP 2026 · LIVE BROADCAST · CUSTOM BROADCAST STUDIO',

  breakTitle: 'HALF TIME · JEDA BABAK 1',
  breakSubtitle: 'Istirahat pergantian babak · Skor sementara tampil di layar',
  showUpNextInBreak: true,

  winnerSide: 1,
  winnerNote: 'RESMI MELAJU KE BABAK SELANJUTNYA',

  casterLayout: 'single_cam_draft',
  caster1Name: 'CASTER UTAMA',
  caster1Role: 'Play-by-Play',
  caster2Name: '',
  caster2Role: 'Analyst',
  casterTitle: 'CASTER DESK & ANALISIS',
  casterShowDualInfo: false,

  bracketMatchesSnapshot: buildDefaultPublicBracket(DEFAULT_PUBLIC_TEAMS, 1),
  activeBracketKey: 'QF1',
  bracketZoomFocus: 'full',

  stingerEnabled: true,
  stingerMode: 'auto_brand',
  stingerSpeed: 1.4,
  stingerCustomVideoUrl: '',
  stingerNonce: 0,

  seq: 1,
  updatedAt: 0,
}

export interface ResolvedPesHudLayout {
  anchor: PesHudAnchor
  style: PesHudStyle
  x: number
  y: number
  baseW: number
  baseH: number
  scale: number
  showStageBadge: boolean
  showPenBar: boolean
  cornerPos: 'top_right' | 'top_left' | 'hidden'
}

export function resolvePublicPesScoreboardLayout(
  config: PublicBroadcastConfig
): ResolvedPesHudLayout {
  const anchor: PesHudAnchor = config.pesHudAnchor || 'top_center'
  const style: PesHudStyle = config.pesHudStyle || 'broadcast_wide'
  const scale = Math.max(0.65, Math.min(1.4, (config.hudScale ?? 100) / 100))
  const showStageBadge = config.pesHudShowStageBadge !== false
  const showPenBar =
    Boolean(config.penaltyEnabled) ||
    (config.gameLabel || '').toUpperCase().includes('PENALTI') ||
    (config.penScore1 || 0) > 0 ||
    (config.penScore2 || 0) > 0

  let baseW = 748
  let mainH = 62
  let stripH = showStageBadge ? 28 : 0
  let penH = showPenBar ? 38 : 0

  if (style === 'compact_pill') {
    baseW = 556
    mainH = 52
    stripH = showStageBadge ? 24 : 0
    penH = showPenBar ? 34 : 0
  } else if (style === 'stacked_corner') {
    baseW = 368
    mainH = 102
    stripH = showStageBadge ? 28 : 0
    penH = showPenBar ? 34 : 0
  }

  const baseH = stripH + mainH + penH
  const scaledW = baseW * scale
  const scaledH = baseH * scale
  const mX = 36
  const mYTop = Math.max(8, config.hudTopOffset ?? 24)
  const mYBot = config.showTicker ? 56 : 26

  let baseX = (1920 - scaledW) / 2
  let baseY = mYTop

  if (anchor === 'top_left') {
    baseX = mX
    baseY = mYTop
  } else if (anchor === 'top_right') {
    baseX = 1920 - mX - scaledW
    baseY = mYTop
  } else if (anchor === 'bottom_center') {
    baseX = (1920 - scaledW) / 2
    baseY = 1080 - mYBot - scaledH
  } else if (anchor === 'bottom_left') {
    baseX = mX
    baseY = 1080 - mYBot - scaledH
  }

  const x = Math.max(
    8,
    Math.min(1920 - scaledW - 8, Math.round(baseX + (config.pesHudOffsetX ?? 0)))
  )
  const y = Math.max(
    8,
    Math.min(1080 - scaledH - 8, Math.round(baseY + (config.pesHudOffsetY ?? 0)))
  )

  let cornerPos: 'top_right' | 'top_left' | 'hidden' = 'top_right'
  if (!config.showCornerBranding || config.pesHudCornerPos === 'hidden') {
    cornerPos = 'hidden'
  } else if (config.pesHudCornerPos === 'top_left') {
    cornerPos = 'top_left'
  } else if (config.pesHudCornerPos === 'top_right') {
    cornerPos = 'top_right'
  } else {
    cornerPos = x + scaledW > 1490 && y < 120 ? 'top_left' : 'top_right'
  }

  return {
    anchor,
    style,
    x,
    y,
    baseW,
    baseH,
    scale,
    showStageBadge,
    showPenBar,
    cornerPos,
  }
}
