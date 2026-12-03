import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";

type Context = { params: Promise<{ path: string[] }> };

const publicWrites = new Set([
  "profile", "projects", "experience", "clients", "skills", "achievements", "articles",
  "research", "services", "media", "settings",
]);

async function forward(request: NextRequest, { params }: Context) {
  const { path } = await params;
  if (path.some(segment => !/^[a-z0-9-]+$/.test(segment))) return new Response(null, { status: 404 });
  const origin = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000";
  const url = new URL(`/api/v1/admin/${path.join("/")}${request.nextUrl.search}`, origin);
  const headers = new Headers();
  for (const name of ["cookie", "content-type", "content-length", "origin", "x-csrf-token"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const init: RequestInit & { duplex?: "half" } = {
    method: request.method, headers, cache: "no-store", redirect: "manual",
    signal: AbortSignal.timeout(30000),
  };
  if (request.method !== "GET" && request.method !== "HEAD" && request.body) {
    init.body = request.body;
    init.duplex = "half";
  }

  let upstream: Response;
  try { upstream = await fetch(url, init); }
  catch { return Response.json({ detail: "The Studio API is unavailable." }, { status: 503, headers: { "Cache-Control": "private, no-store" } }); }

  if (upstream.ok && request.method !== "GET" && publicWrites.has(path[0])) {
    revalidatePath("/", "layout");
    revalidatePath("/sitemap.xml");
  }
  const responseHeaders = new Headers(upstream.headers);
  for (const name of ["content-length", "content-encoding", "connection", "transfer-encoding"]) responseHeaders.delete(name);
  responseHeaders.set("Cache-Control", "no-store, private");
  responseHeaders.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

export { forward as GET, forward as POST, forward as PUT, forward as DELETE };
