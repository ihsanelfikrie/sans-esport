'use client'

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import QRCode from 'qrcode'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { createClient as createSupabaseClient } from '@/lib/supabase/client'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileJson,
  HelpCircle,
  ImagePlus,
  Minus,
  Monitor,
  Palette,
  Plus,
  QrCode,
  Radio,
  RefreshCw,
  RotateCcw,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  Users,
  Video,
  Wifi,
  X,
  ZoomIn,
} from 'lucide-react'
import {
  BRACKET_ZOOM_OPTIONS,
  BreakPreset,
  DEFAULT_PUBLIC_BROADCAST_CONFIG,
  MODE_META,
  PES_CORNER_POS_OPTIONS,
  PES_HUD_ANCHOR_OPTIONS,
  PES_HUD_STYLE_OPTIONS,
  PIXEL_PATTERN_OPTIONS,
  PUBLIC_THEME_PRESETS,
  PublicBroadcastConfig,
  PublicSportPresetKey,
  PublicTeam,
  STINGER_SPEED_OPTIONS,
  getPublicTeamById,
  getPublicTheme,
  resolvePublicPesScoreboardLayout,
} from './types'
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
  resizeImageFileToDataUrl,
  sanitizePublicConfig,
  sanitizeRoomId,
  syncCurrentMatchToBracketSnapshot,
  syncRosterEditsToSnapshots,
} from './flowSync'
import { renderPublicBroadcastCanvas } from './shared'
import { usePublicAssetBundle } from './usePublicAssetBundle'
import DynamicStingerOverlay from './DynamicStingerOverlay'

type ControlTab = 'match' | 'brand' | 'teams' | 'bracket'

const BREAK_PRESETS: BreakPreset[] = [
  'HALF TIME · JEDA BABAK 1',
  'STARTING SOON',
  'TECHNICAL PAUSE',
  'PERTANDINGAN SELANJUTNYA',
]

function CockpitContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const rawRoom = searchParams.get('room') || 'LIVE1'
  const cleanRoom = sanitizeRoomId(rawRoom)

  const storageKey = getPublicStorageKey(cleanRoom)
  const channelName = getPublicChannelName(cleanRoom)
  const hostPeerId = getPublicPeerHostId(cleanRoom)

  const [config, setConfig] = useState<PublicBroadcastConfig>(
    DEFAULT_PUBLIC_BROADCAST_CONFIG
  )
  const [roomInput, setRoomInput] = useState(cleanRoom)
  const [activeTab, setActiveTab] = useState<ControlTab>('match')
  const [showSimBg, setShowSimBg] = useState(true)
  const [hostPeerReady, setHostPeerReady] = useState(false)
  const [remoteConnected, setRemoteConnected] = useState(false)
  const [obsConnected, setObsConnected] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const [qrOpen, setQrOpen] = useState(false)
  const [qrDataUrl, setQrDataUrl] = useState<string>('')
  const [obsGuideOpen, setObsGuideOpen] = useState(false)
  const [fontsReadyTick, setFontsReadyTick] = useState(0)
  const [stingerTestKey, setStingerTestKey] = useState(0)
  const [isDraggingHud, setIsDraggingHud] = useState(false)

  const pageScopeRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const jsonInputRef = useRef<HTMLInputElement | null>(null)
  const configRef = useRef(config)
  configRef.current = config

  const seqRef = useRef<number>(1)
  const updatedAtRef = useRef<number>(0)
  const bcRef = useRef<BroadcastChannel | null>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const peerConnsRef = useRef<Set<any>>(new Set())
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabaseChannelRef = useRef<any>(null)

  const postingRef = useRef(false)
  const queuedApiStateRef = useRef<PublicBroadcastConfig | null>(null)

  const dragOriginRef = useRef<{
    clientX: number
    clientY: number
    startOffsetX: number
    startOffsetY: number
  } | null>(null)

  const { assets, assetVersion } = usePublicAssetBundle(config)

  // Subtle single-pass SANS Design GSAP entrance per AGENT.md 11.5
  useGSAP(
    () => {
      if (
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return
      }
      gsap.from('.studio-hero-reveal', {
        y: 18,
        opacity: 0,
        duration: 0.45,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'all',
      })
    },
    { scope: pageScopeRef }
  )

  useEffect(() => {
    setRoomInput(cleanRoom)
  }, [cleanRoom])

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg)
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev))
    }, 2800)
  }, [])

  const markCopied = useCallback(
    (key: string, label: string) => {
      setCopiedKey(key)
      showToast(label)
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev))
      }, 1800)
    },
    [showToast]
  )

  const flushApiQueue = useCallback(async () => {
    if (postingRef.current) return
    postingRef.current = true
    try {
      while (queuedApiStateRef.current) {
        const snap = queuedApiStateRef.current
        queuedApiStateRef.current = null
        try {
          const res = await fetch(`/api/esport-broadcast/${cleanRoom}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ client: 'desktop-host', state: snap }),
          })
          if (res.ok) {
            const data = await res.json()
            setRemoteConnected(Boolean(data.remoteConnected))
            setObsConnected(Boolean(data.obsConnected))
          }
        } catch {
          // ignore transient offline
        }
      }
    } finally {
      postingRef.current = false
    }
  }, [cleanRoom])

  const pushStateOut = useCallback(
    (nextState: PublicBroadcastConfig) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(nextState))
      } catch {
        // ignore quota errors
      }
      try {
        bcRef.current?.postMessage({ type: 'state', state: nextState })
      } catch {
        // ignore
      }
      for (const conn of peerConnsRef.current) {
        if (conn && conn.open) {
          try {
            conn.send({ type: 'state', state: nextState })
          } catch {
            // ignore
          }
        }
      }
      if (supabaseChannelRef.current) {
        try {
          supabaseChannelRef.current.send({
            type: 'broadcast',
            event: 'state',
            payload: { state: nextState },
          })
        } catch {
          // ignore
        }
      }
      queuedApiStateRef.current = nextState
      void flushApiQueue()
    },
    [storageKey, flushApiQueue]
  )

  const commitConfig = useCallback(
    (updater: (prev: PublicBroadcastConfig) => PublicBroadcastConfig) => {
      const computed = updater(configRef.current)
      const synced =
        computed.activeBracketKey && computed.mode !== 'bracket'
          ? {
              ...computed,
              bracketMatchesSnapshot: syncCurrentMatchToBracketSnapshot(computed),
            }
          : computed
      const nextSeq = Math.max(seqRef.current + 1, (synced.seq ?? 0) + 1)
      const nextTs = Date.now()
      seqRef.current = nextSeq
      updatedAtRef.current = nextTs

      const next: PublicBroadcastConfig = {
        ...synced,
        seq: nextSeq,
        updatedAt: nextTs,
      }
      setConfig(next)
      pushStateOut(next)
    },
    [pushStateOut]
  )

  const applyIncomingRemoteState = useCallback(
    (raw: Partial<PublicBroadcastConfig> | null) => {
      if (!raw) return
      const incoming = sanitizePublicConfig(raw)
      const incSeq = incoming.seq ?? 0
      const incTs = incoming.updatedAt ?? 0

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
      setConfig(incoming)
      try {
        localStorage.setItem(storageKey, JSON.stringify(incoming))
      } catch {
        // ignore
      }
      try {
        bcRef.current?.postMessage({ type: 'state', state: incoming })
      } catch {
        // ignore
      }
    },
    [storageKey]
  )

  useEffect(() => {
    let initial = DEFAULT_PUBLIC_BROADCAST_CONFIG
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        initial = sanitizePublicConfig(JSON.parse(saved))
      }
    } catch {
      initial = DEFAULT_PUBLIC_BROADCAST_CONFIG
    }
    seqRef.current = Math.max(1, initial.seq ?? 1)
    updatedAtRef.current = initial.updatedAt ?? Date.now()
    setConfig(initial)

    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(channelName)
      bc.onmessage = (ev) => {
        if (ev?.data?.type === 'state' && ev.data.state) {
          applyIncomingRemoteState(ev.data.state)
        }
      }
      bcRef.current = bc
      return () => {
        bc.close()
        bcRef.current = null
      }
    }
  }, [storageKey, channelName, applyIncomingRemoteState])

  useEffect(() => {
    let mounted = true
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let hostPeer: any = null

    const setupPeer = async () => {
      try {
        const { default: Peer } = await import('peerjs')
        if (!mounted) return
        hostPeer = new Peer(hostPeerId, PUBLIC_PEER_CONFIG)

        hostPeer.on('open', () => {
          if (mounted) setHostPeerReady(true)
        })

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        hostPeer.on('connection', (conn: any) => {
          peerConnsRef.current.add(conn)
          conn.on('open', () => {
            try {
              conn.send({ type: 'state', state: configRef.current })
            } catch {
              // ignore
            }
          })
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          conn.on('data', (payload: any) => {
            if (payload?.type === 'remote-hello' || payload?.type === 'obs-hello') {
              if (payload?.type === 'remote-hello') setRemoteConnected(true)
              if (payload?.type === 'obs-hello') setObsConnected(true)
              try {
                conn.send({ type: 'state', state: configRef.current })
              } catch {
                // ignore
              }
            } else if (payload?.type === 'state' && payload.state) {
              setRemoteConnected(true)
              applyIncomingRemoteState(payload.state)
              for (const c of peerConnsRef.current) {
                if (c !== conn && c.open) {
                  try {
                    c.send({ type: 'state', state: payload.state })
                  } catch {
                    // ignore
                  }
                }
              }
            }
          })
          conn.on('close', () => {
            peerConnsRef.current.delete(conn)
          })
        })

        hostPeer.on('error', () => {
          if (mounted) setHostPeerReady(false)
        })
      } catch {
        if (mounted) setHostPeerReady(false)
      }
    }

    setupPeer()
    return () => {
      mounted = false
      peerConnsRef.current.clear()
      try {
        hostPeer?.destroy()
      } catch {
        // ignore
      }
    }
  }, [hostPeerId, applyIncomingRemoteState])

  useEffect(() => {
    if (!hasValidSupabaseConfig()) return
    const supabase = createSupabaseClient()
    const channel = supabase
      .channel(`pub-broadcast-${cleanRoom}`)
      .on('broadcast', { event: 'state' }, (msg) => {
        if (msg?.payload?.state) {
          applyIncomingRemoteState(msg.payload.state)
        }
      })
      .subscribe()
    supabaseChannelRef.current = channel
    return () => {
      supabase.removeChannel(channel)
      supabaseChannelRef.current = null
    }
  }, [cleanRoom, applyIncomingRemoteState])

  useEffect(() => {
    let active = true

    const pushOrPoll = async () => {
      if (postingRef.current || queuedApiStateRef.current) return
      try {
        const res = await fetch(`/api/esport-broadcast/${cleanRoom}`, {
          cache: 'no-store',
        })
        if (res.ok && active) {
          const data = await res.json()
          setRemoteConnected(Boolean(data.remoteConnected))
          setObsConnected(Boolean(data.obsConnected))
          if (data.found && data.state) {
            applyIncomingRemoteState(data.state)
          } else {
            await fetch(`/api/esport-broadcast/${cleanRoom}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                client: 'desktop-host',
                state: configRef.current,
              }),
            })
          }
        }
      } catch {
        // ignore
      }
    }

    const sendHeartbeat = async () => {
      try {
        const res = await fetch(`/api/esport-broadcast/${cleanRoom}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'host-heartbeat' }),
        })
        if (res.ok && active) {
          const data = await res.json()
          setRemoteConnected(Boolean(data.remoteConnected))
          setObsConnected(Boolean(data.obsConnected))
        }
      } catch {
        // ignore
      }
    }

    pushOrPoll()
    const pInt = window.setInterval(pushOrPoll, 1800)
    const hbInt = window.setInterval(sendHeartbeat, 5000)

    return () => {
      active = false
      window.clearInterval(pInt)
      window.clearInterval(hbInt)
    }
  }, [cleanRoom, applyIncomingRemoteState])

  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts) return
    document.fonts.ready.then(() => {
      setFontsReadyTick((n) => n + 1)
    })
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let disposed = false

    const renderLoop = () => {
      if (disposed) return
      const aspect = config.aspectRatio || '16:9'
      const logicalW = aspect === '9:16' ? 1080 : 1920
      const logicalH = aspect === '9:16' ? 1920 : 1080

      if (canvas.width !== logicalW || canvas.height !== logicalH) {
        canvas.width = logicalW
        canvas.height = logicalH
      }

      const animating = renderPublicBroadcastCanvas(ctx, config, assets, {
        forExport: false,
        showSimBg,
        scaleFactor: 1,
      })

      if (animating) {
        rafId = requestAnimationFrame(renderLoop)
      }
    }

    renderLoop()
    return () => {
      disposed = true
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [config, assets, assetVersion, showSimBg, fontsReadyTick])

  const flowStages = useMemo(() => getPublicBroadcastFlow(config), [config])
  const currentStageKey = useMemo(() => getCurrentStageKey(config), [config])
  const currentStageIdx = flowStages.findIndex((s) => s.key === currentStageKey)
  const prevStage = currentStageIdx > 0 ? flowStages[currentStageIdx - 1] : null
  const nextStage =
    currentStageIdx >= 0 && currentStageIdx < flowStages.length - 1
      ? flowStages[currentStageIdx + 1]
      : null

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return
      e.preventDefault()
      if (nextStage) {
        commitConfig((p) => applyStageKeyToPublicConfig(p, nextStage.key))
        showToast(`Lanjut ke: ${nextStage.label}`)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [nextStage, commitConfig, showToast])

  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : ''
  const obsUrl = `${originUrl}/tools/esport-broadcast/live/${cleanRoom}`
  const remoteUrl = `${originUrl}/tools/esport-broadcast/remote/${cleanRoom}`

  useEffect(() => {
    if (!qrOpen || !remoteUrl) return
    QRCode.toDataURL(remoteUrl, {
      width: 280,
      margin: 2,
      color: { dark: '#111111', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''))
  }, [qrOpen, remoteUrl])

  const handleExportPng = useCallback(
    (scale: 1 | 2) => {
      const aspect = config.aspectRatio || '16:9'
      const logicalW = aspect === '9:16' ? 1080 : 1920
      const logicalH = aspect === '9:16' ? 1920 : 1080
      const offscreen = document.createElement('canvas')
      offscreen.width = logicalW * scale
      offscreen.height = logicalH * scale
      const ctx = offscreen.getContext('2d')
      if (!ctx) return

      renderPublicBroadcastCanvas(ctx, config, assets, {
        forExport: true,
        showSimBg: false,
        scaleFactor: scale,
      })

      offscreen.toBlob((blob) => {
        if (!blob) return
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${(config.eventBadgeText || 'broadcast').toLowerCase()}_${config.mode}_${scale === 2 ? '4K' : 'HD'}.png`
        a.click()
        URL.revokeObjectURL(url)
        showToast(`PNG ${scale === 2 ? '4K' : '1080p'} berhasil diunduh!`)
      }, 'image/png')
    },
    [config, assets, showToast]
  )

  const handleCopyCanvasClipboard = useCallback(() => {
    const aspect = config.aspectRatio || '16:9'
    const offscreen = document.createElement('canvas')
    offscreen.width = aspect === '9:16' ? 1080 : 1920
    offscreen.height = aspect === '9:16' ? 1920 : 1080
    const ctx = offscreen.getContext('2d')
    if (!ctx) return

    renderPublicBroadcastCanvas(ctx, config, assets, {
      forExport: true,
      showSimBg: false,
      scaleFactor: 1,
    })

    offscreen.toBlob(async (blob) => {
      if (!blob) return
      try {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob }),
        ])
        showToast('Gambar PNG disalin ke clipboard!')
      } catch {
        showToast('Browser tidak mengizinkan copy clipboard gambar.')
      }
    }, 'image/png')
  }, [config, assets, showToast])

  const handleExportJson = useCallback(() => {
    const jsonStr = JSON.stringify(config, null, 2)
    const blob = new Blob([jsonStr], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `broadcast_template_${(config.eventBadgeText || 'custom').toLowerCase()}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast('Template JSON (Event + Tim + Logo) diunduh!')
  }, [config, showToast])

  const handleImportJson = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (!file) return
      try {
        const text = await file.text()
        const parsed = JSON.parse(text)
        commitConfig(() => sanitizePublicConfig(parsed))
        showToast('Template JSON berhasil dimuat ke studio!')
      } catch {
        showToast('File JSON tidak valid.')
      } finally {
        e.target.value = ''
      }
    },
    [commitConfig, showToast]
  )

  const handleUploadImage = useCallback(
    async (
      file: File | undefined,
      maxDim: number,
      onDone: (dataUrl: string) => void
    ) => {
      if (!file) return
      try {
        const dataUrl = await resizeImageFileToDataUrl(file, maxDim)
        onDone(dataUrl)
        showToast('Logo berhasil diunggah & disinkronkan!')
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal memuat gambar.')
      }
    },
    [showToast]
  )

  const isDraggablePesHud =
    config.mode === 'scoreboard' &&
    config.aspectRatio === '16:9' &&
    isFootballPreset(config)

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggablePesHud) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragOriginRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startOffsetX: config.pesHudOffsetX ?? 0,
      startOffsetY: config.pesHudOffsetY ?? 0,
    }
    setIsDraggingHud(true)
  }

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragOriginRef.current || !canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const scaleX = 1920 / rect.width
    const scaleY = 1080 / rect.height
    const dx = Math.round((e.clientX - dragOriginRef.current.clientX) * scaleX)
    const dy = Math.round((e.clientY - dragOriginRef.current.clientY) * scaleY)

    commitConfig((p) => ({
      ...p,
      pesHudOffsetX: dragOriginRef.current!.startOffsetX + dx,
      pesHudOffsetY: dragOriginRef.current!.startOffsetY + dy,
    }))
  }

  const handleCanvasPointerUp = () => {
    dragOriginRef.current = null
    setIsDraggingHud(false)
  }

  const theme = getPublicTheme(config.themeId, config.customThemeHex)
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

  const bracketList = useMemo(
    () =>
      propagatePublicBracketSnapshots(
        config.bracketMatchesSnapshot,
        config.teams
      ),
    [config.bracketMatchesSnapshot, config.teams]
  )
  const pesLayoutPreview = useMemo(
    () => resolvePublicPesScoreboardLayout(config),
    [config]
  )

  const handleAddTeam = () => {
    if (config.teams.length >= 16) {
      showToast('Maksimal 16 tim di studio ini.')
      return
    }
    const idx = config.teams.length + 1
    const palette = [
      '#E11D48',
      '#2563EB',
      '#059669',
      '#D97706',
      '#7C3AED',
      '#0284C7',
      '#DB2777',
      '#0D9488',
    ]
    const newTeam: PublicTeam = {
      id: `team_${Date.now().toString(36)}`,
      name: `TIM BARU ${idx}`,
      shortName: `TM${idx}`,
      fullName: `Kontingen Tim ${idx}`,
      color: palette[idx % palette.length],
      logoUrl: '',
    }
    commitConfig((p) =>
      syncRosterEditsToSnapshots(p, [...p.teams, newTeam])
    )
    showToast(`${newTeam.name} ditambahkan ke daftar tim!`)
  }

  const handleUpdateTeam = (teamId: string, patch: Partial<PublicTeam>) => {
    commitConfig((p) => {
      const updated = p.teams.map((tm) =>
        tm.id === teamId ? { ...tm, ...patch } : tm
      )
      return syncRosterEditsToSnapshots(p, updated)
    })
  }

  const handleRemoveTeam = (teamId: string) => {
    if (config.teams.length <= 2) {
      showToast('Minimal harus ada 2 tim bertanding.')
      return
    }
    commitConfig((p) =>
      syncRosterEditsToSnapshots(
        p,
        p.teams.filter((tm) => tm.id !== teamId)
      )
    )
  }

  return (
    <div
      ref={pageScopeRef}
      className="min-h-screen flex flex-col bg-[#120CD6] text-white font-sans overflow-x-hidden"
    >
      {/* Official SANS Design Top Navbar */}
      <Navbar variant="blue" />

      {/* Hero Strip + Flat Control Toolbar (100% Solid SANS Colors, Zero Gradient/Blur) */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-24 sm:pt-28 pb-5 space-y-4">
        <div className="studio-hero-reveal flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-[#E5FD5F] text-[#111111] font-semibold text-xs uppercase tracking-wide border-2 border-[#111111]">
              <span>✳</span>
              <span>Public Broadcast &amp; OBS Studio · Room {cleanRoom}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight text-white">
              Siaran Turnamen Sendiri,{' '}
              <span className="font-caveat bg-[#E5FD5F] text-[#120CD6] px-3 py-0.5 font-bold inline-block">
                Dibikin SANS Aja!
              </span>
            </h1>
            <p className="text-sm text-white/90 max-w-2xl">
              Bebas kustom logo acara, warna tema, daftar tim, overlay transparan OBS, stinger transisi otomatis, hingga kontrol langsung lewat remote HP.
            </p>
          </div>
        </div>

        {/* Clean White Solid Utility Strip */}
        <div className="studio-hero-reveal bg-white text-[#111111] rounded-2xl border-2 border-[#111111] p-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/tools"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F5F5F5] hover:bg-[#E5FD5F] border border-[#111111] text-xs font-semibold text-[#111111] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Semua Tools</span>
            </Link>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                const target = sanitizeRoomId(roomInput)
                router.push(`/tools/esport-broadcast?room=${target}`)
              }}
              className="inline-flex items-center rounded-xl border border-[#111111] bg-[#F5F5F5] overflow-hidden"
            >
              <span className="px-2.5 text-xs font-semibold text-[#111111]">
                Room
              </span>
              <input
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                className="w-20 bg-white px-2 py-1.5 text-xs font-bold text-[#120CD6] border-l border-r border-[#111111] focus:outline-none uppercase"
                placeholder="LIVE1"
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-[#120CD6] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                Pindah
              </button>
            </form>

            {/* Flat Presence Status Indicators */}
            <div className="hidden lg:flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border border-[#111111] ${
                  hostPeerReady
                    ? 'bg-[#E5FD5F] text-[#111111]'
                    : 'bg-[#F5F5F5] text-[#111111]'
                }`}
              >
                <Wifi className="w-3.5 h-3.5" />
                {hostPeerReady ? 'P2P Siap' : 'API Sync'}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border border-[#111111] ${
                  remoteConnected
                    ? 'bg-[#F908E0] text-white'
                    : 'bg-[#F5F5F5] text-[#111111]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                {remoteConnected ? 'HP Aktif' : 'HP Menunggu'}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border border-[#111111] ${
                  obsConnected
                    ? 'bg-[#120CD6] text-white'
                    : 'bg-[#F5F5F5] text-[#111111]'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                {obsConnected ? 'OBS Aktif' : 'OBS Offline'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E5FD5F] hover:opacity-90 active:scale-95 border-2 border-[#111111] text-[#111111] text-xs font-bold transition-all"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>QR Remote HP</span>
            </button>

            <button
              onClick={() => {
                navigator.clipboard.writeText(obsUrl)
                markCopied('obs', 'URL OBS Live disalin ke clipboard!')
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#120CD6] hover:opacity-90 active:scale-95 border-2 border-[#111111] text-white text-xs font-semibold transition-all"
            >
              {copiedKey === 'obs' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>Salin URL OBS</span>
            </button>

            <a
              href={obsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center p-2 rounded-xl bg-[#F5F5F5] hover:bg-[#E5FD5F] border border-[#111111] text-[#111111] transition-colors"
              title="Buka tab pratinjau OBS"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              onClick={() => {
                pushStateOut(configRef.current)
                showToast('Data & logo disinkronkan ulang ke OBS & HP!')
              }}
              className="inline-flex items-center justify-center p-2 rounded-xl bg-[#F5F5F5] hover:bg-[#E5FD5F] border border-[#111111] text-[#120CD6] transition-colors"
              title="Kirim ulang sinkronisasi ke OBS dan HP"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => setObsGuideOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F908E0] hover:opacity-90 active:scale-95 border-2 border-[#111111] text-white text-xs font-semibold transition-all"
              title="Panduan Pasang di OBS Studio"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Panduan OBS</span>
            </button>

            <button
              onClick={handleExportJson}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#F5F5F5] border border-[#111111] text-xs font-semibold text-[#111111]"
              title="Simpan Template JSON (Event + Tim + Logo)"
            >
              <FileJson className="w-3.5 h-3.5 text-[#120CD6]" />
              <span>Save</span>
            </button>

            <button
              onClick={() => jsonInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#F5F5F5] border border-[#111111] text-xs font-semibold text-[#111111]"
              title="Muat Template JSON"
            >
              <Upload className="w-3.5 h-3.5 text-[#F908E0]" />
              <span>Load</span>
            </button>
            <input
              ref={jsonInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>
        </div>
      </section>

      {/* Main 2-Column SANS Workspace Cockpit */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 pb-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Stage Preview + Flow Stepper (7 cols) */}
        <div className="lg:col-span-7 space-y-4 min-w-0">
          {/* 1. Flow Stepper Card */}
          <div className="bg-white text-[#111111] rounded-2xl border-2 border-[#111111] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-[#120CD6]">
                  ✳ Alur Siaran ({config.sportLabel})
                </span>
                <span className="font-caveat text-base font-bold text-[#F908E0] hidden sm:inline">
                  tekan Spasi untuk lanjut!
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  disabled={!prevStage}
                  onClick={() =>
                    prevStage &&
                    commitConfig((p) => applyStageKeyToPublicConfig(p, prevStage.key))
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F5F5F5] hover:bg-slate-200 disabled:opacity-40 border border-[#111111] text-xs font-semibold text-[#111111]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Mundur
                </button>
                <button
                  disabled={!nextStage}
                  onClick={() =>
                    nextStage &&
                    commitConfig((p) => applyStageKeyToPublicConfig(p, nextStage.key))
                  }
                  className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-[#F908E0] hover:opacity-90 active:scale-95 disabled:opacity-40 border-2 border-[#111111] text-white text-xs font-bold transition-all"
                >
                  {nextStage ? `Lanjut: ${nextStage.shortLabel}` : 'Akhir Alur'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {flowStages.map((stage) => {
                const active = stage.key === currentStageKey
                return (
                  <button
                    key={stage.key}
                    onClick={() =>
                      commitConfig((p) => applyStageKeyToPublicConfig(p, stage.key))
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                      active
                        ? 'bg-[#120CD6] text-white border-[#111111]'
                        : 'bg-[#F5F5F5] text-[#111111] border-slate-300 hover:border-[#111111]'
                    }`}
                  >
                    {stage.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 2. Mode Tabs & Aspect Ratio Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {MODE_META.map((m) => (
                <button
                  key={m.id}
                  onClick={() => commitConfig((p) => ({ ...p, mode: m.id }))}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border-2 transition-all ${
                    config.mode === m.id
                      ? 'bg-[#E5FD5F] text-[#111111] border-[#111111]'
                      : 'bg-white text-[#111111] border-[#111111]/40 hover:border-[#111111]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() =>
                  commitConfig((p) => ({
                    ...p,
                    aspectRatio: p.aspectRatio === '9:16' ? '16:9' : '9:16',
                  }))
                }
                className="px-3 py-1.5 rounded-xl bg-white border-2 border-[#111111] text-xs font-bold text-[#120CD6]"
              >
                {config.aspectRatio === '16:9' ? '16:9 Landscape' : '9:16 Portrait'}
              </button>
              <button
                onClick={() => setShowSimBg((s) => !s)}
                className={`px-3 py-1.5 rounded-xl border-2 border-[#111111] text-xs font-semibold ${
                  showSimBg
                    ? 'bg-[#E5FD5F] text-[#111111]'
                    : 'bg-white text-[#111111]'
                }`}
              >
                {showSimBg ? 'Simulasi BG: Aktif' : 'Transparan PNG'}
              </button>
            </div>
          </div>

          {/* 3. Live Canvas Stage Container */}
          <div className="bg-white rounded-3xl border-2 border-[#111111] p-3">
            <div
              className="relative w-full mx-auto overflow-hidden rounded-2xl border-2 border-[#111111] bg-[#F5F5F5]"
              style={{
                maxWidth: config.aspectRatio === '9:16' ? '340px' : '100%',
                aspectRatio: config.aspectRatio === '9:16' ? '9 / 16' : '16 / 9',
                backgroundImage:
                  'linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)',
                backgroundSize: '24px 24px',
                backgroundPosition: '0 0, 0 12px, 12px -12px, -12px 0px',
              }}
            >
              <canvas
                ref={canvasRef}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                className={`w-full h-full block ${
                  isDraggablePesHud
                    ? isDraggingHud
                      ? 'cursor-grabbing'
                      : 'cursor-grab'
                    : 'cursor-default'
                }`}
              />

              {config.overlayVisible === false && (
                <div className="absolute inset-0 bg-[#120CD6]/85 flex items-center justify-center pointer-events-none">
                  <span className="px-4 py-2 rounded-full bg-[#F908E0] border-2 border-[#111111] text-white text-xs font-bold uppercase">
                    Overlay OBS Sedang Disembunyikan
                  </span>
                </div>
              )}

              <DynamicStingerOverlay
                activeKey={stingerTestKey}
                config={config}
                aspectRatio={config.aspectRatio}
              />
            </div>

            {isDraggablePesHud && (
              <p className="text-xs text-[#120CD6] text-center mt-2.5 font-semibold">
                ✳ Tips: Seret Scoreboard HUD langsung di atas kanvas ({pesLayoutPreview.x}px, {pesLayoutPreview.y}px)
              </p>
            )}
          </div>

          {/* 4. Action Strip (Stinger, Overlay Toggle, Exports) */}
          <div className="bg-white text-[#111111] rounded-2xl border-2 border-[#111111] p-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setStingerTestKey((k) => k + 1)
                  commitConfig((p) => ({
                    ...p,
                    stingerNonce: (p.stingerNonce || 0) + 1,
                  }))
                  showToast('Stinger transisi dipicu ke Preview & OBS!')
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F908E0] hover:opacity-90 active:scale-95 border-2 border-[#111111] text-white text-xs font-bold transition-all"
              >
                <Sparkles className="w-4 h-4" /> Trigger Stinger Wipe
              </button>

              <button
                onClick={() =>
                  commitConfig((p) => ({
                    ...p,
                    overlayVisible: p.overlayVisible === false ? true : false,
                  }))
                }
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border-2 border-[#111111] transition-all ${
                  config.overlayVisible !== false
                    ? 'bg-[#E5FD5F] text-[#111111]'
                    : 'bg-[#111111] text-white'
                }`}
              >
                {config.overlayVisible !== false ? (
                  <>
                    <Eye className="w-4 h-4" /> Overlay Aktif
                  </>
                ) : (
                  <>
                    <EyeOff className="w-4 h-4" /> Overlay Tersembunyi
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleCopyCanvasClipboard}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F5F5F5] hover:bg-slate-200 border border-[#111111] text-xs font-semibold text-[#111111]"
              >
                <Copy className="w-3.5 h-3.5" /> Salin Gambar
              </button>
              <button
                onClick={() => handleExportPng(1)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F5F5F5] hover:bg-slate-200 border border-[#111111] text-xs font-semibold text-[#111111]"
              >
                <Download className="w-3.5 h-3.5" /> PNG 1080p
              </button>
              <button
                onClick={() => handleExportPng(2)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#120CD6] hover:opacity-90 active:scale-95 border-2 border-[#111111] text-white text-xs font-bold transition-all"
              >
                <Download className="w-3.5 h-3.5" /> Unduh PNG 4K
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: 4-Tab Customizer Cockpit (5 cols) */}
        <aside className="lg:col-span-5 space-y-4 min-w-0">
          {/* Panel Tab Switcher */}
          <div className="grid grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-white border-2 border-[#111111]">
            {(
              [
                { id: 'match', label: 'Match', icon: Monitor },
                { id: 'brand', label: 'Brand', icon: Palette },
                { id: 'teams', label: `Tim (${config.teams.length})`, icon: Users },
                { id: 'bracket', label: 'Skema', icon: Trophy },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon
              const act = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 px-1.5 rounded-xl flex items-center justify-center gap-1 text-[11px] font-bold transition-all ${
                    act
                      ? 'bg-[#120CD6] text-white'
                      : 'text-[#111111] hover:bg-[#F5F5F5]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="whitespace-nowrap">{tab.label}</span>
                </button>
              )
            })}
          </div>

          {/* TAB 1: MATCH & HUD CONTROLS */}
          {activeTab === 'match' && (
            <div className="rounded-2xl bg-white text-[#111111] border-2 border-[#111111] p-4 space-y-4">
              {/* Sport Preset Switcher */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[#120CD6] uppercase tracking-wide">
                    ✳ Cabang Game / Format
                  </label>
                  <input
                    value={config.sportLabel}
                    onChange={(e) =>
                      commitConfig((p) => ({ ...p, sportLabel: e.target.value }))
                    }
                    className="w-40 bg-[#F5F5F5] border border-slate-300 focus:border-[#120CD6] rounded-lg px-2.5 py-1 text-xs font-semibold text-[#111111]"
                    placeholder="Label Cabang"
                  />
                </div>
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
                        commitConfig((p) =>
                          buildPublicSportPresetConfig(p, sp.id, false)
                        )
                      }
                      className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                        config.sportPreset === sp.id
                          ? 'bg-[#120CD6] text-white border-[#111111]'
                          : 'bg-[#F5F5F5] text-[#111111] border-slate-300 hover:border-[#111111]'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Teams & Scoreboard Steppers */}
              <div className="rounded-xl bg-[#F5F5F5] border border-slate-200 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#111111]">
                    ✳ Tim Bertanding &amp; Skor
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() =>
                        commitConfig((p) => ({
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
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#111111] text-[11px] font-semibold text-[#111111]"
                    >
                      <ArrowLeftRight className="w-3 h-3" /> Tukar Sisi
                    </button>
                    <button
                      onClick={() =>
                        commitConfig((p) => ({
                          ...p,
                          score1: 0,
                          score2: 0,
                          penScore1: 0,
                          penScore2: 0,
                          penaltyEnabled: false,
                        }))
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-semibold text-[#111111]"
                    >
                      <RefreshCw className="w-3 h-3" /> 0-0
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* Team 1 */}
                  <div className="space-y-2 bg-white border border-slate-300 rounded-xl p-2.5">
                    <select
                      value={team1.id}
                      onChange={(e) =>
                        commitConfig((p) => ({ ...p, team1Id: e.target.value }))
                      }
                      className="w-full bg-[#F5F5F5] border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-bold text-[#111111]"
                    >
                      {config.teams.map((tm) => (
                        <option key={tm.id} value={tm.id}>
                          {tm.name} ({tm.shortName})
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        onClick={() =>
                          commitConfig((p) => ({
                            ...p,
                            score1: Math.max(0, p.score1 - 1),
                          }))
                        }
                        className="w-10 h-10 rounded-lg bg-[#F5F5F5] hover:bg-slate-200 border border-[#111111] flex items-center justify-center text-[#111111]"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="text-3xl font-bold text-[#111111]">
                        {config.score1}
                      </span>
                      <button
                        onClick={() =>
                          commitConfig((p) => ({ ...p, score1: p.score1 + 1 }))
                        }
                        className="w-10 h-10 rounded-lg bg-[#E5FD5F] hover:opacity-90 border-2 border-[#111111] text-[#111111] flex items-center justify-center font-bold"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Team 2 */}
                  <div className="space-y-2 bg-white border border-slate-300 rounded-xl p-2.5">
                    <select
                      value={team2.id}
                      onChange={(e) =>
                        commitConfig((p) => ({ ...p, team2Id: e.target.value }))
                      }
                      className="w-full bg-[#F5F5F5] border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-bold text-[#111111]"
                    >
                      {config.teams.map((tm) => (
                        <option key={tm.id} value={tm.id}>
                          {tm.name} ({tm.shortName})
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        onClick={() =>
                          commitConfig((p) => ({
                            ...p,
                            score2: Math.max(0, p.score2 - 1),
                          }))
                        }
                        className="w-10 h-10 rounded-lg bg-[#F5F5F5] hover:bg-slate-200 border border-[#111111] flex items-center justify-center text-[#111111]"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="text-3xl font-bold text-[#111111]">
                        {config.score2}
                      </span>
                      <button
                        onClick={() =>
                          commitConfig((p) => ({ ...p, score2: p.score2 + 1 }))
                        }
                        className="w-10 h-10 rounded-lg bg-[#E5FD5F] hover:opacity-90 border-2 border-[#111111] text-[#111111] flex items-center justify-center font-bold"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Football Penalty Section */}
                {isFootballPreset(config) && (
                  <div className="rounded-xl bg-white border-2 border-[#111111] p-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#120CD6]">
                        Skor Adu Penalti (Opsional)
                      </span>
                      <button
                        onClick={() =>
                          commitConfig((p) => ({
                            ...p,
                            penaltyEnabled: !p.penaltyEnabled,
                          }))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border border-[#111111] ${
                          config.penaltyEnabled
                            ? 'bg-[#E5FD5F] text-[#111111]'
                            : 'bg-[#F5F5F5] text-[#111111]'
                        }`}
                      >
                        {config.penaltyEnabled ? 'Bar Aktif' : 'Aktifkan Bar'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="flex items-center justify-between bg-[#F5F5F5] rounded-lg p-1.5 border border-slate-200">
                        <button
                          onClick={() =>
                            commitConfig((p) => ({
                              ...p,
                              penScore1: Math.max(0, (p.penScore1 || 0) - 1),
                            }))
                          }
                          className="px-2 py-1 bg-white border border-slate-300 rounded font-bold"
                        >
                          -
                        </button>
                        <span className="font-bold text-[#111111]">
                          {team1.shortName}: {config.penScore1 ?? 0}
                        </span>
                        <button
                          onClick={() =>
                            commitConfig((p) => ({
                              ...p,
                              penaltyEnabled: true,
                              penScore1: (p.penScore1 || 0) + 1,
                            }))
                          }
                          className="px-2 py-1 bg-[#E5FD5F] border border-[#111111] text-[#111111] rounded font-bold"
                        >
                          +
                        </button>
                      </div>
                      <div className="flex items-center justify-between bg-[#F5F5F5] rounded-lg p-1.5 border border-slate-200">
                        <button
                          onClick={() =>
                            commitConfig((p) => ({
                              ...p,
                              penScore2: Math.max(0, (p.penScore2 || 0) - 1),
                            }))
                          }
                          className="px-2 py-1 bg-white border border-slate-300 rounded font-bold"
                        >
                          -
                        </button>
                        <span className="font-bold text-[#111111]">
                          {team2.shortName}: {config.penScore2 ?? 0}
                        </span>
                        <button
                          onClick={() =>
                            commitConfig((p) => ({
                              ...p,
                              penaltyEnabled: true,
                              penScore2: (p.penScore2 || 0) + 1,
                            }))
                          }
                          className="px-2 py-1 bg-[#E5FD5F] border border-[#111111] text-[#111111] rounded font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Round, Game & BO Format */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Label Babak / Stage
                    </label>
                    <input
                      value={config.roundLabel}
                      onChange={(e) =>
                        commitConfig((p) => ({ ...p, roundLabel: e.target.value }))
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Label Game / Babak
                    </label>
                    <input
                      value={config.gameLabel}
                      onChange={(e) =>
                        commitConfig((p) => ({ ...p, gameLabel: e.target.value }))
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#111111]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Format Pertandingan
                  </span>
                  <div className="flex gap-1.5">
                    {([1, 3, 5] as const).map((bo) => (
                      <button
                        key={bo}
                        onClick={() =>
                          commitConfig((p) => ({ ...p, boFormat: bo }))
                        }
                        className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                          config.boFormat === bo
                            ? 'bg-[#120CD6] text-white border-[#111111]'
                            : 'bg-white text-[#111111] border-slate-300'
                        }`}
                      >
                        BO{bo}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* CONTEXTUAL PANEL PER ACTIVE MODE */}
              {config.mode === 'scoreboard' && (
                <div className="rounded-xl bg-[#F5F5F5] border border-slate-200 p-3 space-y-3">
                  <div className="text-xs font-bold text-[#120CD6]">
                    ✳ Kalibrasi Scoreboard HUD Live
                  </div>

                  {isFootballPreset(config) && (
                    <>
                      <div>
                        <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                          Gaya Scoreboard Bola / PES
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {PES_HUD_STYLE_OPTIONS.map((st) => (
                            <button
                              key={st.id}
                              onClick={() =>
                                commitConfig((p) => ({ ...p, pesHudStyle: st.id }))
                              }
                              className={`p-2 rounded-xl text-left border ${
                                (config.pesHudStyle || 'broadcast_wide') === st.id
                                  ? 'bg-[#E5FD5F] text-[#111111] border-[#111111]'
                                  : 'bg-white text-[#111111] border-slate-300'
                              }`}
                            >
                              <div className="text-[11px] font-bold">{st.label}</div>
                              <div className="text-[9px] text-slate-600">{st.desc}</div>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-semibold text-slate-600">
                            Posisi Anchor (atau seret di kanvas)
                          </label>
                          <button
                            onClick={() =>
                              commitConfig((p) => ({
                                ...p,
                                pesHudOffsetX: 0,
                                pesHudOffsetY: 0,
                              }))
                            }
                            className="text-[11px] font-bold text-[#F908E0] underline"
                          >
                            Reset Geser
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {PES_HUD_ANCHOR_OPTIONS.map((anc) => (
                            <button
                              key={anc.id}
                              onClick={() =>
                                commitConfig((p) => ({
                                  ...p,
                                  pesHudAnchor: anc.id,
                                  pesHudOffsetX: 0,
                                  pesHudOffsetY: 0,
                                }))
                              }
                              className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border ${
                                (config.pesHudAnchor || 'top_center') === anc.id
                                  ? 'bg-[#120CD6] text-white border-[#111111]'
                                  : 'bg-white text-[#111111] border-slate-300'
                              }`}
                            >
                              {anc.shortLabel}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex items-center gap-2 text-xs font-semibold text-[#111111] bg-white border border-slate-300 p-2 rounded-lg">
                          <input
                            type="checkbox"
                            checked={config.pesHudShowStageBadge !== false}
                            onChange={(e) =>
                              commitConfig((p) => ({
                                ...p,
                                pesHudShowStageBadge: e.target.checked,
                              }))
                            }
                          />
                          Tampilkan Strip Babak
                        </label>
                        <div>
                          <select
                            value={config.pesHudCornerPos || 'auto'}
                            onChange={(e) =>
                              commitConfig((p) => ({
                                ...p,
                                pesHudCornerPos: e.target.value as PublicBroadcastConfig['pesHudCornerPos'],
                              }))
                            }
                            className="w-full bg-white border border-slate-300 rounded-lg px-2 py-2 text-xs font-semibold text-[#111111]"
                          >
                            {PES_CORNER_POS_OPTIONS.map((cp) => (
                              <option key={cp.id} value={cp.id}>
                                Badge Pojok: {cp.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">
                        Skala HUD ({config.hudScale}%)
                      </label>
                      <input
                        type="range"
                        min={70}
                        max={135}
                        value={config.hudScale}
                        onChange={(e) =>
                          commitConfig((p) => ({
                            ...p,
                            hudScale: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#120CD6]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">
                        Jarak Atas ({config.hudTopOffset}px)
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={120}
                        value={config.hudTopOffset}
                        onChange={(e) =>
                          commitConfig((p) => ({
                            ...p,
                            hudTopOffset: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#120CD6]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={config.hudSideColorMode}
                      onChange={(e) =>
                        commitConfig((p) => ({
                          ...p,
                          hudSideColorMode: e.target.value as PublicBroadcastConfig['hudSideColorMode'],
                        }))
                      }
                      className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-semibold text-[#111111]"
                    >
                      <option value="faculty">Warna HUD: Warna Tim</option>
                      <option value="esport">Warna HUD: Biru vs Merah</option>
                      <option value="theme">Warna HUD: Ikut Tema</option>
                    </select>

                    <label className="flex items-center gap-2 text-xs font-semibold text-[#111111] bg-white border border-slate-300 p-2 rounded-lg">
                      <input
                        type="checkbox"
                        checked={config.scoreboardFramed}
                        onChange={(e) =>
                          commitConfig((p) => ({
                            ...p,
                            scoreboardFramed: e.target.checked,
                          }))
                        }
                      />
                      Bingkai Pinggir OBS
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#111111]">
                      <input
                        type="checkbox"
                        checked={config.showTicker}
                        onChange={(e) =>
                          commitConfig((p) => ({
                            ...p,
                            showTicker: e.target.checked,
                          }))
                        }
                      />
                      Running Text Ticker Bawah
                    </label>
                    {config.showTicker && (
                      <input
                        value={config.tickerText}
                        onChange={(e) =>
                          commitConfig((p) => ({ ...p, tickerText: e.target.value }))
                        }
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-[#111111]"
                      />
                    )}
                  </div>
                </div>
              )}

              {config.mode === 'matchup' && (
                <div className="rounded-xl bg-[#F5F5F5] border border-slate-200 p-3 space-y-2">
                  <label className="text-xs font-bold text-[#120CD6] block">
                    ✳ Catatan Matchup (Tampil di Strip Bawah)
                  </label>
                  <input
                    value={config.matchNote}
                    onChange={(e) =>
                      commitConfig((p) => ({ ...p, matchNote: e.target.value }))
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-[#111111]"
                  />
                </div>
              )}

              {config.mode === 'break' && (
                <div className="rounded-xl bg-[#F5F5F5] border border-slate-200 p-3 space-y-2.5">
                  <label className="text-xs font-bold text-[#120CD6] block">
                    ✳ Pengaturan Half Time / Jeda
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BREAK_PRESETS.map((bp) => (
                      <button
                        key={bp}
                        onClick={() =>
                          commitConfig((p) => ({ ...p, breakTitle: bp }))
                        }
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border leading-tight text-center ${
                          config.breakTitle === bp
                            ? 'bg-[#E5FD5F] text-[#111111] border-[#111111]'
                            : 'bg-white text-[#111111] border-slate-300'
                        }`}
                      >
                        {bp}
                      </button>
                    ))}
                  </div>
                  <input
                    value={config.breakTitle}
                    onChange={(e) =>
                      commitConfig((p) => ({ ...p, breakTitle: e.target.value }))
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#111111]"
                    placeholder="Judul Layar Jeda"
                  />
                  <input
                    value={config.breakSubtitle}
                    onChange={(e) =>
                      commitConfig((p) => ({ ...p, breakSubtitle: e.target.value }))
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-[#111111]"
                    placeholder="Subjudul keterangan jeda"
                  />
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#111111]">
                    <input
                      type="checkbox"
                      checked={config.showUpNextInBreak}
                      onChange={(e) =>
                        commitConfig((p) => ({
                          ...p,
                          showUpNextInBreak: e.target.checked,
                        }))
                      }
                    />
                    Tampilkan Skor Sementara Tim
                  </label>
                </div>
              )}

              {config.mode === 'winner' && (
                <div className="rounded-xl bg-[#F5F5F5] border border-slate-200 p-3 space-y-2.5">
                  <label className="text-xs font-bold text-[#120CD6] block">
                    ✳ Pemenang Match &amp; Catatan Full Time
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => commitConfig((p) => ({ ...p, winnerSide: 1 }))}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border ${
                        config.winnerSide === 1
                          ? 'bg-[#E5FD5F] text-[#111111] border-[#111111]'
                          : 'bg-white text-[#111111] border-slate-300'
                      }`}
                    >
                      🏆 {team1.name} Menang
                    </button>
                    <button
                      onClick={() => commitConfig((p) => ({ ...p, winnerSide: 2 }))}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border ${
                        config.winnerSide === 2
                          ? 'bg-[#E5FD5F] text-[#111111] border-[#111111]'
                          : 'bg-white text-[#111111] border-slate-300'
                      }`}
                    >
                      🏆 {team2.name} Menang
                    </button>
                  </div>
                  <input
                    value={config.winnerNote}
                    onChange={(e) =>
                      commitConfig((p) => ({ ...p, winnerNote: e.target.value }))
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#111111]"
                    placeholder="Keterangan Winner Banner"
                  />
                </div>
              )}

              {config.mode === 'caster' && (
                <div className="rounded-xl bg-[#F5F5F5] border border-slate-200 p-3 space-y-2.5">
                  <label className="text-xs font-bold text-[#120CD6] block">
                    ✳ Pengaturan Caster &amp; Draft Frame
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'single_cam_draft', label: '1 Cam + Draft' },
                        { id: 'single_cam_full', label: '1 Cam Penuh' },
                        { id: 'dual_caster', label: '2 Cam Caster' },
                      ] as const
                    ).map((cl) => (
                      <button
                        key={cl.id}
                        onClick={() =>
                          commitConfig((p) => ({ ...p, casterLayout: cl.id }))
                        }
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border ${
                          config.casterLayout === cl.id
                            ? 'bg-[#120CD6] text-white border-[#111111]'
                            : 'bg-white text-[#111111] border-slate-300'
                        }`}
                      >
                        {cl.label}
                      </button>
                    ))}
                  </div>
                  <input
                    value={config.casterTitle}
                    onChange={(e) =>
                      commitConfig((p) => ({ ...p, casterTitle: e.target.value }))
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#111111]"
                    placeholder="Judul Sesi Caster"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={config.caster1Name}
                      onChange={(e) =>
                        commitConfig((p) => ({ ...p, caster1Name: e.target.value }))
                      }
                      className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-[#111111]"
                      placeholder="Nama Caster 1"
                    />
                    <input
                      value={config.caster1Role}
                      onChange={(e) =>
                        commitConfig((p) => ({ ...p, caster1Role: e.target.value }))
                      }
                      className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-[#111111]"
                      placeholder="Role Caster 1"
                    />
                    <input
                      value={config.caster2Name}
                      onChange={(e) =>
                        commitConfig((p) => ({ ...p, caster2Name: e.target.value }))
                      }
                      className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-[#111111]"
                      placeholder="Nama Caster 2 (opsional)"
                    />
                    <input
                      value={config.caster2Role}
                      onChange={(e) =>
                        commitConfig((p) => ({ ...p, caster2Role: e.target.value }))
                      }
                      className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-[#111111]"
                      placeholder="Role Caster 2"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#111111]">
                    <input
                      type="checkbox"
                      checked={config.casterShowDualInfo}
                      onChange={(e) =>
                        commitConfig((p) => ({
                          ...p,
                          casterShowDualInfo: e.target.checked,
                        }))
                      }
                    />
                    Tampilkan Skor Dual Match (M1 &amp; M2)
                  </label>
                </div>
              )}

              {config.mode === 'dual' && (
                <div className="rounded-xl bg-[#F5F5F5] border border-slate-200 p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#120CD6]">
                      ✳ Match 2 (Mode Dual Simultan)
                    </span>
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#111111]">
                      <input
                        type="checkbox"
                        checked={config.dualShowCasterCam}
                        onChange={(e) =>
                          commitConfig((p) => ({
                            ...p,
                            dualShowCasterCam: e.target.checked,
                          }))
                        }
                      />
                      Lubang Cam Caster
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5 bg-white border border-slate-300 p-2 rounded-lg">
                      <select
                        value={m2Team1.id}
                        onChange={(e) =>
                          commitConfig((p) => ({ ...p, m2Team1Id: e.target.value }))
                        }
                        className="w-full bg-[#F5F5F5] border border-slate-300 rounded px-2 py-1 text-xs font-bold text-[#111111]"
                      >
                        {config.teams.map((tm) => (
                          <option key={tm.id} value={tm.id}>
                            {tm.name}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center justify-between">
                        <button
                          onClick={() =>
                            commitConfig((p) => ({
                              ...p,
                              m2Score1: Math.max(0, p.m2Score1 - 1),
                            }))
                          }
                          className="px-2.5 py-1 bg-[#F5F5F5] border border-slate-300 rounded text-xs font-bold"
                        >
                          -
                        </button>
                        <span className="text-lg font-bold">{config.m2Score1}</span>
                        <button
                          onClick={() =>
                            commitConfig((p) => ({ ...p, m2Score1: p.m2Score1 + 1 }))
                          }
                          className="px-2.5 py-1 bg-[#E5FD5F] border border-[#111111] text-[#111111] rounded text-xs font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5 bg-white border border-slate-300 p-2 rounded-lg">
                      <select
                        value={m2Team2.id}
                        onChange={(e) =>
                          commitConfig((p) => ({ ...p, m2Team2Id: e.target.value }))
                        }
                        className="w-full bg-[#F5F5F5] border border-slate-300 rounded px-2 py-1 text-xs font-bold text-[#111111]"
                      >
                        {config.teams.map((tm) => (
                          <option key={tm.id} value={tm.id}>
                            {tm.name}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center justify-between">
                        <button
                          onClick={() =>
                            commitConfig((p) => ({
                              ...p,
                              m2Score2: Math.max(0, p.m2Score2 - 1),
                            }))
                          }
                          className="px-2.5 py-1 bg-[#F5F5F5] border border-slate-300 rounded text-xs font-bold"
                        >
                          -
                        </button>
                        <span className="text-lg font-bold">{config.m2Score2}</span>
                        <button
                          onClick={() =>
                            commitConfig((p) => ({ ...p, m2Score2: p.m2Score2 + 1 }))
                          }
                          className="px-2.5 py-1 bg-[#E5FD5F] border border-[#111111] text-[#111111] rounded text-xs font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={config.m2RoundLabel}
                      onChange={(e) =>
                        commitConfig((p) => ({ ...p, m2RoundLabel: e.target.value }))
                      }
                      className="bg-white border border-slate-300 rounded px-2 py-1.5 text-xs text-[#111111]"
                      placeholder="Label Babak M2"
                    />
                    <input
                      value={config.m2GameLabel}
                      onChange={(e) =>
                        commitConfig((p) => ({ ...p, m2GameLabel: e.target.value }))
                      }
                      className="bg-white border border-slate-300 rounded px-2 py-1.5 text-xs text-[#111111]"
                      placeholder="Label Game M2"
                    />
                  </div>
                </div>
              )}

              {config.mode === 'bracket' && (
                <div className="rounded-xl bg-[#F5F5F5] border-2 border-[#111111] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#120CD6]">
                      <ZoomIn className="w-4 h-4" /> Zoom Morph Skema (60fps)
                    </span>
                    <button
                      onClick={() => setActiveTab('bracket')}
                      className="text-[11px] font-bold text-[#F908E0] underline"
                    >
                      Edit Skema →
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {BRACKET_ZOOM_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() =>
                          commitConfig((p) => ({ ...p, bracketZoomFocus: opt.id }))
                        }
                        className={`py-2 px-1.5 rounded-xl text-[11px] font-bold border ${
                          (config.bracketZoomFocus || 'full') === opt.id
                            ? 'bg-[#E5FD5F] text-[#111111] border-[#111111]'
                            : 'bg-white text-[#111111] border-slate-300'
                        }`}
                      >
                        {opt.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: BRANDING, HEADER, FOOTER, THEME & STINGER */}
          {activeTab === 'brand' && (
            <div className="rounded-2xl bg-white text-[#111111] border-2 border-[#111111] p-4 space-y-4">
              {/* Quick 1-Click Starter Templates */}
              <div className="rounded-xl bg-[#F5F5F5] border border-slate-200 p-3 space-y-2">
                <div className="text-xs font-bold text-[#120CD6]">
                  ✳ Template Acara Cepat (1-Klik Mulai)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      {
                        label: '🏆 Turnamen Kampus',
                        eventName: 'ORMAWA ESPORT FEST 2026',
                        badge: 'OEF26',
                        header: 'PANITIA PELAKSANA · OFFICIAL STREAM',
                        footer: '@ormawafest.official · live',
                        themeId: 'oranye' as const,
                        preset: 'mlbb' as const,
                        hudStyle: 'broadcast_wide' as const,
                      },
                      {
                        label: '⚽ Liga PES Komunitas',
                        eventName: 'NIGHT PES LEAGUE',
                        badge: 'NPL',
                        header: 'COMMUNITY MATCHDAY · LIVE HD',
                        footer: '@pesleague.id · matchday',
                        themeId: 'hitam' as const,
                        preset: 'pes' as const,
                        hudStyle: 'compact_pill' as const,
                      },
                      {
                        label: '🔥 Mabar MLBB Arena',
                        eventName: 'COMMUNITY MLBB CUP',
                        badge: 'MLC',
                        header: 'OPEN TOURNAMENT · DRAFT PICK',
                        footer: '@mlbbarena.id · youtube',
                        themeId: 'merah' as const,
                        preset: 'mlbb' as const,
                        hudStyle: 'broadcast_wide' as const,
                      },
                      {
                        label: '🥅 Futsal Championship',
                        eventName: 'GOR FUTSAL CUP 2026',
                        badge: 'GFC26',
                        header: 'LIVE ARENA · MINI SOCCER & FUTSAL',
                        footer: '@futsalcup.id · live',
                        themeId: 'biru' as const,
                        preset: 'futsal' as const,
                        hudStyle: 'broadcast_wide' as const,
                      },
                    ] as const
                  ).map((tpl) => (
                    <button
                      key={tpl.label}
                      onClick={() => {
                        commitConfig((p) => {
                          const base = buildPublicSportPresetConfig(p, tpl.preset, false)
                          return {
                            ...base,
                            eventName: tpl.eventName,
                            eventBadgeText: tpl.badge,
                            eventRightTitle: tpl.eventName,
                            headerLeftText: tpl.header,
                            footerText: tpl.footer,
                            tickerText: `${tpl.eventName} · LIVE BROADCAST`,
                            themeId: tpl.themeId,
                            pesHudStyle: tpl.hudStyle,
                          }
                        })
                        showToast(`Template "${tpl.eventName}" diterapkan!`)
                      }}
                      className="px-2.5 py-2 rounded-xl bg-white hover:bg-[#E5FD5F] border border-[#111111] text-left text-[11px] font-bold text-[#111111] transition-colors"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Event Identity */}
              <div className="rounded-xl bg-[#F5F5F5] border border-slate-200 p-3 space-y-2.5">
                <div className="text-xs font-bold text-[#120CD6]">
                  1. Identitas Event &amp; Turnamen
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="text-[10px] font-semibold text-slate-600 block mb-1">
                      Nama Event Utama
                    </label>
                    <input
                      value={config.eventName}
                      onChange={(e) => {
                        const val = e.target.value
                        commitConfig((p) => {
                          const shouldSyncRight =
                            !p.eventRightTitle ||
                            p.eventRightTitle === 'TURBO CUP' ||
                            p.eventRightTitle === p.eventName ||
                            p.eventRightTitle === p.eventName.slice(0, 24)
                          const shouldSyncTicker =
                            !p.tickerText || p.tickerText.startsWith(p.eventName)
                          return {
                            ...p,
                            eventName: val,
                            eventRightTitle: shouldSyncRight
                              ? val || 'LIVE EVENT'
                              : p.eventRightTitle,
                            tickerText: shouldSyncTicker
                              ? `${val || 'LIVE EVENT'} · LIVE BROADCAST`
                              : p.tickerText,
                          }
                        })
                      }}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#111111]"
                      placeholder="TURBO ESPORT CUP 2026"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-600 block mb-1">
                      Monogram / Badge
                    </label>
                    <input
                      value={config.eventBadgeText}
                      onChange={(e) =>
                        commitConfig((p) => ({
                          ...p,
                          eventBadgeText: e.target.value.slice(0, 6),
                        }))
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#120CD6] uppercase"
                      placeholder="TEC26"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-semibold text-slate-600 block mb-1">
                      Judul Pojok Kanan HUD
                    </label>
                    <input
                      value={config.eventRightTitle}
                      onChange={(e) =>
                        commitConfig((p) => ({
                          ...p,
                          eventRightTitle: e.target.value,
                        }))
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-600 block mb-1">
                      Subjudul Pojok Kanan HUD
                    </label>
                    <input
                      value={config.eventRightSub}
                      onChange={(e) =>
                        commitConfig((p) => ({
                          ...p,
                          eventRightSub: e.target.value,
                        }))
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-[#111111]"
                    />
                  </div>
                </div>
              </div>

              {/* Header Logos & Text */}
              <div className="rounded-xl bg-[#F5F5F5] border border-slate-200 p-3 space-y-3">
                <div className="text-xs font-bold text-[#120CD6]">
                  2. Logo Header &amp; Footer Kustom
                </div>

                {/* Left Header */}
                <div className="space-y-2 border-b border-slate-200 pb-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#111111]">
                      Header Kiri Atas (Logo Sponsor / Panitia)
                    </span>
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-700">
                      <input
                        type="checkbox"
                        checked={config.headerShowLeftLogo}
                        onChange={(e) =>
                          commitConfig((p) => ({
                            ...p,
                            headerShowLeftLogo: e.target.checked,
                          }))
                        }
                      />
                      Tampilkan Box Logo
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#E5FD5F] text-xs font-semibold text-[#111111] border border-[#111111]">
                      <ImagePlus className="w-3.5 h-3.5 text-[#120CD6]" />
                      Upload Logo Kiri
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          void handleUploadImage(f, 380, (url) =>
                            commitConfig((p) => ({
                              ...p,
                              headerShowLeftLogo: true,
                              headerLogoUrl: url,
                            }))
                          )
                          e.target.value = ''
                        }}
                      />
                    </label>
                    {config.headerLogoUrl && (
                      <button
                        onClick={() =>
                          commitConfig((p) => ({ ...p, headerLogoUrl: '' }))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F908E0] text-white text-xs font-semibold"
                      >
                        <X className="w-3.5 h-3.5" /> Hapus
                      </button>
                    )}
                  </div>
                  <input
                    value={config.headerLeftText}
                    onChange={(e) =>
                      commitConfig((p) => ({
                        ...p,
                        headerLeftText: e.target.value,
                      }))
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-[#111111]"
                    placeholder="Teks sebelah logo header kiri (opsional)"
                  />
                </div>

                {/* Right Header Event Emblem */}
                <div className="space-y-2 border-b border-slate-200 pb-3">
                  <span className="text-[11px] font-semibold text-[#111111] block">
                    Logo Turnamen Kanan Atas (HUD, Stinger &amp; Layar)
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#E5FD5F] text-xs font-semibold text-[#111111] border border-[#111111]">
                      <ImagePlus className="w-3.5 h-3.5 text-[#120CD6]" />
                      Upload Logo Event PNG
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          void handleUploadImage(f, 260, (url) =>
                            commitConfig((p) => ({ ...p, eventLogoUrl: url }))
                          )
                          e.target.value = ''
                        }}
                      />
                    </label>
                    {config.eventLogoUrl && (
                      <button
                        onClick={() =>
                          commitConfig((p) => ({ ...p, eventLogoUrl: '' }))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F908E0] text-white text-xs font-semibold"
                      >
                        <X className="w-3.5 h-3.5" /> Pakai Badge Teks
                      </button>
                    )}
                  </div>
                </div>

                {/* Bottom Footer */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#111111]">
                      Footer Kiri Bawah (Sosmed / Website)
                    </span>
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-700">
                      <input
                        type="checkbox"
                        checked={config.footerEnabled !== false}
                        onChange={(e) =>
                          commitConfig((p) => ({
                            ...p,
                            footerEnabled: e.target.checked,
                          }))
                        }
                      />
                      Aktif
                    </label>
                  </div>
                  {config.footerEnabled !== false && (
                    <>
                      <input
                        value={config.footerText}
                        onChange={(e) =>
                          commitConfig((p) => ({
                            ...p,
                            footerText: e.target.value,
                          }))
                        }
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-[#111111]"
                        placeholder="@akunsosmed · website.id"
                      />
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-700">
                        <input
                          type="checkbox"
                          checked={config.footerShowSocialIcons !== false}
                          onChange={(e) =>
                            commitConfig((p) => ({
                              ...p,
                              footerShowSocialIcons: e.target.checked,
                            }))
                          }
                        />
                        Tampilkan Ikon Sosmed (IG · YT · Live)
                      </label>
                    </>
                  )}
                </div>
              </div>

              {/* Theme Color Picker + Patterns */}
              <div className="rounded-xl bg-[#F5F5F5] border border-slate-200 p-3 space-y-3">
                <div className="text-xs font-bold text-[#120CD6]">
                  3. Tema Warna &amp; Pola Latar Belakang
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {PUBLIC_THEME_PRESETS.map((th) => {
                    const active = config.themeId === th.id
                    return (
                      <button
                        key={th.id}
                        onClick={() =>
                          commitConfig((p) => ({ ...p, themeId: th.id }))
                        }
                        className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-bold border ${
                          active
                            ? 'border-[#111111] bg-[#E5FD5F] text-[#111111]'
                            : 'border-slate-300 bg-white text-[#111111]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-[#111111] shrink-0"
                          style={{ backgroundColor: th.bg }}
                        />
                        <span className="truncate">{th.name.split(' ')[0]}</span>
                      </button>
                    )
                  })}
                </div>

                {/* Arbitrary Hex Picker */}
                <div className="flex items-center justify-between gap-2 bg-white border border-slate-300 rounded-xl p-2">
                  <button
                    onClick={() =>
                      commitConfig((p) => ({ ...p, themeId: 'custom' }))
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                      config.themeId === 'custom'
                        ? 'bg-[#120CD6] text-white border-[#111111]'
                        : 'bg-[#F5F5F5] text-[#111111] border-slate-300'
                    }`}
                  >
                    Warna Kustom Hex
                  </button>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={config.customThemeHex || '#6D28D9'}
                      onChange={(e) =>
                        commitConfig((p) => ({
                          ...p,
                          themeId: 'custom',
                          customThemeHex: e.target.value,
                        }))
                      }
                      className="w-9 h-8 rounded bg-transparent cursor-pointer"
                    />
                    <input
                      value={config.customThemeHex || '#6D28D9'}
                      onChange={(e) =>
                        commitConfig((p) => ({
                          ...p,
                          themeId: 'custom',
                          customThemeHex: e.target.value,
                        }))
                      }
                      className="w-20 bg-[#F5F5F5] border border-slate-300 rounded px-2 py-1 text-xs font-mono text-[#111111]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {PIXEL_PATTERN_OPTIONS.map((pt) => (
                    <button
                      key={pt.id}
                      onClick={() =>
                        commitConfig((p) => ({ ...p, patternStyle: pt.id }))
                      }
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border ${
                        config.patternStyle === pt.id
                          ? 'bg-[#120CD6] text-white border-[#111111]'
                          : 'bg-white text-[#111111] border-slate-300'
                      }`}
                    >
                      {pt.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Stinger Transition Config */}
              <div className="rounded-xl bg-[#F5F5F5] border border-slate-200 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#120CD6]">
                    <Video className="w-4 h-4" /> 4. Stinger Transisi Scene OBS
                  </span>
                  <button
                    onClick={() => {
                      setStingerTestKey((k) => k + 1)
                      commitConfig((p) => ({
                        ...p,
                        stingerNonce: (p.stingerNonce || 0) + 1,
                      }))
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#F908E0] text-white border border-[#111111] text-[11px] font-bold"
                  >
                    Tes Stinger
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'auto_brand', label: 'Logo & Tema' },
                      { id: 'video_wipe', label: 'Video WebM' },
                      { id: 'off', label: 'Matikan' },
                    ] as const
                  ).map((sm) => (
                    <button
                      key={sm.id}
                      onClick={() =>
                        commitConfig((p) => ({
                          ...p,
                          stingerEnabled: sm.id !== 'off',
                          stingerMode: sm.id,
                        }))
                      }
                      className={`py-1.5 rounded-lg text-[11px] font-bold border ${
                        (config.stingerMode || 'auto_brand') === sm.id
                          ? 'bg-[#120CD6] text-white border-[#111111]'
                          : 'bg-white text-[#111111] border-slate-300'
                      }`}
                    >
                      {sm.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {STINGER_SPEED_OPTIONS.map((sp) => (
                    <button
                      key={sp.value}
                      onClick={() =>
                        commitConfig((p) => ({ ...p, stingerSpeed: sp.value }))
                      }
                      className={`py-1.5 rounded-lg text-[11px] font-bold border ${
                        (config.stingerSpeed || 1.4) === sp.value
                          ? 'bg-[#E5FD5F] text-[#111111] border-[#111111]'
                          : 'bg-white text-[#111111] border-slate-300'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>

                {config.stingerMode === 'video_wipe' && (
                  <div className="space-y-2">
                    <input
                      value={
                        (config.stingerCustomVideoUrl || '').startsWith('data:')
                          ? '(Video WebM lokal terunggah)'
                          : config.stingerCustomVideoUrl || ''
                      }
                      onChange={(e) =>
                        commitConfig((p) => ({
                          ...p,
                          stingerCustomVideoUrl: e.target.value,
                        }))
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-[#111111]"
                      placeholder="URL .webm transparan (kosong = bawaan studio)"
                    />
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-[#E5FD5F] text-[11px] font-semibold text-[#111111] border border-[#111111]">
                        <Upload className="w-3 h-3" />
                        Upload .webm (&lt;1.5 MB)
                        <input
                          type="file"
                          accept="video/webm,.webm"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            e.target.value = ''
                            if (!f) return
                            if (f.size > 1_500_000) {
                              showToast('Ukuran video WebM maksimal 1.5 MB agar cepat disinkron ke OBS.')
                              return
                            }
                            const reader = new FileReader()
                            reader.onload = () => {
                              const url = typeof reader.result === 'string' ? reader.result : ''
                              if (url) {
                                commitConfig((p) => ({ ...p, stingerCustomVideoUrl: url }))
                                showToast('Video Stinger WebM lokal siap dipakai!')
                              }
                            }
                            reader.readAsDataURL(f)
                          }}
                        />
                      </label>
                      {config.stingerCustomVideoUrl && (
                        <button
                          onClick={() =>
                            commitConfig((p) => ({ ...p, stingerCustomVideoUrl: '' }))
                          }
                          className="text-[11px] font-bold text-[#F908E0]"
                        >
                          Pakai Bawaan
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: DYNAMIC TEAMS EDITOR (CLEAN LOGO-ONLY, NO ANIMAL MASCOTS) */}
          {activeTab === 'teams' && (
            <div className="rounded-2xl bg-white text-[#111111] border-2 border-[#111111] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wide text-[#120CD6]">
                    ✳ Roster Kontingen / Tim ({config.teams.length}/16)
                  </h2>
                  <p className="text-[11px] text-slate-600">
                    Upload logo PNG tim &amp; atur warna identitas tiap tim secara bebas.
                  </p>
                </div>
                <button
                  onClick={handleAddTeam}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E5FD5F] hover:opacity-90 border-2 border-[#111111] text-[#111111] text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Tim
                </button>
              </div>

              <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
                {config.teams.map((tm, idx) => (
                  <div
                    key={tm.id}
                    className="rounded-xl bg-[#F5F5F5] border border-slate-300 p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#120CD6] text-white">
                          #{idx + 1}
                        </span>
                        <input
                          type="color"
                          value={tm.color}
                          onChange={(e) =>
                            handleUpdateTeam(tm.id, { color: e.target.value })
                          }
                          className="w-7 h-7 rounded bg-transparent cursor-pointer"
                          title="Warna Tim"
                        />
                        <input
                          value={tm.name}
                          onChange={(e) =>
                            handleUpdateTeam(tm.id, { name: e.target.value })
                          }
                          className="w-32 sm:w-40 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-[#111111]"
                          placeholder="Nama Tim"
                        />
                        <input
                          value={tm.shortName}
                          onChange={(e) =>
                            handleUpdateTeam(tm.id, {
                              shortName: e.target.value.slice(0, 6).toUpperCase(),
                            })
                          }
                          className="w-14 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-[#120CD6] uppercase"
                          placeholder="TAG"
                        />
                      </div>

                      {config.teams.length > 2 && (
                        <button
                          onClick={() => handleRemoveTeam(tm.id)}
                          className="p-1.5 rounded-lg bg-white hover:bg-[#F908E0] hover:text-white border border-slate-300 text-[#111111] transition-colors"
                          title="Hapus Tim"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <input
                      value={tm.fullName}
                      onChange={(e) =>
                        handleUpdateTeam(tm.id, { fullName: e.target.value })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-[#111111]"
                      placeholder="Subtitle / Nama Kontingen Lengkap"
                    />

                    {/* Team PNG Logo Uploader */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2">
                        {tm.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={tm.logoUrl}
                            alt={tm.name}
                            className="w-8 h-8 rounded object-contain bg-white border border-[#111111] p-0.5"
                          />
                        ) : (
                          <span
                            className="w-8 h-8 rounded flex items-center justify-center text-[10px] font-bold text-white border border-[#111111]"
                            style={{ backgroundColor: tm.color }}
                          >
                            <Shield className="w-4 h-4" />
                          </span>
                        )}

                        <label className="cursor-pointer inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white hover:bg-[#E5FD5F] border border-[#111111] text-[11px] font-semibold text-[#111111]">
                          <ImagePlus className="w-3 h-3 text-[#120CD6]" />
                          Upload Logo PNG
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0]
                              void handleUploadImage(f, 240, (url) =>
                                handleUpdateTeam(tm.id, { logoUrl: url })
                              )
                              e.target.value = ''
                            }}
                          />
                        </label>
                      </div>

                      {tm.logoUrl && (
                        <button
                          onClick={() =>
                            handleUpdateTeam(tm.id, { logoUrl: '' })
                          }
                          className="px-2.5 py-1 rounded-lg bg-[#F908E0] text-white text-[10px] font-semibold"
                        >
                          Pakai Shield Otomatis
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: 8-TEAM BRACKET EDITOR & SEEDING */}
          {activeTab === 'bracket' && (
            <div className="rounded-2xl bg-white text-[#111111] border-2 border-[#111111] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wide text-[#120CD6]">
                    ✳ Skema Turnamen 8 Tim &amp; Zoom Morph
                  </h2>
                  <p className="text-[11px] text-slate-600">
                    Pemenang QF → SF → Grand Final &amp; Juara 3 berlanjut otomatis.
                  </p>
                </div>
                <button
                  onClick={() =>
                    commitConfig((p) => ({
                      ...p,
                      mode: 'bracket',
                    }))
                  }
                  className="px-3 py-1.5 rounded-xl bg-[#E5FD5F] border-2 border-[#111111] text-[#111111] text-[11px] font-bold"
                >
                  Buka Skema
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {BRACKET_ZOOM_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() =>
                      commitConfig((p) => ({
                        ...p,
                        mode: 'bracket',
                        bracketZoomFocus: opt.id,
                      }))
                    }
                    className={`py-2 px-1.5 rounded-xl text-[11px] font-bold border ${
                      (config.bracketZoomFocus || 'full') === opt.id
                        ? 'bg-[#120CD6] text-white border-[#111111]'
                        : 'bg-[#F5F5F5] text-[#111111] border-slate-300'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
                {bracketList.map((bm) => {
                  const isAct = config.activeBracketKey === bm.key
                  return (
                    <div
                      key={bm.key}
                      className={`rounded-xl border p-2.5 space-y-2 ${
                        isAct
                          ? 'bg-[#E5FD5F]/40 border-2 border-[#111111]'
                          : 'bg-[#F5F5F5] border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-[#120CD6]">
                            {bm.key} · {bm.title}
                          </span>
                          {bm.winnerId && (
                            <span className="px-2 py-0.5 rounded-full bg-[#120CD6] text-white text-[9px] font-bold uppercase">
                              Selesai
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {(bm.isFinished || bm.winnerId) && (
                            <button
                              onClick={() =>
                                commitConfig((p) => ({
                                  ...p,
                                  bracketMatchesSnapshot: propagatePublicBracketSnapshots(
                                    p.bracketMatchesSnapshot.map((m) =>
                                      m.key === bm.key
                                        ? { ...m, isFinished: false, winnerId: null }
                                        : m
                                    ),
                                    p.teams
                                  ),
                                }))
                              }
                              className="px-2 py-1 rounded-lg bg-[#F908E0] text-white text-[10px] font-semibold"
                            >
                              Batal Selesai
                            </button>
                          )}
                          <button
                            onClick={() => {
                              commitConfig((p) =>
                                loadSnapshotMatchIntoPublicConfig(p, bm.key)
                              )
                              showToast(`${bm.key} dimuat ke Match Utama!`)
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#E5FD5F] hover:opacity-90 border border-[#111111] text-[#111111] text-[10px] font-bold"
                          >
                            Muat ke Live
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-12 gap-1.5 items-center">
                        <select
                          value={bm.team1Id || ''}
                          onChange={(e) => {
                            const val = e.target.value || null
                            commitConfig((p) => ({
                              ...p,
                              bracketMatchesSnapshot: propagatePublicBracketSnapshots(
                                p.bracketMatchesSnapshot.map((m) =>
                                  m.key === bm.key
                                    ? { ...m, team1Id: val, winnerId: null, isFinished: false }
                                    : m
                                ),
                                p.teams
                              ),
                            }))
                          }}
                          className="col-span-5 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-semibold text-[#111111]"
                        >
                          <option value="">-- TBD --</option>
                          {config.teams.map((tm) => (
                            <option key={tm.id} value={tm.id}>
                              {tm.name}
                            </option>
                          ))}
                        </select>

                        <input
                          type="number"
                          min={0}
                          value={bm.score1}
                          onChange={(e) => {
                            const sc = Math.max(0, Number(e.target.value) || 0)
                            commitConfig((p) => ({
                              ...p,
                              bracketMatchesSnapshot: propagatePublicBracketSnapshots(
                                p.bracketMatchesSnapshot.map((m) =>
                                  m.key === bm.key
                                    ? {
                                        ...m,
                                        score1: sc,
                                        winnerId: null,
                                        isFinished: sc !== m.score2,
                                      }
                                    : m
                                ),
                                p.teams
                              ),
                            }))
                          }}
                          className="col-span-1 bg-white border border-slate-300 rounded px-1 py-1 text-center text-xs font-bold text-[#120CD6]"
                        />

                        <input
                          type="number"
                          min={0}
                          value={bm.score2}
                          onChange={(e) => {
                            const sc = Math.max(0, Number(e.target.value) || 0)
                            commitConfig((p) => ({
                              ...p,
                              bracketMatchesSnapshot: propagatePublicBracketSnapshots(
                                p.bracketMatchesSnapshot.map((m) =>
                                  m.key === bm.key
                                    ? {
                                        ...m,
                                        score2: sc,
                                        winnerId: null,
                                        isFinished: m.score1 !== sc,
                                      }
                                    : m
                                ),
                                p.teams
                              ),
                            }))
                          }}
                          className="col-span-1 bg-white border border-slate-300 rounded px-1 py-1 text-center text-xs font-bold text-[#120CD6]"
                        />

                        <select
                          value={bm.team2Id || ''}
                          onChange={(e) => {
                            const val = e.target.value || null
                            commitConfig((p) => ({
                              ...p,
                              bracketMatchesSnapshot: propagatePublicBracketSnapshots(
                                p.bracketMatchesSnapshot.map((m) =>
                                  m.key === bm.key
                                    ? { ...m, team2Id: val, winnerId: null, isFinished: false }
                                    : m
                                ),
                                p.teams
                              ),
                            }))
                          }}
                          className="col-span-5 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-semibold text-[#111111]"
                        >
                          <option value="">-- TBD --</option>
                          {config.teams.map((tm) => (
                            <option key={tm.id} value={tm.id}>
                              {tm.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Reset Whole Studio Button */}
          <div className="flex justify-end">
            <button
              onClick={() => {
                if (
                  window.confirm(
                    'Reset seluruh pengaturan event, logo, tim, dan skor ke setelan awal Public Studio?'
                  )
                ) {
                  commitConfig(() => DEFAULT_PUBLIC_BROADCAST_CONFIG)
                  showToast('Studio direset ke setelan awal!')
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white text-[#111111] border border-[#111111] text-xs font-semibold hover:bg-[#F908E0] hover:text-white transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Semua ke Default
            </button>
          </div>
        </aside>
      </main>

      {/* Official SANS Design Footer (with Creator Contacts per AGENT.md 11.6) */}
      <Footer variant="blue" />

      {/* QR Code Remote Modal (100% Flat SANS Design) */}
      {qrOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#120CD6]/85 flex items-center justify-center p-4"
          onClick={() => setQrOpen(false)}
        >
          <div
            className="max-w-sm w-full rounded-3xl bg-white text-[#111111] border-2 border-[#111111] p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#120CD6]" />
                <h3 className="text-base font-bold text-[#111111]">
                  Scan QR Remote HP
                </h3>
              </div>
              <button
                onClick={() => setQrOpen(false)}
                className="p-1.5 rounded-lg bg-[#F5F5F5] border border-[#111111] text-[#111111]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#F5F5F5] rounded-2xl border border-[#111111] p-4 flex items-center justify-center">
              {qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrDataUrl} alt="QR Remote" className="w-56 h-56" />
              ) : (
                <div className="w-56 h-56 flex items-center justify-center text-slate-600 text-xs">
                  Membuat QR...
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="p-2.5 rounded-xl bg-[#F5F5F5] border border-slate-300 text-[11px] font-mono text-[#120CD6] break-all">
                {remoteUrl}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(remoteUrl)
                    markCopied('remote', 'Link Remote HP disalin!')
                  }}
                  className="py-2 rounded-xl bg-[#F5F5F5] hover:bg-slate-200 border border-[#111111] text-xs font-bold text-[#111111]"
                >
                  Salin Link HP
                </button>
                <a
                  href={remoteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2 rounded-xl bg-[#E5FD5F] border-2 border-[#111111] text-[#111111] text-xs font-bold text-center"
                >
                  Buka di Tab Ini
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OBS 3-Step Guide Modal (Numbered Circles ① ② ③ per AGENT.md 11.4) */}
      {obsGuideOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#120CD6]/85 flex items-center justify-center p-4"
          onClick={() => setObsGuideOpen(false)}
        >
          <div
            className="max-w-md w-full rounded-3xl bg-white text-[#111111] border-2 border-[#111111] p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Radio className="w-5 h-5 text-[#120CD6]" />
                <h3 className="text-base font-bold text-[#111111]">
                  Panduan Pasang di OBS Studio
                </h3>
              </div>
              <button
                onClick={() => setObsGuideOpen(false)}
                className="p-1.5 rounded-lg bg-[#F5F5F5] border border-[#111111] text-[#111111]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-3 text-xs text-[#111111] leading-relaxed">
              <li className="p-3 rounded-xl bg-[#F5F5F5] border border-slate-300">
                <strong className="text-[#120CD6] block mb-0.5">
                  ① Tambah Browser Source di OBS
                </strong>
                Klik <strong>Sources (+) → Browser</strong> lalu tempel URL OBS ini:
                <div className="mt-1.5 p-2 rounded-lg bg-white border border-slate-300 text-[11px] font-mono text-[#120CD6] break-all">
                  {obsUrl}
                </div>
              </li>
              <li className="p-3 rounded-xl bg-[#F5F5F5] border border-slate-300">
                <strong className="text-[#120CD6] block mb-0.5">
                  ② Atur Resolusi &amp; Transparansi
                </strong>
                Set <strong>Width = {config.aspectRatio === '9:16' ? '1080' : '1920'}</strong> dan{' '}
                <strong>Height = {config.aspectRatio === '9:16' ? '1920' : '1080'}</strong>. Biarkan centang <em>Shutdown source when not visible</em> mati agar sinkronisasi tetap siaga saat pindah scene.
              </li>
              <li className="p-3 rounded-xl bg-[#F5F5F5] border border-slate-300">
                <strong className="text-[#120CD6] block mb-0.5">
                  ③ Remote Kontrol HP &amp; Save JSON
                </strong>
                Scan <strong>QR Remote HP</strong> untuk mengontrol skor &amp; babak dari smartphone. Gunakan tombol <strong>Save</strong> agar logo acara, daftar tim, dan warna bisa dipakai lagi kapan saja!
              </li>
            </ol>

            <button
              onClick={() => {
                navigator.clipboard.writeText(obsUrl)
                markCopied('obs', 'URL OBS Live disalin ke clipboard!')
              }}
              className="w-full py-2.5 rounded-xl bg-[#E5FD5F] hover:opacity-90 border-2 border-[#111111] text-[#111111] text-xs font-bold"
            >
              Salin URL OBS Sekarang
            </button>
          </div>
        </div>
      )}

      {/* Flat SANS Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#E5FD5F] text-[#111111] border-2 border-[#111111] text-xs font-bold">
          {toastMsg}
        </div>
      )}
    </div>
  )
}

export default function PublicBroadcastCockpitClient() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#120CD6] text-white flex items-center justify-center text-sm font-bold">
          Memuat Public Broadcast Studio...
        </div>
      }
    >
      <CockpitContent />
    </Suspense>
  )
}
