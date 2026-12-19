import { NextRequest, NextResponse } from "next/server";
import { LANGUAGE_COOKIE, resolveLanguage } from "@/lib/i18n/languages";

/** The farmer's interface language, so the investigator replies in it. */
function languageHeader(request: NextRequest): Record<string, string> {
  const language = request.cookies.get(LANGUAGE_COOKIE)?.value;
  return { "X-Palm-Language": resolveLanguage(language) };
}

export const dynamic = "force-dynamic";
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fail = (detail: string, status: number) =>
  NextResponse.json({ detail }, { status });

async function handle(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: p } = await context.params;
  if (!uuid.test(p[0] || "")) return fail("Not found", 404);
  const read = request.method === "GET";
  const casePath = p[1] === "cases" && uuid.test(p[2] || "");
  const globalCase =
    casePath &&
    (read
      ? p.length === 3
      : p.length === 4 && ["resume", "resolve", "requests"].includes(p[3]));
  const photo =
    !read &&
    casePath &&
    p.length === 6 &&
    p[3] === "requests" &&
    uuid.test(p[4]) &&
    p[5] === "photos";
  const audio = !read && casePath && p.length === 4 && p[3] === "transcription";
  const media = read && p.length === 3 && p[1] === "media" && uuid.test(p[2]);
  const valid =
    globalCase ||
    photo ||
    audio ||
    media ||
    (read && p.length === 2 && ["cases", "notifications"].includes(p[1])) ||
    (casePath &&
      p.length === 4 &&
      ["messages", "submissions"].includes(p[3])) ||
    (!read && p.length === 3 && p[1] === "cases" && p[2] === "sync") ||
    (!read &&
      p.length === 4 &&
      p[1] === "notifications" &&
      uuid.test(p[2]) &&
      p[3] === "read");
  if (!valid) return fail("Not found", 404);
  let body: Uint8Array | undefined;
  let type = "application/json";
  if (!read) {
    const origin = request.headers.get("origin");
    if (request.headers.get("sec-fetch-site") === "cross-site")
      return fail("Cross-origin writes are not allowed", 403);
    if (origin) {
      try {
        if (
          new URL(origin).host !== request.headers.get("host") ||
          new URL(origin).protocol !== request.nextUrl.protocol
        )
          return fail("Cross-origin writes are not allowed", 403);
      } catch {
        return fail("Cross-origin writes are not allowed", 403);
      }
    }
    type = request.headers.get("content-type")?.split(";")[0] || "";
    if (
      photo
        ? !["image/jpeg", "image/png", "image/webp"].includes(type)
        : audio
          ? !["audio/webm", "audio/ogg", "audio/mp4", "audio/wav"].includes(
              type,
            )
          : type !== "application/json"
    )
      return fail(
        photo
          ? "Choose a JPEG, PNG or WebP photo"
          : audio
            ? "Choose a supported audio recording"
            : "Send the request as JSON",
        415,
      );
    const limit = photo ? 15 * 1024 * 1024 : audio ? 8 * 1024 * 1024 : 100_000;
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = request.body?.getReader();
    if (reader) {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.length;
        if (size > limit) {
          await reader.cancel();
          return fail(
            photo ? "Photos can be at most 15 MB" : "Request is too large",
            413,
          );
        }
        chunks.push(chunk.value);
      }
    }
    body = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      body.set(chunk, offset);
      offset += chunk.length;
    }
    if (!photo && !audio) {
      try {
        JSON.parse(new TextDecoder().decode(body));
      } catch {
        return fail("Invalid JSON", 400);
      }
    }
  }
  const base = (process.env.PALM_API_URL || "http://127.0.0.1:8000").replace(
    /\/$/,
    "",
  );
  try {
    // Module 5 has global case routes. Verify ownership before exposing them in this farm-scoped API.
    if (globalCase) {
      const check = await fetch(`${base}/v1/cases/${p[2]}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (!check.ok)
        return fail(
          check.status === 404 ? "Case not found" : "Case could not be loaded",
          check.status,
        );
      const record = await check.json();
      if (record.farm_id !== p[0]) return fail("Case not found", 404);
      if (read)
        return NextResponse.json(record, {
          headers: { "Cache-Control": "no-store" },
        });
    }
    const url = new URL(
      globalCase
        ? `${base}/v1/cases/${p[2]}/${p[3]}`
        : `${base}/v1/farms/${p.join("/")}`,
    );
    for (const key of ["after", "limit", "unread_only"]) {
      const value = request.nextUrl.searchParams.get(key);
      if (value !== null) url.searchParams.set(key, value);
    }
    const response = await fetch(url, {
      method: request.method,
      cache: "no-store",
      signal: AbortSignal.timeout(read ? 10000 : 60000),
      headers: languageHeader(request),
      ...(!read && {
        headers: { "Content-Type": type, ...languageHeader(request) },
        body: body as BodyInit,
      }),
    });
    if (media && response.ok)
      return new Response(await response.arrayBuffer(), {
        headers: {
          "Content-Type":
            response.headers.get("content-type") || "application/octet-stream",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    return NextResponse.json(await response.json(), {
      status: response.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return fail(
      audio
        ? "Voice transcription could not finish. You can retry your recording."
        : "The care service could not be reached. Your request may have been saved; retry safely with the same submission.",
      503,
    );
  }
}
export const GET = handle;
export const POST = handle;
