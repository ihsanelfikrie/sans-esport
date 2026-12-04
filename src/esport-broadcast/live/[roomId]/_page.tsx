'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { createClient as createSupabaseClient } from '@/lib/supabase/client'
import {
  DEFAULT_PUBLIC_BROADCAST_CONFIG,
  PublicBroadcastConfig,
  renderPublicBroadcastCanvas,
} from '../../shared'
import {
  PUBLIC_PEER_CONFIG,
  getPublicChannelName,
  getPublicPeerHostId,
  getPublicStorageKey,
  hasValidSupabaseConfig,
  sanitizePublicConfig,
  sanitizeRoomId,
} from '../../flowSync'
import { usePublicAssetBundle } from '../../usePublicAssetBundle'
import DynamicStingerOverlay from '../../DynamicStingerOverlay'

export default function PublicBroadcastLiveClient({ roomId }: { roomId: string }) {
  const cleanRoom = sanitizeRoomId(roomId)
  const storageKey = getPublicStorageKey(cleanRoom)
  const channelName = getPublicChannelName(cleanRoom)
  const hostPeerId = getPublicPeerHostId(cleanRoom)

  const [renderConfig, setRenderConfig] = useState<PublicBroadcastConfig>(
    DEFAULT_PUBLIC_BROADCAST_CONFIG
  )
  const [stingerPlayKey, setStingerPlayKey] = useState(0)
  const [showLowResHint, setShowLowResHint] = useState(false)
  const [fontsReadyTick, setFontsReadyTick] = useState(0)

  const renderConfigRef = useRef<PublicBroadcastConfig>(renderConfig)
  renderConfigRef.current = renderConfig
  const pendingConfigRef = useRef<PublicBroadcastConfig | null>(null)
  const lastAppliedSeqRef = useRef<number>(0)
  const lastUpdatedAtRef = useRef<number>(0)
  const lastStingerNonceRef = useRef<number>(0)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const { assets, assetVersion } = usePublicAssetBundle(renderConfig)

  const commitIncomingState = useCallback((raw: Partial<PublicBroadcastConfig> | null) => {
    if (!raw) return
    const incoming = sanitizePublicConfig(raw)
    const incSeq = incoming.seq ?? 0
    const incTs = incoming.updatedAt ?? 0

    // Accept higher timestamp or higher seq, prevent stale overwrite
    if (
      lastAppliedSeqRef.current > 0 &&
      incSeq > 0 &&
      incSeq < lastAppliedSeqRef.current &&
      incTs <= lastUpdatedAtRef.current + 12000
    ) {
      return
    }
    if (
      incSeq === lastAppliedSeqRef.current &&
      incTs <= lastUpdatedAtRef.current &&
      (incoming.stingerNonce || 0) <= lastStingerNonceRef.current
    ) {
      return
    }

    lastAppliedSeqRef.current = Math.max(lastAppliedSeqRef.current, incSeq)
    lastUpdatedAtRef.current = Math.max(lastUpdatedAtRef.current, incTs)

    const current = renderConfigRef.current
    const stingerEnabled =
      incoming.stingerEnabled !== false && incoming.stingerMode !== 'off'
    const modeChanged =
      incoming.mode !== current.mode ||
      incoming.aspectRatio !== current.aspectRatio
    const manualStingerBump =
      (incoming.stingerNonce || 0) > lastStingerNonceRef.current

    if (manualStingerBump) {
      lastStingerNonceRef.current = incoming.stingerNonce || 0
    }

    if (stingerEnabled && (modeChanged || manualStingerBump)) {
      pendingConfigRef.current = incoming
      setStingerPlayKey((k) => k + 1)
    } else {
      pendingConfigRef.current = null
      setRenderConfig(incoming)
    }
  }, [])

  // Initial storage read + Cross-tab BroadcastChannel
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        const parsed = sanitizePublicConfig(JSON.parse(saved))
        lastAppliedSeqRef.current = parsed.seq ?? 1
        lastUpdatedAtRef.current = parsed.updatedAt ?? 0
        lastStingerNonceRef.current = parsed.stingerNonce ?? 0
        setRenderConfig(parsed)
      }
    } catch {
      // ignore storage failure
    }

    let bc: BroadcastChannel | null = null
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(channelName)
      bc.onmessage = (ev) => {
        if (ev?.data?.type === 'state' && ev.data.state) {
          commitIncomingState(ev.data.state)
        }
      }
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey && e.newValue) {
        try {
          commitIncomingState(JSON.parse(e.newValue))
        } catch {
          // ignore
        }
      }
    }
    window.addEventListener('storage', onStorage)

    return () => {
      bc?.close()
      window.removeEventListener('storage', onStorage)
    }
  }, [storageKey, channelName, commitIncomingState])

  // PeerJS Live Listener -> Host Cockpit
  useEffect(() => {
    let mounted = true
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let peerInstance: any = null
    let reconnectTimer: number | null = null

    const initPeer = async () => {
      try {
        const { default: Peer } = await import('peerjs')
        if (!mounted) return
        const clientId = `sanspubobs_${cleanRoom}_${Math.random().toString(36).slice(2, 7)}`
        peerInstance = new Peer(clientId, PUBLIC_PEER_CONFIG)

        const connectToHost = () => {
          if (!mounted || !peerInstance || peerInstance.destroyed) return
          const conn = peerInstance.connect(hostPeerId, { reliable: true })
          conn.on('open', () => {
            try {
              conn.send({ type: 'obs-hello', roomId: cleanRoom })
            } catch {
              // ignore
            }
          })
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          conn.on('data', (payload: any) => {
            if (payload?.type === 'state' && payload.state) {
              commitIncomingState(payload.state)
            }
          })
        }

        peerInstance.on('open', connectToHost)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        peerInstance.on('connection', (conn: any) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          conn.on('data', (payload: any) => {
            if (payload?.type === 'state' && payload.state) {
              commitIncomingState(payload.state)
            }
          })
        })
        peerInstance.on('error', () => {
          if (!mounted || reconnectTimer !== null) return
          reconnectTimer = window.setTimeout(() => {
            reconnectTimer = null
            connectToHost()
          }, 4000)
        })
      } catch {
        // ignore PeerJS fallback if offline
      }
    }

    initPeer()
    return () => {
      mounted = false
      if (reconnectTimer) window.clearTimeout(reconnectTimer)
      try {
        peerInstance?.destroy()
      } catch {
        // ignore
      }
    }
  }, [cleanRoom, hostPeerId, commitIncomingState])

  // Optional Supabase Realtime listener (only when configured)
  useEffect(() => {
    if (!hasValidSupabaseConfig()) return
    const supabase = createSupabaseClient()
    const channel = supabase
      .channel(`pub-broadcast-${cleanRoom}`)
      .on('broadcast', { event: 'state' }, (msg) => {
        if (msg?.payload?.state) {
          commitIncomingState(msg.payload.state)
        }
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [cleanRoom, commitIncomingState])

  // REST API Polling + OBS Presence Heartbeat
  useEffect(() => {
    let active = true

    const postObsReady = async (type: 'obs-ready' | 'obs-heartbeat') => {
      try {
        const res = await fetch(`/api/esport-broadcast/${cleanRoom}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type }),
        })
        if (res.ok && active) {
          const data = await res.json()
          if (data?.state) commitIncomingState(data.state)
        }
      } catch {
        // ignore transient network glitches
      }
    }

    const pollState = async () => {
      try {
        const res = await fetch(`/api/esport-broadcast/${cleanRoom}`, {
          cache: 'no-store',
        })
        if (res.ok && active) {
          const data = await res.json()
          if (data?.state) commitIncomingState(data.state)
        }
      } catch {
        // ignore
      }
    }

    postObsReady('obs-ready')
    const pollTimer = window.setInterval(pollState, 1200)
    const hbTimer = window.setInterval(() => postObsReady('obs-heartbeat'), 5000)

    return () => {
      active = false
      window.clearInterval(pollTimer)
      window.clearInterval(hbTimer)
    }
  }, [cleanRoom, commitIncomingState])

  // Trigger re-render once local @font-face fonts (Anton, Cabinet Grotesk, Stack Sans) finish loading
  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts) return
    document.fonts.ready.then(() => {
      setFontsReadyTick((n) => n + 1)
    })
  }, [])

  // Non-intrusive resolution tip for real OBS captures set too small (not inside iframes)
  useEffect(() => {
    const isTopLevel = window.self === window.top
    if (!isTopLevel) return
    const checkSize = () => {
      const targetMin = renderConfigRef.current.aspectRatio === '9:16' ? 720 : 1200
      if (window.innerWidth > 0 && window.innerWidth < targetMin) {
        setShowLowResHint(true)
        window.setTimeout(() => setShowLowResHint(false), 7500)
      }
    }
    checkSize()
  }, [])

  // Render Master Canvas cleanly (including 60fps loop during bracket zoom animations)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let disposed = false

    const drawLoop = () => {
      if (disposed) return
      const aspect = renderConfig.aspectRatio || '16:9'
      const logicalW = aspect === '9:16' ? 1080 : 1920
      const logicalH = aspect === '9:16' ? 1920 : 1080
      const dpr =
        typeof window !== 'undefined'
          ? Math.min(2.2, Math.max(1, window.devicePixelRatio || 1))
          : 1

      const pxW = Math.round(logicalW * dpr)
      const pxH = Math.round(logicalH * dpr)
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW
        canvas.height = pxH
      }

      if (renderConfig.overlayVisible === false) {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, pxW, pxH)
        return
      }

      const animating = renderPublicBroadcastCanvas(ctx, renderConfig, assets, {
        forExport: true,
        showSimBg: false,
        scaleFactor: dpr,
      })

      if (animating) {
        rafId = requestAnimationFrame(drawLoop)
      }
    }

    drawLoop()
    return () => {
      disposed = true
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [renderConfig, assets, assetVersion, fontsReadyTick])

  const handleStingerCutPoint = useCallback(() => {
    if (pendingConfigRef.current) {
      setRenderConfig(pendingConfigRef.current)
      pendingConfigRef.current = null
    }
  }, [])

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-transparent flex items-center justify-center select-none">
      <style>{`
        html,
        body {
          background: transparent !important;
          margin: 0;
          padding: 0;
          overflow: hidden;
        }
      `}</style>

      <canvas
        ref={canvasRef}
        className="w-full h-full object-contain block"
        style={{ background: 'transparent' }}
      />

      <DynamicStingerOverlay
        activeKey={stingerPlayKey}
        config={renderConfig}
        aspectRatio={renderConfig.aspectRatio || '16:9'}
        onCutPoint={handleStingerCutPoint}
      />

      {showLowResHint && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-slate-950/90 border border-amber-400/50 text-amber-200 text-xs font-semibold shadow-xl pointer-events-none">
          Tips OBS: atur ukuran Browser Source menjadi{' '}
          {renderConfig.aspectRatio === '9:16' ? '1080 × 1920' : '1920 × 1080'} agar sangat tajam.
        </div>
      )}
    </div>
  )
}
