import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    'process.env.NEXT_PUBLIC_SUPABASE_URL': JSON.stringify(''),
    'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': JSON.stringify(''),
  },
  resolve: {
    alias: {
      'next/link': path.resolve(__dirname, 'src/shims/next-link.tsx'),
      'next/navigation': path.resolve(__dirname, 'src/shims/next-navigation.ts'),
      '@/lib/supabase/client': path.resolve(__dirname, 'src/shims/supabase-client.ts'),
      '@/components': path.resolve(__dirname, 'src/components'),
      '@/app/tools/esport-broadcast': path.resolve(__dirname, 'src/esport-broadcast'),
    },
  },
})
