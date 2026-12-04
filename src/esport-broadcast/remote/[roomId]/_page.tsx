'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient as createSupabaseClient } from '@/lib/supabase/client'
import SansLogo from '@/components/SansLogo'
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Eye,
  EyeOff,
  Flame,
  LayoutGrid,
  Minus,
  Plus,
  Radio,
  RefreshCw,
  Smartphone,
  Sparkles,
  Trophy,
  Wifi,
  WifiOff,
  ZoomIn,
} from 'lucide-react'
import {
  BRACKET_ZOOM_OPTIONS,
  DEFAULT_PUBLIC_BROADCAST_CONFIG,
  MODE_META,
  PES_HUD_ANCHOR_OPTIONS,
  PES_HUD_STYLE_OPTIONS,
  PublicBroadcastConfig,
  PublicSportPresetKey,
  getPublicTeamById,
  getPublicTheme,
} from '../../types'
import {
  PUBLIC_PEER_CONFIG,
  applyStageKeyToPublicConfig,
  buildPublicSportPresetConfig,
  getCurrentStageKey,
  getPublicBroadcastFlow,
  getPublicChannelName,
  getPublicPeerHostId,
  getPublicStorageKey,
  hasValidSupabaseConfig,
  isFootballPreset,
  loadSnapshotMatchIntoPublicConfig,
  propagatePublicBracketSnapshots,
  sanitizePublicConfig,
  sanitizeRoomId,
  syncCurrentMatchToBracketSnapshot,
} from '../../flowSync'

const QUICK_ROOMS = ['LIVE1', 'MATCH1', 'MATCH2']

export default function PublicRemoteControlClient({ roomId }: { roomId: string }) {
  const router = useRouter()
  const cleanRoom = sanitizeRoomId(roomId)
  const storageKey = getPublicStorageKey(cleanRoom)
  const channelName = getPublicChannelName(cleanRoom)
  const hostPeerId = getPublicPeerHostId(cleanRoom)

  const [config, setConfig] = useState<PublicBroadcastConfig>(
    DEFAULT_PUBLIC_BROADCAST_CONFIG
  )
  const [hostConnected, setHostConnected] = useState(false)
  const [obsConnected, setObsConnected] = useState(false)
  const [p2pConnected, setP2pConnected] = useState(false)
  const [syncPulse, setSyncPulse] = useState(false)
  const [wakeLocked, setWakeLocked] = useState(false)

  const configRef = useRef(config)
  configRef.current = config
  const seqRef = useRef<number>(1)
  const updatedAtRef = useRef<number>(0)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const peerConnRef = useRef<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabaseChannelRef = useRef<any>(null)
  const bcRef = useRef<BroadcastChannel | null>(null)

  // Coalesced sequential POST queue so fast score taps never collide out of order
  const sendingRef = useRef(false)
  const pendingPostRef = useRef<PublicBroadcastConfig | null>(null)

  const vibrate = useCallback((ms = 14) => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(ms)
      }
    } catch {
      // ignore unsupported
    }
  }, [])

  // Request screen WakeLock so referee/operator screen doesn't sleep mid-match
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let lock: any = null
    const acquire = async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const nav = navigator as any
        if (nav?.wakeLock?.request) {
          lock = await nav.wakeLock.request('screen')
          setWakeLocked(true)
        }
      } catch {
        setWakeLocked(false)
      }
    }
    acquire()
    const onVis = () => {
      if (document.visibilityState === 'visible') acquire()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      try {
        lock?.release()
      } catch {
        // ignore
      }
    }
  }, [])

  const applyServerState = useCallback((raw: Partial<PublicBroadcastConfig> | null) => {
    if (!raw) return
    const next = sanitizePublicConfig(raw)
    const incSeq = next.seq ?? 0
    const incTs = next.updatedAt ?? 0

    if (
      incSeq > 0 &&
      incSeq < seqRef.current &&
      incTs <= updatedAtRef.current + 12000
    ) {
      return
    }
    if (incSeq === seqRef.current && incTs <= updatedAtRef.current) {
      return
    }

    seqRef.current = Math.max(seqRef.current, incSeq)
    updatedAtRef.current = Math.max(updatedAtRef.current, incTs)
    setConfig(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // ignore
    }
  }, [storageKey])

  const flushPostQueue = useCallback(async () => {
    if (sendingRef.current) return
    sendingRef.current = true
    try {
      while (pendingPostRef.current) {
        const snapshot = pendingPostRef.current
        pendingPostRef.current = null
        try {
          const res = await fetch(`/api/esport-broadcast/${cleanRoom}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ client: 'mobile-remote', state: snapshot }),
          })
          if (res.ok) {
            const data = await res.json()
            setHostConnected(Boolean(data.hostConnected))
            setObsConnected(Boolean(data.obsConnected))
          }
        } catch {
          // ignore transient offline
        }
      }
    } finally {
      sendingRef.current = false
    }
  }, [cleanRoom])

  const broadcastUpdate = useCallback(
    (updater: (prev: PublicBroadcastConfig) => PublicBroadcastConfig) => {
      vibrate(14)
      const nextRaw = updater(configRef.current)
      const nextSynced =
        nextRaw.activeBracketKey && nextRaw.mode !== 'bracket'
          ? {
              ...nextRaw,
              bracketMatchesSnapshot: syncCurrentMatchToBracketSnapshot(nextRaw),
            }
          : nextRaw
      const nextSeq = Math.max(seqRef.current + 1, (nextSynced.seq ?? 0) + 1)
      const nextTs = Date.now()
      seqRef.current = nextSeq
      updatedAtRef.current = nextTs

      const next: PublicBroadcastConfig = {
        ...nextSynced,
        seq: nextSeq,
        updatedAt: nextTs,
      }
      setConfig(next)
      setSyncPulse(true)
      window.setTimeout(() => setSyncPulse(false), 300)

      try {
        localStorage.setItem(storageKey, JSON.stringify(next))
      } catch {
        // ignore
      }

      try {
        bcRef.current?.postMessage({ type: 'state', state: next })
      } catch {
        // ignore
      }

      if (peerConnRef.current && peerConnRef.current.open) {
        try {
          peerConnRef.current.send({ type: 'state', state: next })
        } catch {
          // ignore
        }
      }

      if (supabaseChannelRef.current) {
        try {
          supabaseChannelRef.current.send({
            type: 'broadcast',
            event: 'state',
            payload: { state: next },
          })
        } catch {
          // ignore
        }
      }

      pendingPostRef.current = next
      void flushPostQueue()
    },
    [storageKey, flushPostQueue, vibrate]
  )

  // BroadcastChannel + initial local read
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        const parsed = sanitizePublicConfig(JSON.parse(saved))
        seqRef.current = Math.max(seqRef.current, parsed.seq ?? 1)
        updatedAtRef.current = Math.max(updatedAtRef.current, parsed.updatedAt ?? 0)
        setConfig(parsed)
      }
    } catch {
      // ignore
    }

    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(channelName)
      bc.onmessage = (ev) => {
        if (ev?.data?.type === 'state' && ev.data.state) {
          applyServerState(ev.data.state)
        }
      }
      bcRef.current = bc
      return () => {
        bc.close()
        bcRef.current = null
      }
    }
  }, [storageKey, channelName, applyServerState])

  // PeerJS Bidirectional Client -> Host
  useEffect(() => {
    let mounted = true
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let peer: any = null
    let retryTimer: number | null = null

    const connect = async () => {
      try {
        const { default: Peer } = await import('peerjs')
        if (!mounted) return
        const remoteId = `sanspubrem_${cleanRoom}_${Math.random().toString(36).slice(2, 7)}`
        peer = new Peer(remoteId, PUBLIC_PEER_CONFIG)

        const openHostConn = () => {
          if (!mounted || !peer || peer.destroyed) return
          const conn = peer.connect(hostPeerId, { reliable: true })
          conn.on('open', () => {
            if (!mounted) return
            peerConnRef.current = conn
            setP2pConnected(true)
            setHostConnected(true)
            try {
              conn.send({ type: 'remote-hello', roomId: cleanRoom })
            } catch {
              // ignore
            }
          })
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          conn.on('data', (payload: any) => {
            if (payload?.type === 'state' && payload.state) {
              applyServerState(payload.state)
            }
          })
          conn.on('close', () => {
            if (!mounted) return
            setP2pConnected(false)
            if (retryTimer === null) {
              retryTimer = window.setTimeout(() => {
                retryTimer = null
                openHostConn()
              }, 3500)
            }
          })
        }

        peer.on('open', openHostConn)
        peer.on('error', () => {
          if (!mounted) return
          setP2pConnected(false)
          if (retryTimer === null) {
            retryTimer = window.setTimeout(() => {
              retryTimer = null
              openHostConn()
            }, 4500)
          }
        })
      } catch {
        setP2pConnected(false)
      }
    }

    connect()
    return () => {
      mounted = false
      if (retryTimer) window.clearTimeout(retryTimer)
      try {
        peer?.destroy()
      } catch {
        // ignore
      }
    }
  }, [cleanRoom, hostPeerId, applyServerState])

  // Guarded Supabase Realtime
  useEffect(() => {
    if (!hasValidSupabaseConfig()) return
    const supabase = createSupabaseClient()
    const channel = supabase
      .channel(`pub-broadcast-${cleanRoom}`)
      .on('broadcast', { event: 'state' }, (msg) => {
        if (msg?.payload?.state) {
          applyServerState(msg.payload.state)
        }
      })
      .subscribe()
    supabaseChannelRef.current = channel
    return () => {
      supabase.removeChannel(channel)
      supabaseChannelRef.current = null
    }
  }, [cleanRoom, applyServerState])

  // REST HTTP Presence + Poll
  useEffect(() => {
    let active = true

    const ping = async (type: 'remote-hello' | 'remote-heartbeat') => {
      try {
        const res = await fetch(`/api/esport-broadcast/${cleanRoom}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type }),
        })
        if (res.ok && active) {
          const data = await res.json()
          setHostConnected(Boolean(data.hostConnected))
          setObsConnected(Boolean(data.obsConnected))
          if (data.state) applyServerState(data.state)
        }
      } catch {
        // ignore
      }
    }

    const poll = async () => {
      try {
        const res = await fetch(`/api/esport-broadcast/${cleanRoom}`, {
          cache: 'no-store',
        })
        if (res.ok && active) {
          const data = await res.json()
          setHostConnected(Boolean(data.hostConnected))
          setObsConnected(Boolean(data.obsConnected))
          if (data.state) applyServerState(data.state)
        }
      } catch {
        // ignore
      }
    }

    ping('remote-hello')
    const pTimer = window.setInterval(poll, 1600)
    const hbTimer = window.setInterval(() => ping('remote-heartbeat'), 5000)

    return () => {
      active = false
      window.clearInterval(pTimer)
      window.clearInterval(hbTimer)
    }
  }, [cleanRoom, applyServerState])

  const team1 =
    getPublicTeamById(config.teams, config.team1Id) || config.teams[0]
  const team2 =
    getPublicTeamById(config.teams, config.team2Id) ||
    config.teams[1] ||
    config.teams[0]
  const m2Team1 =
    getPublicTeamById(config.teams, config.m2Team1Id) ||
    config.teams[2] ||
    team1
  const m2Team2 =
    getPublicTeamById(config.teams, config.m2Team2Id) ||
    config.teams[3] ||
    team2

  const flowStages = useMemo(() => getPublicBroadcastFlow(config), [config])
  const currentStageKey = useMemo(() => getCurrentStageKey(config), [config])
  const currentStageIdx = flowStages.findIndex((s) => s.key === currentStageKey)
  const prevStage = currentStageIdx > 0 ? flowStages[currentStageIdx - 1] : null
  const nextStage =
    currentStageIdx >= 0 && currentStageIdx < flowStages.length - 1
      ? flowStages[currentStageIdx + 1]
      : null

  const theme = getPublicTheme(config.themeId, config.customThemeHex)
  const isPes = isFootballPreset(config)
  const showPenaltyBox =
    isPes &&
    (config.score1 === config.score2 ||
      Boolean(config.penaltyEnabled) ||
      (config.penScore1 || 0) > 0 ||
      (config.penScore2 || 0) > 0)

  const bracketList = useMemo(
    () => propagatePublicBracketSnapshots(config.bracketMatchesSnapshot, config.teams),
    [config.bracketMatchesSnapshot, config.teams]
  )

  return (
    <div className="min-h-screen bg-[#120CD6] text-white font-sans pb-28 select-none">
      {/* Sticky Flat SANS Header */}
      <header className="sticky top-0 z-30 bg-white text-[#111111] border-b-2 border-[#111111] px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <SansLogo variant="blue" width={30} className="shrink-0" />
            <span
              className="inline-flex items-center justify-center px-2 py-1 rounded-lg border border-[#111111] text-[11px] font-bold tracking-wider shrink-0"
              style={{ backgroundColor: theme.bg, color: theme.accentText }}
            >
              {(config.eventBadgeText || 'LIVE').slice(0, 6)}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5 text-[#120CD6] shrink-0" />
                <span className="text-xs font-bold truncate text-[#111111]">
                  {config.eventName || 'Public Broadcast'}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 truncate">
                Room <strong className="text-[#120CD6]">{cleanRoom}</strong> ·{' '}
                {config.roundLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border border-[#111111] ${
                p2pConnected || hostConnected
                  ? 'bg-[#E5FD5F] text-[#111111]'
                  : 'bg-[#F5F5F5] text-slate-600'
              }`}
            >
              {p2pConnected || hostConnected ? (
                <Wifi className="w-3 h-3" />
              ) : (
                <WifiOff className="w-3 h-3" />
              )}
              {p2pConnected ? 'P2P' : hostConnected ? 'SYNC' : 'WAIT'}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border border-[#111111] ${
                obsConnected
                  ? 'bg-[#120CD6] text-white'
                  : 'bg-[#F5F5F5] text-slate-500'
              }`}
            >
              <Radio className="w-3 h-3" />
              OBS
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-3.5 pt-3.5 space-y-3.5">
        {/* Room Switcher + Visibility + Stinger Quick Action */}
        <section className="rounded-2xl bg-white text-[#111111] border-2 border-[#111111] p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              {QUICK_ROOMS.map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    vibrate(10)
                    router.push(`/tools/esport-broadcast/remote/${r}`)
                  }}
                  className={`px-2 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                    cleanRoom === r
                      ? 'bg-[#120CD6] text-white border-[#111111]'
                      : 'bg-[#F5F5F5] text-[#111111] border-slate-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() =>
                  broadcastUpdate((p) => ({
                    ...p,
                    stingerNonce: (p.stingerNonce || 0) + 1,
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F908E0] border border-[#111111] text-white text-[11px] font-bold active:scale-95"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Stinger
              </button>

              <button
                onClick={() =>
                  broadcastUpdate((p) => ({
                    ...p,
                    overlayVisible: p.overlayVisible === false ? true : false,
                  }))
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#111111] text-[11px] font-bold active:scale-95 ${
                  config.overlayVisible !== false
                    ? 'bg-[#E5FD5F] text-[#111111]'
                    : 'bg-[#111111] text-white'
                }`}
              >
                {config.overlayVisible !== false ? (
                  <>
                    <Eye className="w-3.5 h-3.5" /> Live
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5" /> Hidden
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Quick Sport Preset Selector */}
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: 'pes', label: 'PES / Bola' },
                { id: 'mlbb', label: 'MLBB' },
                { id: 'futsal', label: 'Futsal' },
                { id: 'custom', label: 'Custom' },
              ] as { id: PublicSportPresetKey; label: string }[]
            ).map((sp) => (
              <button
                key={sp.id}
                onClick={() =>
                  broadcastUpdate((p) =>
                    buildPublicSportPresetConfig(p, sp.id, false)
                  )
                }
                className={`py-1.5 rounded-xl text-[11px] font-bold border transition ${
                  config.sportPreset === sp.id
                    ? 'bg-[#E5FD5F] text-[#111111] border-[#111111]'
                    : 'bg-[#F5F5F5] text-[#111111] border-slate-300'
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>
        </section>

        {/* Priority Bracket Zoom Morph Control */}
        <section
          className={`rounded-2xl border-2 border-[#111111] p-3 transition text-[#111111] ${
            config.mode === 'bracket' ? 'bg-[#E5FD5F]' : 'bg-white'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#120CD6]">
              <ZoomIn className="w-4 h-4" />
              ✳ ZOOM MORPH SKEMA {config.mode === 'bracket' ? '(AKTIF)' : ''}
            </span>
            {config.mode !== 'bracket' && (
              <button
                onClick={() =>
                  broadcastUpdate((p) => applyStageKeyToPublicConfig(p, 'skema'))
                }
                className="text-[11px] font-bold text-[#F908E0] underline"
              >
                Buka Skema di OBS
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {BRACKET_ZOOM_OPTIONS.map((opt) => {
              const active = (config.bracketZoomFocus || 'full') === opt.id
              return (
                <button
                  key={opt.id}
                  onClick={() =>
                    broadcastUpdate((p) => ({
                      ...p,
                      mode: 'bracket',
                      bracketZoomFocus: opt.id,
                    }))
                  }
                  className={`py-2 px-1 rounded-xl text-[11px] font-bold border active:scale-95 transition ${
                    active && config.mode === 'bracket'
                      ? 'bg-[#120CD6] text-white border-[#111111]'
                      : 'bg-[#F5F5F5] text-[#111111] border-slate-300'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              )
            })}
          </div>
        </section>

        {/* Main Active Match Score Control */}
        <section className="rounded-2xl bg-white text-[#111111] border-2 border-[#111111] p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Flame
                className={`w-4 h-4 transition-transform ${
                  syncPulse ? 'text-[#F908E0] scale-125' : 'text-[#120CD6]'
                }`}
              />
              <span className="text-xs font-bold uppercase tracking-wide text-[#120CD6]">
                Skor Match Utama
              </span>
            </div>
            <button
              onClick={() =>
                broadcastUpdate((p) => ({
                  ...p,
                  team1Id: p.team2Id,
                  team2Id: p.team1Id,
                  score1: p.score2,
                  score2: p.score1,
                  penScore1: p.penScore2,
                  penScore2: p.penScore1,
                  winnerSide: p.winnerSide === 1 ? 2 : 1,
                }))
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5F5F5] border border-[#111111] text-[#111111] text-[11px] font-semibold active:scale-95"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> Tukar Sisi
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {/* Team 1 Control Card */}
            <div className="rounded-xl bg-[#F5F5F5] border border-slate-300 p-2.5 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                {team1.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={team1.logoUrl}
                    alt={team1.shortName}
                    className="w-7 h-7 rounded object-contain bg-white border border-[#111111] p-0.5 shrink-0"
                  />
                ) : (
                  <span
                    className="w-3 h-7 rounded-sm border border-[#111111] shrink-0"
                    style={{ backgroundColor: team1.color }}
                  />
                )}
                <select
                  value={team1.id}
                  onChange={(e) =>
                    broadcastUpdate((p) => ({ ...p, team1Id: e.target.value }))
                  }
                  className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-[#111111]"
                >
                  {config.teams.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {tm.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="text-center py-1">
                <div className="text-5xl font-bold tracking-tight text-[#111111]">
                  {config.score1}
                </div>
                <div className="text-[10px] font-semibold text-slate-600 truncate">
                  {team1.fullName}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() =>
                    broadcastUpdate((p) => ({
                      ...p,
                      score1: Math.max(0, p.score1 - 1),
                    }))
                  }
                  className="h-12 rounded-xl bg-white hover:bg-slate-200 border border-[#111111] active:scale-95 flex items-center justify-center text-[#111111]"
                >
                  <Minus className="w-5 h-5" />
                </button>
                <button
                  onClick={() =>
                    broadcastUpdate((p) => ({
                      ...p,
                      score1: p.score1 + 1,
                    }))
                  }
                  className="h-12 rounded-xl bg-[#E5FD5F] hover:opacity-90 border-2 border-[#111111] active:scale-95 flex items-center justify-center text-[#111111] font-bold"
                >
                  <Plus className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Team 2 Control Card */}
            <div className="rounded-xl bg-[#F5F5F5] border border-slate-300 p-2.5 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                {team2.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={team2.logoUrl}
                    alt={team2.shortName}
                    className="w-7 h-7 rounded object-contain bg-white border border-[#111111] p-0.5 shrink-0"
                  />
                ) : (
                  <span
                    className="w-3 h-7 rounded-sm border border-[#111111] shrink-0"
                    style={{ backgroundColor: team2.color }}
                  />
                )}
                <select
                  value={team2.id}
                  onChange={(e) =>
                    broadcastUpdate((p) => ({ ...p, team2Id: e.target.value }))
                  }
                  className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-[#111111]"
                >
                  {config.teams.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {tm.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="text-center py-1">
                <div className="text-5xl font-bold tracking-tight text-[#111111]">
                  {config.score2}
                </div>
                <div className="text-[10px] font-semibold text-slate-600 truncate">
                  {team2.fullName}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() =>
                    broadcastUpdate((p) => ({
                      ...p,
                      score2: Math.max(0, p.score2 - 1),
                    }))
                  }
                  className="h-12 rounded-xl bg-white hover:bg-slate-200 border border-[#111111] active:scale-95 flex items-center justify-center text-[#111111]"
                >
                  <Minus className="w-5 h-5" />
                </button>
                <button
                  onClick={() =>
                    broadcastUpdate((p) => ({
                      ...p,
                      score2: p.score2 + 1,
                    }))
                  }
                  className="h-12 rounded-xl bg-[#E5FD5F] hover:opacity-90 border-2 border-[#111111] active:scale-95 flex items-center justify-center text-[#111111] font-bold"
                >
                  <Plus className="w-6 h-6" />
                </button>
              </div>
            </div>
          </div>

          {/* Smart Penalty Box when Football/Futsal is tied or active */}
          {showPenaltyBox && (
            <div className="rounded-xl bg-[#E5FD5F]/40 border-2 border-[#111111] p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#111111]">
                  ⚽ ADU PENALTI {config.penaltyEnabled ? '(SEDANG TAMPIL)' : '(SIAP)'}
                </span>
                <button
                  onClick={() =>
                    broadcastUpdate((p) => ({
                      ...p,
                      penaltyEnabled: !p.penaltyEnabled,
                      gameLabel: !p.penaltyEnabled ? 'ADU PENALTI' : 'BABAK 2',
                    }))
                  }
                  className={`px-2 py-1 rounded-lg border border-[#111111] text-[10px] font-bold ${
                    config.penaltyEnabled
                      ? 'bg-[#120CD6] text-white'
                      : 'bg-white text-[#111111]'
                  }`}
                >
                  {config.penaltyEnabled ? 'Sembunyikan Bar' : 'Tampilkan Bar'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center justify-between bg-white border border-slate-300 rounded-lg p-1.5">
                  <button
                    onClick={() =>
                      broadcastUpdate((p) => ({
                        ...p,
                        penScore1: Math.max(0, (p.penScore1 || 0) - 1),
                      }))
                    }
                    className="w-9 h-9 rounded-lg bg-[#F5F5F5] border border-slate-300 flex items-center justify-center"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="text-center">
                    <div className="text-lg font-bold text-[#120CD6]">
                      {config.penScore1 ?? 0}
                    </div>
                    <div className="text-[9px] text-slate-600">{team1.shortName} PEN</div>
                  </div>
                  <button
                    onClick={() =>
                      broadcastUpdate((p) => ({
                        ...p,
                        penaltyEnabled: true,
                        penScore1: (p.penScore1 || 0) + 1,
                      }))
                    }
                    className="w-9 h-9 rounded-lg bg-[#E5FD5F] border border-[#111111] text-[#111111] flex items-center justify-center font-bold"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between bg-white border border-slate-300 rounded-lg p-1.5">
                  <button
                    onClick={() =>
                      broadcastUpdate((p) => ({
                        ...p,
                        penScore2: Math.max(0, (p.penScore2 || 0) - 1),
                      }))
                    }
                    className="w-9 h-9 rounded-lg bg-[#F5F5F5] border border-slate-300 flex items-center justify-center"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="text-center">
                    <div className="text-lg font-bold text-[#120CD6]">
                      {config.penScore2 ?? 0}
                    </div>
                    <div className="text-[9px] text-slate-600">{team2.shortName} PEN</div>
                  </div>
                  <button
                    onClick={() =>
                      broadcastUpdate((p) => ({
                        ...p,
                        penaltyEnabled: true,
                        penScore2: (p.penScore2 || 0) + 1,
                      }))
                    }
                    className="w-9 h-9 rounded-lg bg-[#E5FD5F] border border-[#111111] text-[#111111] flex items-center justify-center font-bold"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Reset Score button */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              onClick={() =>
                broadcastUpdate((p) => ({
                  ...p,
                  score1: 0,
                  score2: 0,
                  penScore1: 0,
                  penScore2: 0,
                  penaltyEnabled: false,
                }))
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F5F5F5] border border-[#111111] text-[11px] font-bold text-[#111111]"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reset 0 - 0
            </button>

            <button
              onClick={() =>
                broadcastUpdate((p) => ({
                  ...p,
                  aspectRatio: p.aspectRatio === '9:16' ? '16:9' : '9:16',
                }))
              }
              className="px-3 py-1.5 rounded-xl bg-[#F5F5F5] border border-[#111111] text-[11px] font-bold text-[#120CD6]"
            >
              Rasio: {config.aspectRatio}
            </button>
          </div>
        </section>

        {/* Dual Match 2 Quick Score when in Dual Mode */}
        {config.mode === 'dual' && (
          <section className="rounded-2xl bg-white text-[#111111] border-2 border-[#111111] p-3 space-y-2">
            <div className="text-xs font-bold text-[#120CD6]">
              ✳ MATCH 2 (DUAL SIMULTAN)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center justify-between bg-[#F5F5F5] border border-slate-300 rounded-xl p-2">
                <button
                  onClick={() =>
                    broadcastUpdate((p) => ({
                      ...p,
                      m2Score1: Math.max(0, p.m2Score1 - 1),
                    }))
                  }
                  className="w-9 h-9 rounded-lg bg-white border border-slate-300 flex items-center justify-center"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <div className="text-center px-1">
                  <div className="text-lg font-bold">{config.m2Score1}</div>
                  <div className="text-[10px] font-semibold text-slate-600 truncate max-w-[70px]">
                    {m2Team1.name}
                  </div>
                </div>
                <button
                  onClick={() =>
                    broadcastUpdate((p) => ({
                      ...p,
                      m2Score1: p.m2Score1 + 1,
                    }))
                  }
                  className="w-9 h-9 rounded-lg bg-[#E5FD5F] border border-[#111111] text-[#111111] flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between bg-[#F5F5F5] border border-slate-300 rounded-xl p-2">
                <button
                  onClick={() =>
                    broadcastUpdate((p) => ({
                      ...p,
                      m2Score2: Math.max(0, p.m2Score2 - 1),
                    }))
                  }
                  className="w-9 h-9 rounded-lg bg-white border border-slate-300 flex items-center justify-center"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <div className="text-center px-1">
                  <div className="text-lg font-bold">{config.m2Score2}</div>
                  <div className="text-[10px] font-semibold text-slate-600 truncate max-w-[70px]">
                    {m2Team2.name}
                  </div>
                </div>
                <button
                  onClick={() =>
                    broadcastUpdate((p) => ({
                      ...p,
                      m2Score2: p.m2Score2 + 1,
                    }))
                  }
                  className="w-9 h-9 rounded-lg bg-[#E5FD5F] border border-[#111111] text-[#111111] flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Flexible PES HUD Position Quick Control */}
        {isPes && (
          <section className="rounded-2xl bg-white text-[#111111] border-2 border-[#111111] p-3 space-y-2">
            <div className="text-xs font-bold text-[#120CD6]">
              ✳ Posisi &amp; Gaya Scoreboard Bola/PES
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {PES_HUD_STYLE_OPTIONS.map((st) => (
                <button
                  key={st.id}
                  onClick={() =>
                    broadcastUpdate((p) => ({
                      ...p,
                      mode: 'scoreboard',
                      pesHudStyle: st.id,
                    }))
                  }
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border ${
                    (config.pesHudStyle || 'broadcast_wide') === st.id
                      ? 'bg-[#E5FD5F] text-[#111111] border-[#111111]'
                      : 'bg-[#F5F5F5] text-[#111111] border-slate-300'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {PES_HUD_ANCHOR_OPTIONS.map((anc) => (
                <button
                  key={anc.id}
                  onClick={() =>
                    broadcastUpdate((p) => ({
                      ...p,
                      mode: 'scoreboard',
                      pesHudAnchor: anc.id,
                      pesHudOffsetX: 0,
                      pesHudOffsetY: 0,
                    }))
                  }
                  className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border ${
                    (config.pesHudAnchor || 'top_center') === anc.id
                      ? 'bg-[#120CD6] text-white border-[#111111]'
                      : 'bg-[#F5F5F5] text-[#111111] border-slate-300'
                  }`}
                >
                  {anc.shortLabel}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Switch OBS Scene Mode Directly */}
        <section className="rounded-2xl bg-white text-[#111111] border-2 border-[#111111] p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#120CD6]">
            <LayoutGrid className="w-4 h-4" /> ✳ Pindah Layar OBS Cepat
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {MODE_META.map((m) => (
              <button
                key={m.id}
                onClick={() =>
                  broadcastUpdate((p) => ({ ...p, mode: m.id }))
                }
                className={`py-2 px-2.5 rounded-xl text-left text-[11px] font-bold border transition active:scale-95 ${
                  config.mode === m.id
                    ? 'bg-[#E5FD5F] text-[#111111] border-[#111111]'
                    : 'bg-[#F5F5F5] text-[#111111] border-slate-300'
                }`}
              >
                <div className="truncate">{m.label}</div>
              </button>
            ))}
          </div>
        </section>

        {/* Load Match from 8-Team Bracket */}
        <section className="rounded-2xl bg-white text-[#111111] border-2 border-[#111111] p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#120CD6]">
            <Trophy className="w-4 h-4" /> ✳ Muat Match Dari Skema (8 Tim)
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {bracketList.map((bm) => {
              const a = getPublicTeamById(config.teams, bm.team1Id)
              const b = getPublicTeamById(config.teams, bm.team2Id)
              const isAct = config.activeBracketKey === bm.key
              return (
                <button
                  key={bm.key}
                  onClick={() =>
                    broadcastUpdate((p) => loadSnapshotMatchIntoPublicConfig(p, bm.key))
                  }
                  className={`p-2 rounded-xl text-left border transition active:scale-95 ${
                    isAct
                      ? 'bg-[#E5FD5F] border-2 border-[#111111] text-[#111111]'
                      : 'bg-[#F5F5F5] border-slate-300 text-[#111111]'
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase text-[#120CD6]">
                    {bm.key} · {bm.title}
                  </div>
                  <div className="text-[11px] font-bold truncate mt-0.5">
                    {(a?.shortName || 'TBD')} {bm.score1}:{bm.score2}{' '}
                    {(b?.shortName || 'TBD')}
                  </div>
                </button>
              )
            })}
          </div>
          <div className="pt-2 border-t border-slate-200 text-center space-y-0.5">
            <p className="text-[10px] font-semibold text-slate-600">
              {wakeLocked ? 'WakeLock Aktif · Layar HP Tetap Menyala' : 'Remote Kontrol Siap'}
            </p>
            <p className="font-caveat text-sm font-bold text-[#120CD6]">
              SANS Design by @Ihsanelfikrie_ · ihsanelfikrie134@gmail.com
            </p>
          </div>
        </section>
      </main>

      {/* Sticky Bottom Stage Stepper Bar */}
      <footer className="fixed bottom-0 inset-x-0 z-40 bg-white border-t-2 border-[#111111] px-3.5 py-2.5">
        <div className="max-w-lg mx-auto grid grid-cols-2 gap-2.5">
          <button
            disabled={!prevStage}
            onClick={() =>
              prevStage &&
              broadcastUpdate((p) => applyStageKeyToPublicConfig(p, prevStage.key))
            }
            className={`h-12 rounded-xl px-3 flex items-center justify-center gap-2 text-xs font-bold border transition active:scale-95 ${
              prevStage
                ? 'bg-[#F5F5F5] border-[#111111] text-[#111111]'
                : 'bg-slate-100 border-slate-200 text-slate-400'
            }`}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {prevStage ? prevStage.shortLabel : 'Awal'}
            </span>
          </button>

          <button
            disabled={!nextStage}
            onClick={() =>
              nextStage &&
              broadcastUpdate((p) => applyStageKeyToPublicConfig(p, nextStage.key))
            }
            className={`h-12 rounded-xl px-3 flex items-center justify-center gap-2 text-xs font-bold transition active:scale-95 ${
              nextStage
                ? 'bg-[#F908E0] text-white border-2 border-[#111111]'
                : 'bg-slate-100 text-slate-400 border border-slate-200'
            }`}
          >
            <span className="truncate">
              {nextStage ? `Lanjut: ${nextStage.shortLabel}` : 'Akhir Alur'}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </footer>
    </div>
  )
}
