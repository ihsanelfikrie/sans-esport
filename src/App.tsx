import { useEffect } from 'react'
import { useLocationSync } from './shims/next-navigation'
import PublicBroadcastCockpitClient from './esport-broadcast/_page'
import PublicBroadcastLiveClient from './esport-broadcast/live/[roomId]/_page'
import PublicRemoteControlClient from './esport-broadcast/remote/[roomId]/_page'

export default function App() {
  const { pathname } = useLocationSync()

  const liveMatch = pathname.match(/^\/tools\/esport-broadcast\/live\/([^/?#]+)\/?$/i)
  const remoteMatch = pathname.match(/^\/tools\/esport-broadcast\/remote\/([^/?#]+)\/?$/i)

  useEffect(() => {
    if (liveMatch) {
      document.title = `OBS Live Overlay (${decodeURIComponent(liveMatch[1])}) — SANS Broadcast`
      document.body.style.backgroundColor = 'transparent'
    } else if (remoteMatch) {
      document.title = `Remote HP (${decodeURIComponent(remoteMatch[1])}) — SANS Broadcast`
      document.body.style.backgroundColor = '#F5F5F5'
    } else {
      document.title = 'Public Esport & Sports Broadcast Studio — SANS Design'
      document.body.style.backgroundColor = '#120CD6'
    }
  }, [liveMatch, remoteMatch])

  if (liveMatch) {
    return <PublicBroadcastLiveClient roomId={decodeURIComponent(liveMatch[1])} />
  }

  if (remoteMatch) {
    return <PublicRemoteControlClient roomId={decodeURIComponent(remoteMatch[1])} />
  }

  return <PublicBroadcastCockpitClient />
}
