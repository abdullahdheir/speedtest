import { connection } from "next/server";

// With Cache Components, a GET handler that reads no runtime data is
// prerendered at build time. `connection()` keeps this one request-time.
export async function GET() {
  await connection();
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
