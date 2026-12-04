'use client'

import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Mail, Phone, MapPin } from 'lucide-react'
import SansLogo from './SansLogo'

interface FooterProps {
  variant?: 'blue' | 'white'
}

export default function Footer({}: FooterProps) {
  return (
    <footer className="relative w-full mt-16 sm:mt-24 pt-10 sm:pt-20 pb-10 sm:pb-8 px-4 sm:px-8 lg:px-12 bg-[#090673] text-white rounded-t-[2rem] sm:rounded-t-[3.5rem] lg:rounded-t-[4.5rem] border-t-2 border-white/20 overflow-visible shadow-2xl">
      
      {/* ═══ 1. TOP CENTER FLOATING PURE SANS LOGO ═════════════════════ */}
      <div className="absolute -top-6 sm:-top-11 lg:-top-14 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center pointer-events-auto">
        <Link
          href="/"
          className="inline-block transition-transform duration-300 hover:scale-110 active:scale-95 drop-shadow-[0_8px_16px_rgba(0,0,0,0.6)]"
          title="SANS Design Studio"
        >
          <SansLogo variant="white" width={100} className="w-12 sm:w-22 lg:w-28 h-auto" />
        </Link>
      </div>

      <div className="max-w-5xl mx-auto relative z-10">

        {/* ═══ 2. CENTER HEADLINE, TAGLINE & SLEEK DUAL PILL BUTTONS ═════ */}
        <div className="text-center max-w-xl mx-auto space-y-1.5 mb-7 sm:mb-12 pt-1 sm:pt-2">
          <h2 className="text-xl xs:text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white uppercase leading-tight">
            SANS DESIGN STUDIO
          </h2>

          <p className="font-caveat text-sm xs:text-base sm:text-2xl text-[#E5FD5F] font-bold tracking-normal">
            Creative Visual, Motion & AI Ecosystem by Ihsanelfikrie
          </p>

          {/* Sleek Side-by-Side Pill CTA Buttons on All Screens */}
          <div className="flex flex-row items-center justify-center gap-2 sm:gap-3 pt-2.5">
            <Link
              href="/portfolio"
              className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-6 py-2 sm:py-3 rounded-full bg-[#E5FD5F] text-[#111111] hover:bg-[#d8f048] font-black text-[11px] sm:text-xs uppercase tracking-wider shadow-md transition-all active:scale-95 border-2 border-[#111111]"
            >
              <span>Portofolio</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#111111]" />
            </Link>

            <a
              href="https://wa.me/6285822713356"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-6 py-2 sm:py-3 rounded-full bg-[#F908E0] text-white hover:bg-[#e007ca] font-black text-[11px] sm:text-xs uppercase tracking-wider shadow-md transition-all active:scale-95 border-2 border-white/40"
            >
              <span>Hubungi Ihsan</span>
              <ArrowRight className="w-3.5 h-3.5 text-white" />
            </a>
          </div>
        </div>

        {/* ═══ 3. BALANCED 2-COL MOBILE / 3-COL DESKTOP EDITORIAL GRID ═══ */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-6 sm:gap-8 pb-7 border-b border-white/10 text-left text-xs">
          
          {/* Column 1: Kontak */}
          <div className="space-y-1.5 col-span-1">
            <p className="font-black uppercase tracking-wider text-[#E5FD5F] text-[11px] sm:text-xs">
              Kontak
            </p>
            <p className="font-bold text-white text-xs sm:text-sm">Muhammad Nur Ihsan</p>
            <p className="text-blue-100/90 flex items-center gap-1 text-[11px] sm:text-xs">
              <MapPin className="w-3 h-3 text-[#E5FD5F] flex-shrink-0" />
              <span>Banjarbaru, Indonesia</span>
            </p>
            <div className="pt-0.5 space-y-1 text-blue-100 text-[11px] sm:text-xs">
              <a
                href="mailto:ihsanelfikrie134@gmail.com"
                className="flex items-center gap-1 hover:text-[#E5FD5F] transition-colors truncate"
              >
                <Mail className="w-3 h-3 text-[#E5FD5F] flex-shrink-0" />
                <span className="truncate">ihsanelfikrie134@gmail.com</span>
              </a>
              <a
                href="https://wa.me/6285822713356"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 hover:text-[#E5FD5F] transition-colors font-semibold"
              >
                <Phone className="w-3 h-3 text-[#E5FD5F] flex-shrink-0" />
                <span>+62 858-2271-3356</span>
              </a>
            </div>
          </div>

          {/* Column 2: Sosial Media */}
          <div className="space-y-1.5 col-span-1">
            <p className="font-black uppercase tracking-wider text-[#F908E0] text-[11px] sm:text-xs">
              Sosial Media
            </p>
            <div className="flex flex-col gap-1 font-bold text-blue-100 text-[11px] sm:text-xs">
              <a
                href="https://instagram.com/Ihsanelfikrie_"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between sm:justify-start gap-1 hover:text-[#E5FD5F] transition-colors"
              >
                <span>Instagram</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#F908E0]" />
              </a>

              <a
                href="https://github.com/ihsanelfikrie"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between sm:justify-start gap-1 hover:text-[#E5FD5F] transition-colors"
              >
                <span>GitHub</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#E5FD5F]" />
              </a>

              <a
                href="https://linkedin.com/in/ihsanelfikrie"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between sm:justify-start gap-1 hover:text-[#E5FD5F] transition-colors"
              >
                <span>LinkedIn</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#38BDF8]" />
              </a>
            </div>
          </div>

          {/* Column 3: Navigasi Cepat */}
          <div className="space-y-1.5 col-span-2 sm:col-span-1 pt-2 sm:pt-0 border-t border-white/10 sm:border-0">
            <p className="font-black uppercase tracking-wider text-white text-[11px] sm:text-xs">
              Navigasi Cepat
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-2 gap-x-3 gap-y-1 font-semibold text-blue-100 text-[11px] sm:text-xs">
              <Link href="/cv" className="hover:text-[#E5FD5F] transition-colors">
                Curriculum Vitae
              </Link>
              <Link href="/portfolio" className="hover:text-[#E5FD5F] transition-colors">
                Portofolio Desain
              </Link>
              <Link href="/modul" className="hover:text-[#E5FD5F] transition-colors">
                Kumpulan Prompt
              </Link>
              <Link href="/modul" className="hover:text-[#E5FD5F] transition-colors">
                Modul PPT & Aset
              </Link>
              <Link href="/tools" className="hover:text-[#E5FD5F] transition-colors">
                SANS Tools
              </Link>
              <Link href="/login" className="hover:text-[#E5FD5F] transition-colors">
                Masuk Akun
              </Link>
            </div>
          </div>

        </div>

        {/* ═══ 4. SIMPLE BOTTOM COPYRIGHT ════════════════════════════════ */}
        <div className="pt-4 text-center text-[10px] sm:text-xs text-blue-200/70 font-medium">
          <p>
            © 2026{' '}
            <strong className="text-white font-bold">SANS Design Studio</strong> by Muhammad Nur Ihsan. All rights reserved.
          </p>
        </div>

      </div>
    </footer>
  )
}
