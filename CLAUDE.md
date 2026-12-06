# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

An internet speed test site (download, upload, ping and jitter), meant to deploy on Vercel. The original spec is in `PLAN.md`; deploy steps are in `README.md`.

## Commands

```bash
npm run dev     # dev server on http://localhost:3000 (Turbopack)
npm run build   # production build (also type-checks)
npm run start   # serve the production build
npm run lint    # ESLint (flat config, eslint-config-next core-web-vitals + typescript)
```

No test runner is configured. To check the API routes, run `npm run build && npm run start`, then curl `/api/ping` (expect 204), `/api/download?bytes=1000000` (expect exactly 1,000,000 bytes), `POST /api/upload` (echoes `{"bytes": N}`) and `/api/info` (JSON). Speeds measured on localhost come out in the thousands of Mbps and mean nothing; real numbers only come from a deployment.

## Architecture

Everything is measured against the site's own route handlers: there is no third-party speed service and no database.

- **`lib/speedtest.ts`** is the client engine, and `runSpeedTest` runs three phases:
  - **Ping:** three warm-up `GET /api/ping` requests (they absorb connection setup and function cold starts), then 10 timed round trips. Ping is the median; jitter is the mean absolute difference between consecutive round trips. Each ping is capped at 5 s and the whole phase at 15 s. Lost pings are skipped, and the test fails with a clear message only if none returned. On lossy connections a request can go unanswered forever, so every network wait in the engine needs a time limit. The throughput phases are already bounded by their 10 s abort.
  - **Download and upload:** `measureThroughput` runs N parallel workers (4 download, 3 upload) for a fixed 10 s, adding received or sent bytes to a shared counter that is sampled every 200 ms.
    - The gauge shows the speed over the last 1 s.
    - The final figure is the average after discarding the first 20% of the phase (TCP ramp-up).
    - Download workers stream the `fetch` body reader; upload workers use `XMLHttpRequest.upload.onprogress`, because `fetch` has no upload progress.
- **Upload bodies are capped at 4 MB per request** (`UPLOAD_REQUEST_BYTES`), because Vercel functions reject request bodies over 4.5 MB. Throughput comes from parallel requests, not larger ones.
- **`/api/download`** streams fresh random 64 KB chunks up to `?bytes=`, capped at 25 MB. **Never reuse a chunk:** Vercel's CDN Brotli-compresses the response regardless of the `Content-Encoding` we set, and Brotli's large window found a repeated chunk, shrinking the body ~30× while the browser counted decoded bytes, so download read ~30× too high. Local `next start` uses gzip (32 KB window), which hides this; check compressibility with Brotli, not locally observed speeds.
- **Region:** `vercel.json` pins functions to `fra1` (the closest Vercel region for users in the Middle East). The default `iad1` added a Frankfurt-to-Washington hop to every request. `/api/info` returns `VERCEL_REGION` as `server`, shown as "Test server" in the UI.
- **`/api/info`** reads the IP from `x-forwarded-for` and the location from Vercel's `x-vercel-ip-*` headers, which are absent locally. It looks up the ISP server-side at `ipapi.co`, with a 2.5 s timeout and a fallback to "Unknown" for private or local IPs.
- **History** lives in localStorage only (`lib/history.ts`, key `speedtest:history`, newest first, last 20). `components/SpeedTest.tsx` reads it with `useSyncExternalStore`, and the server snapshot is `"[]"`, so there's no hydration mismatch and no `setState` in an effect. Writes dispatch a window event so subscribers update.
- `components/SpeedTest.tsx` is the one stateful client component: it holds the phase state machine and the `AbortController` behind Cancel. `app/page.tsx` is a static server component that renders it.

## Next.js 16.5 specifics (Cache Components is on)

- `next.config.ts` sets `cacheComponents: true` and `partialPrefetching: true`. Read `node_modules/next/dist/docs/` before using Next APIs (see `AGENTS.md`). Route segment configs such as `export const dynamic`, `revalidate` and `runtime` are **not supported**.
- **A `GET` route handler that reads no runtime data is prerendered at build time.** That's why `/api/ping` calls `await connection()` (from `next/server`). `/api/download` stays dynamic because it reads `request.url`, and `/api/info` because it calls `headers()`. After `next build`, all four `/api/*` routes must show as `ƒ` (Dynamic); a `○` there means a measurement route is being served from a static file.
- All API responses send `Cache-Control: no-store`, and the client adds a cache-busting `?r=` query to every measurement request.
- Tailwind v4 is loaded through a Turbopack loader rule (`@tailwindcss/turbopack` on `*.css`), not PostCSS. Design tokens (surfaces, text, per-measurement series colours, accent) are in the `@theme` block of `app/globals.css`, and the site is dark-only. Use v4 class names, e.g. `bg-linear-to-*` rather than `bg-gradient-to-*`.
- `app/layout.tsx` uses the generated global `LayoutProps<"/">` type, so it needs one `dev` or `build` run before the types exist.
- Path alias `@/*` maps to the repository root.
