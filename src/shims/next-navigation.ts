import { useEffect, useState, useCallback, useMemo } from 'react'

function emitNav() {
  window.dispatchEvent(new Event('sans-nav'))
}

export function navigateTo(url: string, replace = false) {
  if (url.startsWith('http://') || url.startsWith('https://')) {
    window.location.href = url
    return
  }
  if (replace) {
    window.history.replaceState({}, '', url)
  } else {
    window.history.pushState({}, '', url)
  }
  emitNav()
}

export function useLocationSync() {
  const [loc, setLoc] = useState(() => ({
    pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
    search: typeof window !== 'undefined' ? window.location.search : '',
  }))

  useEffect(() => {
    const sync = () => {
      setLoc({
        pathname: window.location.pathname,
        search: window.location.search,
      })
    }
    window.addEventListener('popstate', sync)
    window.addEventListener('sans-nav', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('sans-nav', sync)
    }
  }, [])

  return loc
}

export function usePathname(): string {
  return useLocationSync().pathname
}

export function useSearchParams(): URLSearchParams {
  const { search } = useLocationSync()
  return useMemo(() => new URLSearchParams(search), [search])
}

export function useRouter() {
  const push = useCallback((url: string) => navigateTo(url, false), [])
  const replace = useCallback((url: string) => navigateTo(url, true), [])
  const back = useCallback(() => window.history.back(), [])
  return useMemo(() => ({ push, replace, back }), [push, replace, back])
}
