# Plan: Internet Speed Test web app → GitHub → Vercel

_Fetched from the "Session ID verification" session on 2026-12-05 (originally written in a cloud session at `/home/user/speedtest`; this project now lives at `~/Work/Web/NextJs/speedtest`)._

## Context
User wants their own internet speed test site, deployed on Vercel. Chosen deploy path: push code to a GitHub repo, user imports it in Vercel (auto-deploy on push). Features chosen: download / upload / ping + jitter with live gauge, IP & ISP/location info, local test history with chart, share result.

## Stack
Next.js (App Router, TypeScript) + Tailwind CSS. Measurement endpoints are Vercel serverless route handlers on the same origin, so no third-party speed service is needed. No database (history lives in localStorage).

## Files
- `app/api/ping/route.ts` — tiny `GET` returning 204 with `Cache-Control: no-store`; client times ~10 round trips → ping (median) and jitter (mean abs diff).
- `app/api/download/route.ts` — `GET ?bytes=N` streams N random-ish bytes (capped ~25 MB per request, reused pre-generated buffer chunk, `no-store`, `Content-Encoding: identity`).
- `app/api/upload/route.ts` — `POST` reads and discards the body, returns byte count (`no-store`). Keep bodies ≤ ~4 MB per request (Vercel function body limit 4.5 MB) and send several in parallel.
- `app/api/info/route.ts` — returns IP (`x-forwarded-for`), city/country/region from Vercel geo headers (`x-vercel-ip-city`, `-country`, `-country-region`). ISP: optional lookup via free `ipapi.co/<ip>/json` server-side with graceful fallback to "Unknown".
- `lib/speedtest.ts` — client engine: warm-up, then parallel streams (4 for download, 3 for upload) for a fixed ~10 s window, using `fetch` reader / `XMLHttpRequest.upload.onprogress` to sample bytes every 200 ms; reports live Mbps via callback; final = average over the window after discarding the first ~20%.
- `components/Gauge.tsx` — animated SVG speedometer (0–1000 Mbps log-ish scale).
- `components/ResultCards.tsx` — Download / Upload / Ping / Jitter tiles.
- `components/InfoBar.tsx` — IP, location, ISP.
- `components/History.tsx` — last 20 results from localStorage, small inline SVG line chart + table, clear button.
- `components/ShareButton.tsx` — uses `navigator.share` when available, else copies text summary ("⬇ 120 Mbps ⬆ 35 Mbps • ping 12 ms — <site url>") to clipboard.
- `app/page.tsx`, `app/layout.tsx`, `app/globals.css` — single page, dark theme, responsive, big "GO" start button, phase labels (Ping → Download → Upload → Done), cancel button.
- `vercel.json` — not strictly needed; add only `"regions"` if useful. `README.md` with deploy steps.

## GitHub & Vercel steps
1. User creates an empty GitHub repo (e.g. `speedtest`), then the code is committed and pushed to `main`.
2. User goes to vercel.com → Add New → Project → import the repo → Deploy (framework auto-detected as Next.js, no env vars needed). Every later push auto-redeploys.

## Verification
- `npm run build` passes (type check + lint).
- `npm run start`, then Playwright headless: open page, click GO, wait for "Done", assert download/upload/ping values are non-zero numbers, history shows 1 entry after reload, share button copies text. Screenshot for the user.
- `curl` the API routes: `/api/ping` 204, `/api/download?bytes=1000000` returns 1,000,000 bytes, `/api/upload` echoes size, `/api/info` returns JSON.
- Note: speeds measured locally are not representative; real numbers come from the Vercel deployment.
