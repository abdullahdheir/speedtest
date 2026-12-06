"use client";

import { useEffect, useState, type ComponentType, type SVGProps } from "react";
import { GaugeLogo, GlobeIcon, PinIcon, ServerIcon } from "./icons";
import { getTestServer } from "@/lib/speedtest";
import type { ConnectionInfo } from "@/lib/types";

function Row({
  Icon,
  label,
  value,
  loading,
  mono,
}: {
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  value: string;
  loading: boolean;
  mono?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className={`truncate text-sm ${mono ? "font-mono" : ""}`}>
          {loading ? (
            <span className="mt-1 block h-4 w-28 rounded bg-surface-2 motion-safe:animate-pulse" aria-label="Loading" />
          ) : (
            value
          )}
        </dd>
      </div>
    </div>
  );
}

export default function InfoBar() {
  const [info, setInfo] = useState<ConnectionInfo | null>(null);
  const [failed, setFailed] = useState(false);
  // undefined = still looking up, null = unknown
  const [server, setServer] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    let unmounted = false;
    // On a lossy connection the request can go unanswered; give up after 15 s.
    const timer = setTimeout(() => controller.abort(), 15_000);
    fetch("/api/info", { cache: "no-store", signal: controller.signal })
      .then((res) => (res.ok ? (res.json() as Promise<ConnectionInfo>) : Promise.reject(res.status)))
      .then(setInfo)
      .catch(() => {
        if (!unmounted) setFailed(true);
      })
      .finally(() => clearTimeout(timer));
    getTestServer(controller.signal).then((colo) => {
      if (!unmounted) setServer(colo);
    });
    return () => {
      unmounted = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const loading = !info && !failed;
  const fallback = "Unavailable";
  const location = info ? [info.city, info.region, info.country].filter(Boolean).join(", ") || "Unknown" : fallback;

  return (
    <section aria-label="Your connection" className="rounded-2xl border border-line bg-surface/80 p-4">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Your connection</h2>
      <dl className="flex flex-col gap-3">
        <Row Icon={GlobeIcon} label="IP address" value={info?.ip ?? fallback} loading={loading} mono />
        <Row Icon={PinIcon} label="Location" value={location} loading={loading} />
        <Row Icon={ServerIcon} label="Provider" value={info?.isp ?? fallback} loading={loading} />
        <Row
          Icon={GaugeLogo}
          label="Test server"
          value={server ?? "Nearest available"}
          loading={server === undefined}
          mono
        />
      </dl>
    </section>
  );
}
