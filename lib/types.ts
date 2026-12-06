export type ConnectionInfo = {
  ip: string;
  city: string | null;
  region: string | null;
  country: string | null;
  isp: string;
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
