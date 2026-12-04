'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import gsap from 'gsap'
import SansLogo from './SansLogo'

interface NavbarProps {
  variant?: 'blue' | 'white'
}

export default function Navbar({}: NavbarProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isVisible, setIsVisible] = useState(true)
  const [lastScrollY, setLastScrollY] = useState(0)
  const pathname = usePathname()

  const navRef = useRef<HTMLDivElement>(null)
  const activeLinkRef = useRef<HTMLAnchorElement | null>(null)

  // GSAP moveBlob Function requested by User
  const moveBlob = useCallback((target: HTMLElement) => {
    if (!target || !navRef.current) return
    const rect = target.getBoundingClientRect()
    const navRect = navRef.current.getBoundingClientRect()

    gsap.to('.blob-indicator', {
      left: rect.left - navRect.left,
      width: rect.width,
      duration: 0.4,
      ease: 'power2.out',
    })
  }, [])

  // Sync blob on pathname change
  useEffect(() => {
    if (activeLinkRef.current) {
      moveBlob(activeLinkRef.current)
    }
  }, [pathname, moveBlob])

  // Handle window resize to re-align blob
  useEffect(() => {
    const handleResize = () => {
      if (activeLinkRef.current) {
        moveBlob(activeLinkRef.current)
      }
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [moveBlob])

  // GSAP Mobile Menu Icon Morph (Hamburger <-> X)
  useEffect(() => {
    const topLine = document.querySelector('.top-line')
    const midLine = document.querySelector('.mid-line')
    const bottomLine = document.querySelector('.bottom-line')

    if (!topLine || !midLine || !bottomLine) return

    if (isMobileMenuOpen) {
      // Morph Hamburger -> X
      gsap.to(topLine, {
        attr: { x1: 12, y1: 12, x2: 28, y2: 28 },
        duration: 0.3,
        ease: 'power2.out',
      })
      gsap.to(bottomLine, {
        attr: { x1: 12, y1: 28, x2: 28, y2: 12 },
        duration: 0.3,
        ease: 'power2.out',
      })
      gsap.to(midLine, { opacity: 0, duration: 0.2 })
    } else {
      // Morph X -> Hamburger
      gsap.to(topLine, {
        attr: { x1: 10, y1: 12, x2: 30, y2: 12 },
        duration: 0.3,
        ease: 'power2.out',
      })
      gsap.to(bottomLine, {
        attr: { x1: 10, y1: 28, x2: 30, y2: 28 },
        duration: 0.3,
        ease: 'power2.out',
      })
      gsap.to(midLine, { opacity: 1, duration: 0.25 })
    }
  }, [isMobileMenuOpen])

  // GSAP Mobile Drawer Pivot Point Expansion Animation (Silky Smooth, No Jitter)
  useEffect(() => {
    if (isMobileMenuOpen) {
      // 1. Mobile Drawer Card Smooth Entrance
      gsap.fromTo(
        '.mobile-drawer-card',
        {
          y: -12,
          opacity: 0,
          scale: 0.96,
          transformOrigin: 'top right',
        },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.28,
          ease: 'power3.out',
        }
      )

      // 2. Menu Items Sequential Reveal
      gsap.fromTo(
        '.mobile-drawer-item',
        { y: 8, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          stagger: 0.035,
          duration: 0.22,
          ease: 'power2.out',
          delay: 0.06,
        }
      )

      // 3. CTA Buttons Reveal
      gsap.fromTo(
        '.mobile-drawer-cta',
        { y: 8, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.22,
          delay: 0.16,
          ease: 'power2.out',
        }
      )
    }
  }, [isMobileMenuOpen])

  // Smooth Exit Helper without Jitter
  const handleCloseMobileMenu = (callback?: () => void) => {
    gsap.to('.mobile-drawer-card', {
      y: -8,
      opacity: 0,
      scale: 0.97,
      duration: 0.18,
      ease: 'power2.in',
      onComplete: () => {
        setIsMobileMenuOpen(false)
        if (callback) callback()
      },
    })
  }

  // Smart Auto-Hide Navbar on Scroll Down & Reveal on Scroll Up
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY
      if (currentScrollY > 80) {
        if (currentScrollY > lastScrollY && !isMobileMenuOpen) {
          setIsVisible(false)
        } else {
          setIsVisible(true)
        }
      } else {
        setIsVisible(true)
      }
      setLastScrollY(currentScrollY)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [lastScrollY, isMobileMenuOpen])

  const NAV_ITEMS = [
    {
      href: '/',
      label: 'Profile Ihsan',
      isActive: pathname === '/' || pathname === '/cv',
    },
    {
      href: '/portfolio',
      label: 'Portofolio',
      isActive: pathname === '/portfolio',
    },
    {
      href: '/modul',
      label: 'Modul & Aset',
      isActive: pathname === '/modul',
    },
    {
      href: '/tools',
      label: 'Tools',
      isActive: pathname.startsWith('/tools'),
    },
    {
      href: '/custom-desktop-mac',
      label: 'Desktop Mac',
      isActive: pathname === '/custom-desktop-mac',
    },
  ]

  return (
    <header
      className={`fixed top-3 sm:top-4 inset-x-0 z-50 w-full px-3 sm:px-6 max-w-6xl mx-auto pointer-events-auto transition-all duration-500 ease-in-out transform ${
        isVisible
          ? 'translate-y-0 opacity-100'
          : '-translate-y-28 opacity-0 pointer-events-none'
      }`}
    >
      <div className="bg-white/95 backdrop-blur-xl rounded-full px-4 sm:px-6 py-2.5 shadow-2xl border border-slate-200/80 flex items-center justify-between transition-all duration-300">
        
        {/* Left: Brand Logo */}
        <Link href="/" className="flex items-center gap-2.5 group flex-shrink-0 whitespace-nowrap">
          <SansLogo
            variant="blue"
            width={30}
            className="group-hover:scale-110 transition-transform duration-300 flex-shrink-0 sm:w-[36px]"
          />
          <div className="flex flex-col">
            <span className="font-black text-xs sm:text-sm tracking-tight uppercase text-[#111111] group-hover:text-[#120CD6] transition-colors duration-300 whitespace-nowrap">
              SANS DESIGN
            </span>
            <span className="hidden sm:inline-block text-[9px] font-bold text-slate-400 leading-none whitespace-nowrap">
              by Ihsanelfikrie
            </span>
          </div>
        </Link>

        {/* Center: GSAP Liquid Blob Nav Links (Desktop Only - Clean Text Only) */}
        <nav
          ref={navRef}
          onMouseLeave={() => {
            if (activeLinkRef.current) moveBlob(activeLinkRef.current)
          }}
          className="hidden lg:flex items-center gap-1 relative bg-slate-100/80 p-1 rounded-full border border-slate-200/60"
        >
          {/* GSAP Liquid Sliding Blob Indicator */}
          <div className="blob-indicator absolute top-1 bottom-1 rounded-full bg-[#120CD6] shadow-md shadow-blue-600/25 pointer-events-none transition-none z-0" />

          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              ref={(el) => {
                if (item.isActive) activeLinkRef.current = el
              }}
              onMouseEnter={(e) => moveBlob(e.currentTarget)}
              className={`relative z-10 flex items-center px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors duration-300 ${
                item.isActive ? 'text-white' : 'text-slate-700 hover:text-white'
              }`}
            >
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        {/* Right: Controls & CTA */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <Link
            href="/portfolio"
            className="hidden sm:flex bg-[#E5FD5F] text-[#111111] hover:bg-[#d6f542] font-black text-xs pl-3.5 pr-1 py-1 rounded-full items-center gap-1.5 shadow-sm transition-all duration-300 hover:scale-105 active:scale-95 whitespace-nowrap flex-shrink-0 group"
          >
            <span>Lihat Portofolio</span>
            <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#111111] text-white flex items-center justify-center flex-shrink-0 group-hover:translate-x-0.5 transition-transform duration-300">
              <ArrowRight className="w-3 h-3 text-white" />
            </div>
          </Link>

          {/* Mobile Hamburger / X Morph Toggle Button */}
          <button
            type="button"
            onClick={() => {
              if (isMobileMenuOpen) {
                handleCloseMobileMenu()
              } else {
                setIsMobileMenuOpen(true)
              }
            }}
            aria-label="Buka Menu Navigasi Mobile"
            className="lg:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#120CD6] text-white font-bold text-xs shadow-md hover:bg-blue-700 transition-colors duration-300 active:scale-95"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 40 40"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
              className="flex-shrink-0"
            >
              <line className="top-line" x1="10" y1="12" x2="30" y2="12" />
              <line className="mid-line" x1="10" y1="20" x2="30" y2="20" />
              <line className="bottom-line" x1="10" y1="28" x2="30" y2="28" />
            </svg>
            <span className="text-[11px] font-bold uppercase tracking-wider">
              {isMobileMenuOpen ? 'Tutup' : 'Menu'}
            </span>
          </button>
        </div>

      </div>

      {/* Mobile Drawer with GSAP Stagger Entrance & Smooth Exit */}
      {isMobileMenuOpen && (
        <div className="mobile-drawer-card lg:hidden mt-2 bg-white/95 backdrop-blur-xl rounded-3xl p-5 shadow-2xl border border-slate-200/80 text-[#111111] will-change-transform">
          <div className="space-y-4">
            <div className="space-y-1">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`mobile-drawer-item flex items-center justify-between p-3.5 rounded-2xl font-bold text-sm transition-colors duration-150 ${
                    item.isActive
                      ? 'bg-[#120CD6] text-white shadow-md'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>

            <div className="mobile-drawer-cta pt-3 border-t border-slate-200 flex flex-col gap-2">
              <Link
                href="/portfolio"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center justify-center gap-2 p-3 rounded-2xl bg-[#E5FD5F] text-[#111111] font-black text-xs shadow-md active:scale-95 transition-transform"
              >
                <span>Lihat Portofolio</span>
                <ArrowRight className="w-4 h-4 text-[#111111]" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
