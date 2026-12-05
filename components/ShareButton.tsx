"use client";

import { useState } from "react";
import { formatMbps } from "@/lib/speedtest";
import type { TestResult } from "@/lib/types";

export function shareText(result: TestResult, url: string) {
  return `⬇ ${formatMbps(result.downloadMbps)} Mbps ⬆ ${formatMbps(result.uploadMbps)} Mbps • ping ${result.pingMs.toFixed(0)} ms — ${url}`;
}

function legacyCopy(text: string): boolean {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

export default function ShareButton({ result }: { result: TestResult }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function share() {
    const url = window.location.origin;
    const text = shareText(result, url);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "My internet speed", text });
        return;
      } catch (err) {
        // User dismissed the share sheet: nothing to do.
        if (err instanceof DOMException && err.name === "AbortError") return;
        // Otherwise fall back to the clipboard.
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      // Clipboard API is missing on plain-HTTP origins and some webviews.
      setStatus(legacyCopy(text) ? "copied" : "failed");
    }
    setTimeout(() => setStatus("idle"), 2000);
  }

  return (
    <button
      type="button"
      onClick={share}
      className="rounded-full border border-zinc-700 px-5 py-2 text-sm font-medium hover:bg-zinc-800"
    >
      {status === "copied" ? "Copied!" : status === "failed" ? "Copy failed" : "Share result"}
    </button>
  );
}
