import { headers } from "next/headers";
import type { ConnectionInfo } from "@/lib/types";

function decode(value: string | null): string | null {
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function isPublicIp(ip: string): boolean {
  if (!ip || ip === "unknown" || ip === "::1" || ip.startsWith("127.")) return false;
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip)) return false;
  if (/^(fc|fd|fe80)/i.test(ip)) return false;
  return true;
}

async function lookupIsp(ip: string): Promise<string> {
  if (!isPublicIp(ip)) return "Unknown";
  try {
    const res = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, {
      signal: AbortSignal.timeout(2500),
      headers: { "User-Agent": "speedtest-app" },
    });
    if (!res.ok) return "Unknown";
    const data = (await res.json()) as { org?: string; error?: boolean };
    return !data.error && data.org ? data.org : "Unknown";
  } catch {
    return "Unknown";
  }
}

export async function GET() {
  // headers() is runtime data, so this handler runs at request time.
  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown";

  const info: ConnectionInfo = {
    ip,
    city: decode(h.get("x-vercel-ip-city")),
    region: decode(h.get("x-vercel-ip-country-region")),
    country: decode(h.get("x-vercel-ip-country")),
    isp: await lookupIsp(ip),
    server: process.env.VERCEL_REGION ?? null,
  };

  return Response.json(info, { headers: { "Cache-Control": "no-store" } });
}
