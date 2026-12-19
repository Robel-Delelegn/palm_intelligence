import { detection } from "./detection";
import { DurableObject } from "cloudflare:workers";
import { route, seed, type Row } from "./records";

export interface Env {
  PALM: DurableObjectNamespace<Palm>;
  SITE: string;
  MODEL: string;
  DETECTOR_MODEL: string;
  ROBOFLOW_MODEL: string;
  ROBOFLOW_API_KEY?: string;
  OPENAI_API_KEY?: string;
  DAILY_LIMIT: string;
}
const uuid =
  "[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}";
const bearer = new RegExp("^Bearer (" + uuid + ")$");
const pathPattern = /^\/api\/(?:care|farms)(?:\/[a-z0-9-]{1,45}){0,4}$/;
const error = (detail: string, status: number) =>
  Response.json({ detail }, { status });

export default {
  async fetch(request: Request, env: Env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/health" && request.method === "GET")
      return Response.json(
        { service: "PALM", status: "ok", ai: !!env.OPENAI_API_KEY },
        { headers: { "Cache-Control": "no-store" } },
      );
    if (request.headers.get("Origin") !== env.SITE)
      return error("Origin not allowed.", 403);
    const cors = {
      "Access-Control-Allow-Origin": env.SITE,
      "Access-Control-Allow-Headers":
        "Authorization, Content-Type, X-Palm-Language",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Max-Age": "3600",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      Vary: "Origin",
    };
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers: cors });
    const run = async () => {
      if (!pathPattern.test(pathname) && pathname !== "/api/session")
        return error("Unknown route.", 404);
      const session = bearer.exec(
        request.headers.get("Authorization") || "",
      )?.[1];
      if (!session) return error("A private demo session is required.", 401);
      if (!["GET", "PUT", "POST", "DELETE"].includes(request.method))
        return error("Unsupported method.", 405);
      if (request.method === "DELETE" && pathname !== "/api/session")
        return error("Unknown route.", 404);
      if (pathname === "/api/farms/palm-suggestions") {
        if (request.method === "POST") {
          const bytes = Number(request.headers.get("content-length"));
          if (!bytes || bytes > 2_000_000)
            return error("Choose a smaller RGB GeoTIFF.", 413);
        }
        return detection(request, env);
      }
      if (request.method === "POST" || request.method === "PUT") {
        if (
          !/^\/api\/(?:farms|care)(?:\/[a-f0-9-]{36}\/(?:registration|analysis|screening|notifications\/[a-f0-9-]{36}\/read|cases\/(?:sync|[a-f0-9-]{36}\/(?:resolve|submissions|messages|transcription))))?$/.test(
            pathname,
          )
        )
          return error("Unknown route.", 404);
        const size = Number(request.headers.get("content-length"));
        if (!size || size > 2_000_000)
          return error("Please send a smaller file.", 413);
      }
      return env.PALM.getByName("tab:" + session).fetch(request);
    };
    const r = await run().catch(() =>
      error("The demo is temporarily unavailable. Try again.", 503),
    );
    return new Response(r.body, {
      status: r.status,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  },
} satisfies ExportedHandler<Env>;

export class Palm extends DurableObject<Env> {
  private pending = Promise.resolve();
  private db?: Row;

  // Only the Worker can invoke this RPC on the singleton budget object.
  reserve(count = 1) {
    const kv = this.ctx.storage.kv;
    const day = new Date().toISOString().slice(0, 10);
    const last = kv.get<{ day: string; used: number }>("budget");
    const used = last?.day === day ? last.used : 0;
    const limit = Number(this.env.DAILY_LIMIT);
    if (
      !Number.isSafeInteger(limit) ||
      !Number.isSafeInteger(count) ||
      count < 1 ||
      count > 4 ||
      used + count > limit
    )
      return false;
    kv.put("budget", { day, used: used + count });
    return true;
  }
  async alarm() {
    const expires = this.ctx.storage.kv.get<number>("expires");
    if (expires && expires <= Date.now()) {
      this.db = undefined;
      await this.ctx.storage.deleteAll();
    }
  }
  // Queue mutations per tab so retries during a slow AI call cannot spend twice.
  async fetch(request: Request) {
    const task = this.pending.then(() => this.handle(request));
    this.pending = task.then(
      () => {},
      () => {},
    );
    return task;
  }
  private async handle(request: Request) {
    const kv = this.ctx.storage.kv;
    if (request.method === "DELETE") {
      this.db = undefined;
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
      return Response.json({ cleared: true });
    }
    if ((kv.get<number>("expires") ?? Infinity) <= Date.now())
      await this.alarm();
    const current = (this.db ??= kv.get<Row>("db") || seed());
    const write = request.method !== "GET";
    const draft = write ? structuredClone(current) : current;
    const result = await route(request, draft, this.env).catch(() =>
      error("Invalid demo request.", 422),
    );
    if (
      result.ok &&
      write &&
      !/\/(?:transcription|sync)$/.test(new URL(request.url).pathname)
    ) {
      if (new TextEncoder().encode(JSON.stringify(draft)).length > 1_450_000)
        return error(
          "Demo workspace full. Reset the demo or use a smaller farm.",
          413,
        );
      const expires = Date.now() + 86_400_000;
      await this.ctx.storage.setAlarm(expires);
      this.ctx.storage.transactionSync(() => {
        kv.put("expires", expires);
        kv.put("db", draft);
      });
      this.db = draft;
    }
    return result;
  }
}
