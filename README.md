# Speed Test

An internet speed test built with Next.js and Tailwind CSS. It measures download, upload, ping and jitter with a live gauge, and shows your IP, location and ISP. Your last 20 results are kept in your browser with a chart, and you can share a result.

Measurements run against an edge server near the visitor. The site needs no database and no environment variables.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000 and press **GO**. The test measures your real connection even when run locally. Location only appears on Vercel, which supplies it through request headers.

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

Measurements run in the browser against the nearest edge server, the same approach fast.com takes. The connection card shows the code of the server location that ran the test.

1. **Latency and jitter:** 20 idle requests. Latency is the median; jitter is the average change between consecutive requests.
2. **Download, then upload:** requests of growing size (100 KB up to 250 MB down, 50 MB up). Each direction stops growing once a single request takes at least 1 second. The result is the 90th percentile of the per-request speeds.
3. **Safety limits:** a request taking longer than 20 s is skipped, and the whole test stops after 90 s.

Results are not sent to any results-logging service. Only the test traffic itself leaves the browser.

The site's only API route is `GET /api/info`, which returns your IP, location (from Vercel geo headers) and ISP (looked up at ipapi.co).

## Limits

- The measurement servers are a public service with no uptime guarantee. If they are unreachable, the test fails with an error.
- Packet loss is not measured, because it needs relay-server credentials.
