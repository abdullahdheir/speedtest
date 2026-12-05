"use client";

import { useEffect, useState } from "react";
import type { ConnectionInfo } from "@/lib/types";

export default function InfoBar() {
  const [info, setInfo] = useState<ConnectionInfo | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/info", { cache: "no-store", signal: controller.signal })
      .then((res) => (res.ok ? (res.json() as Promise<ConnectionInfo>) : Promise.reject(res.status)))
      .then(setInfo)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  const location = info
    ? [info.city, info.region, info.country].filter(Boolean).join(", ") || "Unknown"
    : null;

  const placeholder = failed ? "Unavailable" : "Loading…";

  return (
    <dl className="grid grid-cols-1 gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-sm sm:grid-cols-3">
      <div className="min-w-0">
        <dt className="text-xs uppercase tracking-wide text-zinc-500">IP</dt>
        <dd className="truncate font-mono">{info?.ip ?? placeholder}</dd>
      </div>
      <div className="min-w-0">
        <dt className="text-xs uppercase tracking-wide text-zinc-500">Location</dt>
        <dd className="truncate">{location ?? placeholder}</dd>
      </div>
      <div className="min-w-0">
        <dt className="text-xs uppercase tracking-wide text-zinc-500">ISP</dt>
        <dd className="truncate">{info?.isp ?? placeholder}</dd>
      </div>
    </dl>
  );
}
