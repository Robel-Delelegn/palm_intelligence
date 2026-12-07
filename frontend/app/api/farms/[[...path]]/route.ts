import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Fixed upstream + allowlisted read routes. The browser never receives backend credentials.
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
) {
  const { path = [] } = await context.params;
  const valid =
    path.length === 0 ||
    (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      path[0],
    ) &&
      (path.length === 1 ||
        (path.length === 2 &&
          ["map", "palms", "analysis", "screening"].includes(path[1]))));
  if (!valid)
    return NextResponse.json({ detail: "Not found" }, { status: 404 });

  const base = (process.env.PALM_API_URL || "http://127.0.0.1:8000").replace(
    /\/$/,
    "",
  );
  const url = new URL(
    `${base}/v1/farms${path.length ? `/${path.join("/")}` : ""}`,
  );
  for (const key of ["limit", "offset"]) {
    const value = request.nextUrl.searchParams.get(key);
    if (value !== null) url.searchParams.set(key, value);
  }
  try {
    const result = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!result.ok) {
      return NextResponse.json(
        {
          detail:
            result.status === 404
              ? "Farm not found"
              : "Farm records could not be loaded",
        },
        { status: result.status },
      );
    }
    return NextResponse.json(await result.json(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { detail: "The farm service is temporarily unavailable" },
      { status: 503 },
    );
  }
}

async function writeFarmData(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
) {
  const { path = [] } = await context.params;
  const analysis =
    path.length === 2 &&
    ["analysis", "screening"].includes(path[1]) &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      path[0],
    );
  const valid =
    request.method === "POST"
      ? path.length === 0 || analysis
      : path.length === 2 &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          path[0],
        ) &&
        path[1] === "registration";
  if (!valid)
    return NextResponse.json({ detail: "Not found" }, { status: 404 });
  // This local API is same-origin only; don't accept browser writes from another site.
  const origin = request.headers.get("origin");
  let crossOrigin = false;
  if (origin) {
    try {
      crossOrigin = new URL(origin).host !== request.headers.get("host");
    } catch {
      crossOrigin = true;
    }
  }
  if (crossOrigin || request.headers.get("sec-fetch-site") === "cross-site")
    return NextResponse.json(
      { detail: "Cross-origin writes are not allowed" },
      { status: 403 },
    );
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return NextResponse.json(
      { detail: "Send the request as JSON" },
      { status: 415 },
    );
  const body = await request.text();
  if (new TextEncoder().encode(body).length > 5_000_000)
    return NextResponse.json(
      { detail: "Registration is too large" },
      { status: 413 },
    );
  try {
    JSON.parse(body);
  } catch {
    return NextResponse.json({ detail: "Invalid JSON" }, { status: 400 });
  }
  const base = (process.env.PALM_API_URL || "http://127.0.0.1:8000").replace(
    /\/$/,
    "",
  );
  try {
    const result = await fetch(
      `${base}/v1/farms${path.length ? `/${path.join("/")}` : ""}`,
      {
        method: request.method,
        headers: { "Content-Type": "application/json" },
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(analysis ? 180000 : 15000),
      },
    );
    return NextResponse.json(await result.json(), {
      status: result.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      {
        detail: analysis
          ? "The analysis connection timed out. Reload the palm to check for saved results before retrying."
          : "The farm service is unavailable. Keep your markings and try saving again.",
      },
      { status: 503 },
    );
  }
}
export const POST = writeFarmData;
export const PUT = writeFarmData;
