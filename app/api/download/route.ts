const MAX_BYTES = 25 * 1024 * 1024;
const DEFAULT_BYTES = 10 * 1024 * 1024;
const CHUNK_SIZE = 64 * 1024;

let chunk: Uint8Array | null = null;

// One random chunk, generated on first use and reused for every response,
// so the payload can't be compressed and no per-request work is spent on it.
function getChunk(): Uint8Array {
  if (!chunk) {
    chunk = new Uint8Array(CHUNK_SIZE);
    crypto.getRandomValues(chunk);
  }
  return chunk;
}

export async function GET(request: Request) {
  // Reading request.url makes this handler run at request time.
  const requested = Number(new URL(request.url).searchParams.get("bytes"));
  const total =
    Number.isFinite(requested) && requested > 0
      ? Math.min(Math.floor(requested), MAX_BYTES)
      : DEFAULT_BYTES;

  const data = getChunk();
  let sent = 0;

  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      const remaining = total - sent;
      if (remaining <= 0) {
        controller.close();
        return;
      }
      const size = Math.min(remaining, data.length);
      controller.enqueue(size === data.length ? data : data.subarray(0, size));
      sent += size;
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(total),
      "Content-Encoding": "identity",
      "Cache-Control": "no-store",
    },
  });
}
