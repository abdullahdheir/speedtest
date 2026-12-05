"use client";

import { useState } from "react";
import { CheckIcon, ShareIcon } from "./icons";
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
      className="inline-flex h-12 items-center gap-2 rounded-full border border-line-strong px-6 text-sm font-semibold transition-colors duration-200 hover:bg-surface-2"
    >
      {status === "copied" ? <CheckIcon className="text-ping" /> : <ShareIcon />}
      {status === "copied" ? "Copied!" : status === "failed" ? "Copy failed" : "Share result"}
    </button>
  );
}
