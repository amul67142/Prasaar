import { unstable_rethrow } from "next/navigation";
import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { sha256 } from "../crypto";
import { db } from "../db/mongo";
import { Idempotency } from "../db/models";
import { AppError, isAppError } from "../errors";
import { rateLimit } from "../ratelimit";
import type { Ctx } from "../session";
import { authenticateKey, resolveApiCtx, type ApiCaller } from "./keys";

export const REQUESTS_PER_MINUTE = 300;

/** Bearer token, or the X-Prasaar-Key header for tools that can't set Authorization. */
export function tokenFrom(req: Request): string | null {
  const auth = req.headers.get("authorization") ?? "";
  if (/^bearer\s+/i.test(auth)) return auth.replace(/^bearer\s+/i, "").trim();
  return req.headers.get("x-prasaar-key")?.trim() || null;
}

/** Authenticates, rate-limits and returns the caller. Shared with the MCP endpoint. */
export async function authenticateRequest(req: Request): Promise<ApiCaller> {
  const caller = await authenticateKey(tokenFrom(req));
  const limit = await rateLimit("api", caller.key._id.toString(), REQUESTS_PER_MINUTE, "1 m");
  if (!limit.ok) {
    throw new AppError("RATE_LIMITED", `Slow down: up to ${REQUESTS_PER_MINUTE} requests a minute per key.`, 429, undefined, {
      retryAfterSeconds: Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000)),
    });
  }
  return caller;
}

export function errorBody(err: unknown): { status: number; body: { error: { code: string; message: string; field?: string; details?: unknown } } } {
  if (err instanceof ZodError) {
    const first = err.issues[0];
    return {
      status: 400,
      body: { error: { code: "INVALID_REQUEST", message: `${first.path.join(".") || "body"}: ${first.message}`, field: first.path.join("."), details: err.issues } },
    };
  }
  if (isAppError(err)) return { status: err.status, body: { error: { code: err.code, message: err.message, field: err.field, details: err.details } } };
  console.error("[api]", err);
  return { status: 500, body: { error: { code: "INTERNAL", message: "Something went wrong on our side. Try again." } } };
}

type Params = Record<string, string>;
type Handler = (args: { ctx: Ctx; caller: ApiCaller; req: NextRequest; params: Params }) => Promise<unknown>;

/**
 * Wraps a /api/v1 route: key auth, rate limit, workspace (X-Prasaar-Workspace header or
 * ?workspace=), JSON errors with a stable `code`.
 */
export function apiRoute(handler: Handler, opts: { status?: number } = {}) {
  return async (req: NextRequest, segment?: { params: Promise<Params> }) => {
    try {
      const caller = await authenticateRequest(req);
      const hint = req.headers.get("x-prasaar-workspace") ?? req.nextUrl.searchParams.get("workspace");
      const ctx = await resolveApiCtx(caller, hint);
      const params = (await segment?.params) ?? {};
      const data = await handler({ ctx, caller, req, params });
      return NextResponse.json(data, { status: opts.status ?? 200, headers: { "X-Prasaar-Workspace": ctx.workspaceId.toString() } });
    } catch (err) {
      unstable_rethrow(err); // let Next.js see "this route is dynamic" during prerendering
      const { status, body } = errorBody(err);
      const retry = (body.error.details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds;
      return NextResponse.json(body, { status, headers: retry ? { "Retry-After": String(retry) } : undefined });
    }
  };
}

/** Reads a JSON body, with a clear error when it's missing or malformed. */
export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new AppError("INVALID_JSON", "Send a JSON body with Content-Type: application/json.", 400);
  }
}

/**
 * Runs `create` once per Idempotency-Key. A retry with the same key and the same body gets
 * the first response back; the same key with a different body is refused.
 */
export async function withIdempotency<T>(caller: ApiCaller, idempotencyKey: string | null | undefined, body: unknown, create: () => Promise<T>): Promise<T> {
  const key = idempotencyKey?.trim();
  if (!key) return create();
  if (key.length > 200) throw new AppError("INVALID_IDEMPOTENCY_KEY", "Idempotency-Key can be at most 200 characters.", 400);
  await db();
  const requestHash = sha256(JSON.stringify(body ?? null));
  const existing = await Idempotency.findOne({ keyId: caller.key._id, idempotencyKey: key }).lean();
  if (existing) {
    if (existing.requestHash !== requestHash) {
      throw new AppError("IDEMPOTENCY_KEY_REUSED", "This Idempotency-Key was already used for a different request. Use a new key for a new post.", 422);
    }
    if (existing.response === undefined) throw new AppError("IDEMPOTENCY_IN_PROGRESS", "The first request with this Idempotency-Key is still running. Retry in a moment.", 409);
    return existing.response as T;
  }
  try {
    await Idempotency.create({ keyId: caller.key._id, idempotencyKey: key, requestHash });
  } catch {
    // Lost a race with an identical request.
    throw new AppError("IDEMPOTENCY_IN_PROGRESS", "The first request with this Idempotency-Key is still running. Retry in a moment.", 409);
  }
  try {
    const result = await create();
    await Idempotency.updateOne({ keyId: caller.key._id, idempotencyKey: key }, { response: result, status: 201 });
    return result;
  } catch (err) {
    // A failed attempt doesn't hold the key: the caller can fix the request and retry.
    await Idempotency.deleteOne({ keyId: caller.key._id, idempotencyKey: key });
    throw err;
  }
}
