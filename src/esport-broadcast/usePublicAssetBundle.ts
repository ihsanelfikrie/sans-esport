'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { PublicBroadcastConfig } from './types'
import { PublicAssetBundle } from './canvasPrimitives'

export function usePublicAssetBundle(config: PublicBroadcastConfig): {
  assets: PublicAssetBundle
  assetVersion: number
} {
  const cacheRef = useRef<Map<string, HTMLImageElement>>(new Map())
  const loadingRef = useRef<Set<string>>(new Set())
  const [assetVersion, setAssetVersion] = useState(0)

  const urlsToLoad = useMemo(() => {
    const urls = new Set<string>()
    if (config.headerLogoUrl?.trim()) urls.add(config.headerLogoUrl.trim())
    if (config.eventLogoUrl?.trim()) urls.add(config.eventLogoUrl.trim())
    for (const tm of config.teams || []) {
      if (tm.logoUrl?.trim()) urls.add(tm.logoUrl.trim())
    }
    return Array.from(urls)
  }, [config.headerLogoUrl, config.eventLogoUrl, config.teams])

  useEffect(() => {
    let active = true
    for (const url of urlsToLoad) {
      if (cacheRef.current.has(url) || loadingRef.current.has(url)) continue
      loadingRef.current.add(url)
      const img = new Image()
      if (!url.startsWith('data:')) {
        img.crossOrigin = 'anonymous'
      }
      img.onload = () => {
        loadingRef.current.delete(url)
        cacheRef.current.set(url, img)
        if (active) setAssetVersion((v) => v + 1)
      }
      img.onerror = () => {
        loadingRef.current.delete(url)
      }
      img.src = url
    }
    return () => {
      active = false
    }
  }, [urlsToLoad])

  const assets = useMemo<PublicAssetBundle>(() => {
    const teamLogos: Record<string, HTMLImageElement | null> = {}
    for (const tm of config.teams || []) {
      teamLogos[tm.id] = tm.logoUrl?.trim()
        ? cacheRef.current.get(tm.logoUrl.trim()) || null
        : null
    }
    return {
      headerLogo: config.headerLogoUrl?.trim()
        ? cacheRef.current.get(config.headerLogoUrl.trim()) || null
        : null,
      eventLogo: config.eventLogoUrl?.trim()
        ? cacheRef.current.get(config.eventLogoUrl.trim()) || null
        : null,
      teamLogos,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.headerLogoUrl, config.eventLogoUrl, config.teams, assetVersion])

  return { assets, assetVersion }
}
