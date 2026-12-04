# SANS E-Sport & Sports Broadcast Studio

Studio overlay siaran turnamen (OBS Browser Source + Cockpit Operator + Remote Kontrol HP) yang dapat dikustomisasi penuh: logo event, tema warna, daftar tim & maskot, 7 mode overlay (`Scoreboard In-Game`, `Dual Match`, `Matchup / VS`, `Half Time`, `Full Time`, `Caster & Draft Frame`, `Skema Bracket`), stinger transisi WebM/prosedural, serta ekspor PNG hingga 4K.

Live demo: https://sans-esport.ihsanelfikrie134.workers.dev/

## Fitur Utama & Rute

- `/` atau `/tools/esport-broadcast` — **Cockpit Operator**: kontrol skor, preset cabang (`PES / Bola`, `MLBB`, `Futsal`, `Custom`), kustomisasi brand/tema, bracket 8 tim, dan preview kanvas 16:9 / 9:16.
- `/tools/esport-broadcast/live/:roomId` — **OBS Live Overlay**: layar transparan siap tempel ke *OBS Browser Source* tanpa chroma key (`1920x1080` atau `1080x1920`).
- `/tools/esport-broadcast/remote/:roomId` — **Mobile Remote**: antarmuka kontrol ringan di HP (QR code dari Cockpit, WakeLock aktif, kontrol skor, penalti, flow babak, stinger, dan zoom bracket).
- `/api/esport-broadcast/:roomId` — **Realtime Room Sync API**: dijalankan oleh Cloudflare Worker + SQLite-backed Durable Object (`EsportRoomDO`) sebagai fallback & persistensi lintas perangkat bersama PeerJS P2P.

## Menjalankan Secara Lokal

### 1. Instalasi Dependensi

```bash
npm install
```

### 2. Mode Frontend Saja (Vite Dev)

```bash
npm run dev
```

Buka `http://localhost:5173`. Cocok untuk mengembangkan UI; sinkronisasi antar-tab di browser yang sama berjalan via `BroadcastChannel`/`localStorage` dan PeerJS.

### 3. Full-Stack Lokal (Dengan Durable Object Sync API)

```bash
npm run build
npx wrangler dev
```

Perintah di atas menjalankan Vite bundle (`dist/`) beserta [worker.js](./worker.js) dan simulasi SQLite Durable Object lokal untuk endpoint `/api/esport-broadcast/:roomId`.

## Deploy ke Cloudflare Workers (Gratis + SQLite Durable Objects)

Project ini sudah dikonfigurasi di [wrangler.jsonc](./wrangler.jsonc) agar kompatibel dengan Workers Free Plan (termasuk SQLite Durable Objects via `new_sqlite_classes`).

```bash
npm run build
npx wrangler login
npx wrangler deploy
```

## Struktur Singkat

```text
├── index.html                  # Entry HTML & Google Fonts (Poppins, Barlow Condensed, Caveat)
├── public/
│   ├── fonts/                  # Font lokal (Anton, Cabinet Grotesk, Stack Sans Headline)
│   └── transitions/            # Video stinger WebM (landscape & portrait)
├── src/
│   ├── App.tsx                 # SPA router untuk Cockpit, /live/:roomId, dan /remote/:roomId
│   ├── components/             # Navbar, Footer, SansLogo
│   ├── esport-broadcast/       # Core studio, canvas renderer, bracket, live overlay, remote HP
│   └── shims/                  # Adaptor ringan routing/link untuk Vite SPA
├── worker.js                   # Cloudflare Worker + Durable Object (EsportRoomDO)
└── wrangler.jsonc              # Konfigurasi aset statis & SQLite Durable Object
```

## Kredit

Dibuat oleh **Muhammad Nur Ihsan** ([@Ihsanelfikrie_](https://instagram.com/Ihsanelfikrie_)) — SANS Design Studio.
