# Speed Test

A self-hosted internet speed test built with Next.js and Tailwind CSS. It measures download, upload, ping and jitter with a live gauge, and shows your IP, location and ISP. Your last 20 results are kept in your browser with a chart, and you can share a result.

All measurements run against this site's own API routes, so it needs no third-party speed service, no database and no environment variables.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000 and press **GO**. Speeds measured on localhost are not meaningful; deploy to get real numbers. Location only appears on Vercel, which supplies it through request headers.

## Deploy to Vercel

1. Create an empty repository on GitHub (for example `speedtest`).
2. Push this project to it:
   ```bash
   git remote add origin https://github.com/<you>/speedtest.git
   git push -u origin main
   ```
3. On vercel.com, choose **Add New → Project**, import the repository, and click **Deploy**. Vercel detects Next.js automatically; no environment variables are needed.

Every later push to `main` redeploys the site.

## How it works

| Route | Purpose |
| --- | --- |
| `GET /api/ping` | Empty 204 response, timed 10 times for ping and jitter |
| `GET /api/download?bytes=N` | Streams N random bytes (max 25 MB) |
| `POST /api/upload` | Reads and discards the body, returns the byte count (the client sends ≤ 4 MB per request) |
| `GET /api/info` | IP, Vercel geo location, and ISP via ipapi.co |

The client (`lib/speedtest.ts`) runs 4 parallel download streams and 3 parallel upload streams for 10 seconds each. It samples throughput every 200 ms and averages the result after discarding the first 20% of each phase as warm-up.
