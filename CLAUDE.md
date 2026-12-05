# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project state

This is a freshly scaffolded `create-next-app` project (App Router, TypeScript, Tailwind). `app/page.tsx` is still the default template page; no speed-test functionality exists yet. There is no lockfile, no `node_modules`, and no git repository yet: run `npm install` before anything else.

## Commands

```bash
npm run dev     # dev server on http://localhost:3000 (Turbopack)
npm run build   # production build
npm run start   # serve the production build
npm run lint    # ESLint (flat config, eslint-config-next core-web-vitals + typescript)
```

No test runner is configured. Type-checking happens during `next build` (or run `npx tsc --noEmit`).

## Stack and configuration that differ from older Next.js defaults

- **Next.js 16.5 / React 19.3.** APIs differ from older versions; check current docs (Context7) before relying on memory.
- **`cacheComponents: true`** in `next.config.ts`: Cache Components mode is on, so data fetching and dynamic APIs follow the `"use cache"` / Suspense model rather than the old route segment config (`export const dynamic`, `revalidate`, etc.).
- **`partialPrefetching: true`** is also enabled in `next.config.ts`.
- **Tailwind CSS v4 is loaded through a Turbopack loader rule** (`@tailwindcss/turbopack` on `*.css` in `next.config.ts`), not through PostCSS. There is no `postcss.config.*` or `tailwind.config.*`; theme tokens live in `app/globals.css` under `@theme inline` (CSS variables `--background` / `--foreground`, Geist fonts).
- **Typed route helpers:** `app/layout.tsx` uses the global `LayoutProps<"/">` type that Next generates (into `.next/types`), so types may be missing until `dev` or `build` has run once.
- Path alias `@/*` maps to the repository root.
- Fonts: Geist and Geist Mono via `next/font/google`, exposed as `--font-geist-sans` / `--font-geist-mono`.
