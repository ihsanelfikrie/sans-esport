import React from 'react'
import { navigateTo } from './next-navigation'

interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string
  children: React.ReactNode
}

function resolveHref(href: string): { url: string; internal: boolean } {
  if (href === '/' || href.startsWith('/tools/esport-broadcast')) {
    return { url: href, internal: true }
  }
  if (href.startsWith('/')) {
    return { url: `https://sans-design.vercel.app${href}`, internal: false }
  }
  return { url: href, internal: false }
}

const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { href, onClick, children, ...rest },
  ref
) {
  const { url, internal } = resolveHref(href)

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented) return
    if (internal && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault()
      navigateTo(url)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <a ref={ref} href={url} onClick={handleClick} {...rest}>
      {children}
    </a>
  )
})

export default Link
