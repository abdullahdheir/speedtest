const MAX_BYTES = 25 * 1024 * 1024;
const DEFAULT_BYTES = 10 * 1024 * 1024;
const CHUNK_SIZE = 64 * 1024;

export async function GET(request: Request) {
  // Reading request.url makes this handler run at request time.
  const requested = Number(new URL(request.url).searchParams.get("bytes"));
  const total =
    Number.isFinite(requested) && requested > 0
      ? Math.min(Math.floor(requested), MAX_BYTES)
      : DEFAULT_BYTES;

  let sent = 0;

  // Every chunk is fresh random data. Vercel's CDN Brotli-compresses this
  // response whatever Content-Encoding we set; with a repeated chunk Brotli's
  // large window found the repetition, shrank the body ~30x, and the browser
  // (which counts decoded bytes) reported ~30x the real download speed.
  // Fresh random bytes are incompressible, so wire bytes ≈ counted bytes.
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      const remaining = total - sent;
      if (remaining <= 0) {
        controller.close();
        return;
      }
      const chunk = new Uint8Array(Math.min(remaining, CHUNK_SIZE));
      crypto.getRandomValues(chunk);
      controller.enqueue(chunk);
      sent += chunk.length;
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(total),
      "Cache-Control": "no-store",
    },
  });
}
