import { DurableObject } from 'cloudflare:workers'

const COMMAND_TTL_MS = 8000

function sanitizeRoomId(raw) {
  return (raw || 'LIVE1').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'LIVE1'
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  })
}

export class EsportRoomDO extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.state = null
    this.pendingCommand = null
    this.hostLastSeen = 0
    this.remoteLastSeen = 0
    this.obsLastSeen = 0

    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(
        'CREATE TABLE IF NOT EXISTS room_state (id INTEGER PRIMARY KEY CHECK (id = 1), state_json TEXT, pending_json TEXT)'
      )
      const rows = this.ctx.storage.sql
        .exec('SELECT state_json, pending_json FROM room_state WHERE id = 1')
        .toArray()
      if (rows.length > 0) {
        this.state = rows[0].state_json ? JSON.parse(rows[0].state_json) : null
        this.pendingCommand = rows[0].pending_json ? JSON.parse(rows[0].pending_json) : null
      }
    })
  }

  persist() {
    this.ctx.storage.sql.exec(
      'INSERT OR REPLACE INTO room_state (id, state_json, pending_json) VALUES (1, ?, ?)',
      this.state ? JSON.stringify(this.state) : null,
      this.pendingCommand ? JSON.stringify(this.pendingCommand) : null
    )
  }

  presenceFlags(now) {
    return {
      hostConnected: Boolean(now - (this.hostLastSeen || 0) < 15000),
      remoteConnected: Boolean(now - (this.remoteLastSeen || 0) < 15000),
      obsConnected: Boolean(now - (this.obsLastSeen || 0) < 15000),
    }
  }

  async fetch(request) {
    const url = new URL(request.url)
    const parts = url.pathname.split('/').filter(Boolean)
    const key = sanitizeRoomId(parts[parts.length - 1] || 'LIVE1')
    const now = Date.now()

    if (request.method === 'GET') {
      const validCommand =
        this.pendingCommand && now - this.pendingCommand.timestamp < COMMAND_TTL_MS
          ? this.pendingCommand
          : null

      return jsonResponse({
        roomId: key,
        found: Boolean(this.state),
        state: this.state ?? null,
        ...this.presenceFlags(now),
        pendingCommand: validCommand,
        serverTime: now,
      })
    }

    if (request.method === 'POST') {
      let body = {}
      try {
        body = await request.json()
      } catch {
        body = {}
      }

      if (body?.type === 'remote-hello' || body?.type === 'remote-heartbeat') {
        this.remoteLastSeen = now
        return jsonResponse({
          ok: true,
          roomId: key,
          state: this.state,
          ...this.presenceFlags(now),
          serverTime: now,
        })
      }

      if (body?.type === 'host-hello' || body?.type === 'host-heartbeat') {
        this.hostLastSeen = now
        return jsonResponse({
          ok: true,
          roomId: key,
          state: this.state,
          ...this.presenceFlags(now),
          serverTime: now,
        })
      }

      if (body?.type === 'obs-ready' || body?.type === 'obs-heartbeat') {
        this.obsLastSeen = now
        return jsonResponse({
          ok: true,
          roomId: key,
          state: this.state,
          ...this.presenceFlags(now),
          serverTime: now,
        })
      }

      if (body?.type === 'remote-command' && body?.command) {
        this.remoteLastSeen = now
        const cmd = body.command
        if (cmd.command === 'switch-preset' && cmd.preset) {
          this.pendingCommand = {
            id: cmd.id || `${now}-${Math.random().toString(36).slice(2, 7)}`,
            command: 'switch-preset',
            preset: cmd.preset,
            reset: Boolean(cmd.reset),
            senderId: cmd.senderId,
            timestamp: now,
          }
          this.persist()
        }
        return jsonResponse({
          ok: true,
          roomId: key,
          state: this.state,
          ...this.presenceFlags(now),
          pendingCommand: this.pendingCommand,
          serverTime: now,
        })
      }

      if (body?.type === 'ack-command' && this.pendingCommand?.id === body.id) {
        this.hostLastSeen = now
        this.pendingCommand = null
        this.persist()
        return jsonResponse({
          ok: true,
          roomId: key,
          ...this.presenceFlags(now),
          serverTime: now,
        })
      }

      if (body?.client === 'mobile-remote') {
        this.remoteLastSeen = now
      } else if (body?.client === 'desktop-host') {
        this.hostLastSeen = now
      }

      const prev = this.state
      const incoming = body?.state ? body.state : body || {}
      const incomingSeq = typeof incoming.seq === 'number' ? incoming.seq : 0
      const incomingTs = typeof incoming.updatedAt === 'number' ? incoming.updatedAt : 0

      if (
        prev &&
        incomingSeq > 0 &&
        (prev.seq ?? 0) > incomingSeq &&
        incomingTs <= (prev.updatedAt ?? 0) + 15000
      ) {
        return jsonResponse({
          ok: true,
          roomId: key,
          state: prev,
          ignoredStale: true,
          ...this.presenceFlags(now),
          serverTime: now,
        })
      }

      const base = prev ?? { seq: 1, updatedAt: 0 }
      const next = {
        ...base,
        ...incoming,
        seq: Math.max((base.seq ?? 0) + 1, incomingSeq),
        updatedAt: Math.max(now, incomingTs, (base.updatedAt ?? 0) + 1),
      }

      this.state = next
      this.persist()

      return jsonResponse({
        ok: true,
        roomId: key,
        state: next,
        ...this.presenceFlags(now),
        serverTime: now,
      })
    }

    return jsonResponse({ error: 'Method not allowed' }, 405)
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/esport-broadcast/')) {
      const parts = url.pathname.split('/').filter(Boolean)
      const roomKey = sanitizeRoomId(parts[2] || 'LIVE1')
      const id = env.ESPORT_ROOMS.idFromName(roomKey)
      const stub = env.ESPORT_ROOMS.get(id)
      return stub.fetch(request)
    }
    return env.ASSETS.fetch(request)
  },
}
