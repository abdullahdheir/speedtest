export type ConnectionInfo = {
  ip: string;
  city: string | null;
  region: string | null;
  country: string | null;
  isp: string;
  /** Vercel region code serving the test (e.g. "fra1"), null when not on Vercel. */
  server: string | null;
};

export type TestResult = {
  /** Epoch milliseconds when the test finished. */
  timestamp: number;
  downloadMbps: number;
  uploadMbps: number;
  pingMs: number;
  jitterMs: number;
};

export type Phase = "idle" | "ping" | "download" | "upload" | "done" | "cancelled" | "error";
