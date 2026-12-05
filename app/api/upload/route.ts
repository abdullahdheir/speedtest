// Reads and discards the request body, returning how many bytes arrived.
// The client keeps each body at or below 4 MB: Vercel functions reject
// request bodies over 4.5 MB.
export async function POST(request: Request) {
  let bytes = 0;
  if (request.body) {
    const reader = request.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
    }
  }
  return Response.json({ bytes }, { headers: { "Cache-Control": "no-store" } });
}
