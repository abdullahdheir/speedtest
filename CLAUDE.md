# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

An internet speed test site (download, upload, ping and jitter) on Vercel. Measurements run against Cloudflare's edge via `@cloudflare/speedtest`. The original spec is in `PLAN.md`; deploy steps are in `README.md`.

## Commands

```bash
npm run dev     # dev server on http://localhost:3000 (Turbopack)
npm run build   # production build (also type-checks)
npm run start   # serve the production build
npm run lint    # ESLint (flat config, eslint-config-next core-web-vitals + typescript)
```

No test runner is configured. Measurements go to Cloudflare, so a local `npm run start` gives real numbers for your connection. The only API route is `/api/info` (curl it for JSON).

## Architecture

- **`lib/speedtest.ts`** wraps Cloudflare's `@cloudflare/speedtest` engine (MIT). It measures against the nearest Cloudflare data centre (`speed.cloudflare.com/__down` and `/__up`, which allow CORS from any origin). The site no longer serves measurement traffic itself.
  - **Import:** the module is browser-only, so `runSpeedTest` loads it with a dynamic `import()`. Keep it out of server components and module scope.
  - **`MEASUREMENTS`** orders the phases latency → all downloads → all uploads, because the UI's step bar assumes that order. Cloudflare's default interleaves the directions. Each direction stops ramping once a request takes ≥ 1 s (`bandwidthFinishRequestDuration`), so the set that first crosses 1 s should have a small `count`, or slow lines spend minutes in it. The sets are sized for about 10 s per direction at ~1 Mbps.
  - **Results:** bandwidth is the 90th percentile of per-request samples; latency is the median of 20 idle requests.
  - **Config:**
    - `logAimApiUrl: null`, so visitors' results aren't posted to Cloudflare.
    - Loaded-latency probes are off, because they compete for bandwidth on slow lines.
    - `abortRequestDuration` (20 s) and `abortTestDuration` (90 s) bound every wait. On lossy connections requests can go unanswered forever, so keep time limits on everything.
  - **Callbacks:** `onPhaseChange` drives the step bar, and `onResultsChange` gives the latest per-request speed for the gauge. Progress is completed requests ÷ planned requests in that direction; the bar jumps to full when the engine stops ramping early.
  - **`getTestServer`** parses `colo=` from `speed.cloudflare.com/cdn-cgi/trace` to name the serving data centre (browsers do not receive the `cf-meta-colo` header that curl sees). The UI shows only the code, never the provider name: by the owner's choice, the site does not mention Cloudflare anywhere user-facing (page text or README).
- **Removed routes:** the old self-hosted routes (`/api/ping`, `/api/download`, `/api/upload`) were removed. Their lessons apply if you ever self-host measurements on Vercel again:
  - **Compression:** Vercel's CDN Brotli-compresses responses regardless of `Content-Encoding`, so download payloads must be fresh random bytes, never a repeated chunk (that inflated download speed about 30×).
  - **Limits:** request bodies are limited to 4.5 MB.
  - **Region:** the default function region is `iad1`.
- **`/api/info`** reads the IP from `x-forwarded-for` and the location from Vercel's `x-vercel-ip-*` headers, which are absent locally. It looks up the ISP server-side at `ipapi.co`, with a 2.5 s timeout and a fallback to "Unknown" for private or local IPs. `vercel.json` pins functions to `fra1`, which is near the main users.
- **History** lives in localStorage only (`lib/history.ts`, key `speedtest:history`, newest first, last 20). `components/SpeedTest.tsx` reads it with `useSyncExternalStore`, and the server snapshot is `"[]"`, so there's no hydration mismatch and no `setState` in an effect. Writes dispatch a window event so subscribers update.
- `components/SpeedTest.tsx` is the one stateful client component: it holds the phase state machine and the `AbortController` behind Cancel. `app/page.tsx` is a static server component that renders it.

## Next.js 16.5 specifics (Cache Components is on)

- `next.config.ts` sets `cacheComponents: true` and `partialPrefetching: true`. Read `node_modules/next/dist/docs/` before using Next APIs (see `AGENTS.md`). Route segment configs such as `export const dynamic`, `revalidate` and `runtime` are **not supported**.
- **A `GET` route handler that reads no runtime data is prerendered at build time.** `/api/info` stays dynamic because it calls `headers()`. A handler that reads no request data needs `await connection()` (from `next/server`). After `next build`, `/api/info` must show as `ƒ` (Dynamic); a `○` would mean it is served from a static file.
- Tailwind v4 is loaded through a Turbopack loader rule (`@tailwindcss/turbopack` on `*.css`), not PostCSS. Design tokens (surfaces, text, per-measurement series colours, accent) are in the `@theme` block of `app/globals.css`, and the site is dark-only. Use v4 class names, e.g. `bg-linear-to-*` rather than `bg-gradient-to-*`.
- `app/layout.tsx` uses the generated global `LayoutProps<"/">` type, so it needs one `dev` or `build` run before the types exist.
- Path alias `@/*` maps to the repository root.
