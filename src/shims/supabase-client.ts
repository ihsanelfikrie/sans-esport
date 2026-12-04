// Stub Supabase browser client (esport-broadcast checks hasValidSupabaseConfig() first)
export interface SupabaseBroadcastPayload {
  payload?: {
    state?: unknown
  }
}

export interface SupabaseChannelStub {
  on: (
    eventType: string,
    filter: Record<string, unknown>,
    callback: (msg: SupabaseBroadcastPayload) => void
  ) => SupabaseChannelStub
  subscribe: (callback?: (status: string) => void) => SupabaseChannelStub
  send: (payload: Record<string, unknown>) => Promise<Record<string, unknown>>
}

export function createClient() {
  return {
    channel: (_name: string): SupabaseChannelStub => {
      const ch: SupabaseChannelStub = {
        on: () => ch,
        subscribe: () => ch,
        send: async () => ({}),
      }
      return ch
    },
    removeChannel: async (_channel: unknown) => ({}),
  }
}
