// Calls every REST endpoint and MCP tool over real HTTP and writes docs/API.md from the answers.
// Runs its own production server on port 3111 with a scratch database, local file storage and a
// fake Mastodon server, so nothing reaches a real account. Also checks the live API without a key.
// Run: npm run build && npm run api:test   (needs `npm run db:dev` running)
import { spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
import type { Entry } from "./api-doc";

const PORT = 3111;
const ORIGIN = `http://localhost:${PORT}`;
const LIVE = "https://api.prasaar.site";
const DB = "mongodb://127.0.0.1:27017/prasaar_apitest";
process.env.MONGODB_URI = DB;

// ---------- fake Mastodon ----------
let sent = 0;
let rejectPosts = false;
const fake = createServer((req, res) => {
  req.resume();
  req.on("end", () => {
    const json = (code: number, data: unknown) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    if (req.url === "/api/v1/statuses" && req.method === "POST") {
      if (rejectPosts) return json(422, { error: "Validation failed: Text has already been used" });
      const id = String(1000 + ++sent);
      return json(200, { id, url: `https://mastodon.example/@acme/${id}`, uri: id });
    }
    if (req.url === "/api/v2/media") return json(200, { id: "55", url: "https://mastodon.example/media/55" });
    if (req.url?.startsWith("/api/v1/statuses/")) return json(200, { favourites_count: 42, reblogs_count: 7, replies_count: 5 });
    if (req.url === "/api/v1/accounts/verify_credentials") return json(200, { followers_count: 1280 });
    json(404, { error: "not found" });
  });
});
await new Promise<void>((r) => fake.listen(0, "127.0.0.1", r));
const instance = `http://127.0.0.1:${(fake.address() as AddressInfo).port}`;

// ---------- scratch data ----------
const { db } = await import("@/lib/db/mongo");
const conn = (await db()).connection;
if (conn.name !== "prasaar_apitest") throw new Error(`Refusing to run against "${conn.name}"`);
await conn.dropDatabase();
const { Member, Workspace } = await import("@/lib/db/models");
const { createUserWithWorkspace } = await import("@/lib/services/accounts");
const { upsertChannels, updateSlots } = await import("@/lib/services/channels");
const { createApiKey, revokeApiKey } = await import("@/lib/api/keys");
const { collectAnalytics } = await import("@/lib/analytics");

const user = await createUserWithWorkspace({ email: "owner@prasaar.test", name: "Asha", password: "not-used-here", emailVerified: true });
const home = user.lastWorkspaceId!;
const ctx = { userId: user._id, workspaceId: home, role: "owner" as const, timezone: "Asia/Kolkata" };
await Workspace.updateOne({ _id: home }, { name: "Acme Realty" });
const client = await Workspace.create({ name: "Sunrise Cafe", ownerId: user._id, type: "client", timezone: "Asia/Kolkata" });
await Member.create({ workspaceId: client._id, userId: user._id, role: "editor" });
const viewer = await createUserWithWorkspace({ email: "viewer@prasaar.test", name: "Ravi", password: "not-used-here", emailVerified: true });
await Member.create({ workspaceId: home, userId: viewer._id, role: "viewer" });
const account = (name: string, username: string) => ({
  platform: "mastodon" as const,
  externalId: `${username}@mastodon.example`,
  displayName: name,
  username,
  credentials: { accessToken: "fake" },
  meta: { instance, accountId: username, username, maxChars: 500 },
});
const [channel] = await upsertChannels(ctx, [account("Acme Realty", "acme")]);
await upsertChannels({ ...ctx, workspaceId: client._id }, [account("Sunrise Cafe", "sunrise")]);

const keys = {
  one: await createApiKey(ctx, { name: "one workspace", scope: "workspace" }),
  all: await createApiKey(ctx, { name: "agency", scope: "all" }),
  viewer: await createApiKey({ ...ctx, userId: viewer._id }, { name: "viewer", scope: "workspace" }),
  busy: await createApiKey(ctx, { name: "rate limit", scope: "workspace" }),
  revoked: await createApiKey(ctx, { name: "revoked", scope: "workspace" }),
};

// ---------- server ----------
// Every production setting is blanked: `next start` would otherwise load .env.production.local.
const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: "production" };
for (const file of [".env.production.local", ".env.local"]) {
  if (existsSync(file)) for (const [, name] of readFileSync(file, "utf8").matchAll(/^([A-Z_0-9]+)=/gm)) env[name] = "";
}
Object.assign(env, {
  MONGODB_URI: DB,
  APP_URL: ORIGIN,
  STORAGE_DRIVER: "local",
  ENCRYPTION_KEY: process.env.ENCRYPTION_KEY,
  AUTH_SECRET: process.env.AUTH_SECRET,
  UPLOAD_SIGNING_SECRET: process.env.UPLOAD_SIGNING_SECRET,
  DEFAULT_PLAN: "free",
  LOCAL_TICKER: "1",
});
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { env, stdio: ["ignore", "pipe", "pipe"] });
let serverLog = "";
server.stdout.on("data", (d) => (serverLog += d));
server.stderr.on("data", (d) => (serverLog += d));
for (let i = 0; ; i++) {
  if (await fetch(`${ORIGIN}/api/v1`).then((r) => r.ok, () => false)) break;
  if (i > 60 || server.exitCode !== null) throw new Error(`Server didn't start:\n${serverLog}`);
  await wait(500);
}

// ---------- test helpers ----------
const entries: Entry[] = [];
type Opts = {
  key?: string | null;
  body?: unknown;
  raw?: string;
  headers?: Record<string, string>;
  status: number;
  code?: string;
  /** Returns a problem, or nothing when the answer is right. */
  check?: (body: any) => string | false | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** Section of the document that shows this exchange as the example. */
  doc?: string;
};
async function call(group: string, name: string, method: string, path: string, o: Opts) {
  const headers: Record<string, string> = { ...o.headers };
  if (o.body !== undefined || o.raw !== undefined) headers["Content-Type"] = "application/json";
  if (o.key !== null) headers.Authorization = `Bearer ${o.key ?? keys.one.key}`;
  const started = performance.now();
  const res = await fetch(`${ORIGIN}/api${path}`, { method, headers, body: o.raw ?? (o.body === undefined ? undefined : JSON.stringify(o.body)) });
  const text = await res.text();
  const ms = Math.round(performance.now() - started);
  let body: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch {
    body = text.slice(0, 200);
  }
  const code = body?.error?.data?.code ?? body?.error?.code;
  const problem =
    res.status !== o.status ? `expected HTTP ${o.status}` : o.code && code !== o.code ? `expected ${o.code}, got ${code}` : o.check?.(body) || undefined;
  entries.push({ group, name, method, path, request: o.raw ?? o.body, headers: o.headers, status: res.status, code: typeof code === "string" ? code : undefined, body, ms, ok: !problem, problem, doc: o.doc });
  console.log(`${problem ? "✗" : "✓"} ${group}: ${name} → ${res.status}${code ? ` ${code}` : ""} (${ms} ms)${problem ? `\n    ${problem}: ${text.slice(0, 300)}` : ""}`);
  return { status: res.status, body, headers: res.headers };
}
/** Polls until the post leaves the given states. */
async function settled(id: string, pending: string[]) {
  for (let i = 0; i < 50; i++) {
    const r = await fetch(`${ORIGIN}/api/v1/posts/${id}`, { headers: { Authorization: `Bearer ${keys.one.key}` } }).then((x) => x.json());
    if (!pending.includes(r.status)) return r.status;
    await wait(1000);
  }
  return "still pending";
}
const inDays = (d: number) => new Date(Math.ceil(Date.now() / 3_600_000) * 3_600_000 + d * 86_400_000).toISOString();
const missing = "0123456789abcdef01234567";
// 1x1 PNG for the upload test.
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==", "base64");
const PHOTO = "https://prasaar.site/apple-icon";

try {
  // ---------- API info ----------
  await call("Info", "API index needs no key", "GET", "/v1", { key: null, status: 200, doc: "index", check: (b) => !b.mcp && "no MCP address" });
  await call("Info", "OpenAPI file needs no key", "GET", "/v1/openapi.json", { key: null, status: 200, check: (b) => b.openapi !== "3.1.0" && "not OpenAPI 3.1" });

  // ---------- keys ----------
  await call("Keys", "No key", "GET", "/v1/me", { key: null, status: 401, code: "UNAUTHORIZED", doc: "error" });
  await call("Keys", "Unknown key", "GET", "/v1/me", { key: "pk_live_not-a-real-key", status: 401, code: "UNAUTHORIZED" });
  await revokeApiKey(user._id, keys.revoked.view.id);
  await call("Keys", "Revoked key", "GET", "/v1/me", { key: keys.revoked.key, status: 401, code: "UNAUTHORIZED" });
  await call("Keys", "X-Prasaar-Key header instead of Authorization", "GET", "/v1/me", { key: null, headers: { "X-Prasaar-Key": keys.one.key }, status: 200 });

  // ---------- account ----------
  await call("Account", "Who am I", "GET", "/v1/me", { status: 200, doc: "GET /me", check: (b) => b.plan.name !== "Free" && "not on Free" });
  await call("Account", "List workspaces (agency key)", "GET", "/v1/workspaces", { key: keys.all.key, status: 200, doc: "GET /workspaces", check: (b) => b.workspaces.length !== 2 && "expected 2" });
  await call("Account", "List connected accounts", "GET", "/v1/channels", { status: 200, doc: "GET /channels", check: (b) => b.channels[0]?.id !== channel.id && "wrong account" });
  await call("Account", "Platform rules", "GET", "/v1/platforms", { status: 200, doc: "GET /platforms", check: (b) => b.platforms.length !== 6 && "expected 6 platforms" });
  await call("Account", "Pick a client workspace by name", "GET", "/v1/channels", { key: keys.all.key, headers: { "X-Prasaar-Workspace": "Sunrise Cafe" }, status: 200, check: (b) => b.channels[0]?.name !== "Sunrise Cafe" && "wrong workspace" });
  await call("Account", "Pick a client workspace with ?workspace=", "GET", `/v1/me?workspace=${client._id}`, { key: keys.all.key, status: 200, check: (b) => b.workspace.name !== "Sunrise Cafe" && "wrong workspace" });
  await call("Account", "One-workspace key can't reach another workspace", "GET", "/v1/me", { headers: { "X-Prasaar-Workspace": client._id.toString() }, status: 404, code: "WORKSPACE_NOT_FOUND" });

  // ---------- media ----------
  const imported = await call("Media", "Import a photo from a URL", "POST", "/v1/media/import", { body: { url: PHOTO }, status: 201, doc: "POST /media/import", check: (b) => (b.media.status !== "ready" || b.media.width !== 180) && "not ready or wrong size" });
  const started = await call("Media", "Start an upload", "POST", "/v1/media", { body: { filename: "photo.png", mime: "image/png", sizeBytes: png.length }, status: 201, doc: "POST /media", check: (b) => b.media.status !== "uploading" && "wrong status" });
  const mediaId = started.body.media.id as string;
  await call("Media", "Finish before the file is sent", "POST", `/v1/media/${mediaId}/complete`, { status: 409, code: "UPLOAD_MISSING" });
  await call("Posts", "Attach a file that isn't uploaded yet", "POST", "/v1/posts", { body: { content: "x", media: [mediaId] }, status: 400, code: "MEDIA_NOT_READY" });
  const put = await fetch(started.body.upload.url, { method: "PUT", headers: started.body.upload.headers, body: png });
  if (!put.ok) throw new Error(`Upload PUT failed: ${put.status}`);
  await call("Media", "Finish the upload", "POST", `/v1/media/${mediaId}/complete`, { status: 200, doc: "POST /media/{id}/complete", check: (b) => b.media.status !== "ready" && "not ready" });
  await call("Media", "File type not allowed", "POST", "/v1/media", { body: { filename: "a.exe", mime: "application/x-msdownload", sizeBytes: 10 }, status: 400, code: "MEDIA_TYPE_UNSUPPORTED" });
  await call("Media", "Video over the Free plan's 100 MB", "POST", "/v1/media", { body: { filename: "a.mp4", mime: "video/mp4", sizeBytes: 101 * 1024 * 1024 }, status: 413, code: "MEDIA_TOO_LARGE" });
  await call("Media", "Unknown media id", "POST", `/v1/media/${missing}/complete`, { status: 404, code: "NOT_FOUND" });
  await call("Media", "Import: the page doesn't exist", "POST", "/v1/media/import", { body: { url: "https://prasaar.site/nope.png" }, status: 400, code: "MEDIA_FETCH_FAILED" });
  await call("Media", "Import: the server can't be reached", "POST", "/v1/media/import", { body: { url: "https://prasaar.site:4443/a.png" }, status: 400, code: "MEDIA_FETCH_FAILED" });
  await call("Media", "Import: private address blocked", "POST", "/v1/media/import", { body: { url: "https://127.0.0.1/a.png" }, status: 400, code: "MEDIA_URL_INVALID" });
  await call("Media", "Import: http address refused", "POST", "/v1/media/import", { body: { url: "http://prasaar.site/apple-icon" }, status: 400, code: "MEDIA_URL_INVALID" });

  // ---------- creating posts ----------
  const draft = await call("Posts", "Create a draft", "POST", "/v1/posts", { body: { content: "Draft from the API", platforms: ["mastodon"] }, status: 201, check: (b) => b.status !== "draft" && "not a draft" });
  const scheduledBody = { content: "Site visits open this Sunday!", platforms: ["mastodon"], media: [imported.body.media.id], scheduledAt: inDays(3) };
  const scheduled = await call("Posts", "Schedule a post with a photo", "POST", "/v1/posts", { body: scheduledBody, headers: { "Idempotency-Key": "launch-post-1" }, status: 201, doc: "POST /posts", check: (b) => b.status !== "scheduled" && "not scheduled" });
  await call("Posts", "Same Idempotency-Key and body: no second post", "POST", "/v1/posts", { body: scheduledBody, headers: { "Idempotency-Key": "launch-post-1" }, status: 201, check: (b) => b.id !== scheduled.body.id && "made a second post" });
  await call("Posts", "Same Idempotency-Key, different body", "POST", "/v1/posts", { body: { ...scheduledBody, content: "changed" }, headers: { "Idempotency-Key": "launch-post-1" }, status: 422, code: "IDEMPOTENCY_KEY_REUSED" });
  await call("Posts", "Queue without posting times", "POST", "/v1/posts", { body: { content: "Queued", platforms: ["mastodon"], queue: true }, status: 400, code: "QUEUE_NO_SLOTS" });
  await updateSlots(ctx, channel.id, [1, 3, 5].map((day) => ({ day, time: "10:00" })));
  await call("Posts", "Queue into the next free slot", "POST", "/v1/posts", { body: { content: "Queued post", platforms: ["mastodon"], queue: true }, status: 201, check: (b) => b.status !== "scheduled" && "not scheduled" });
  await call("Posts", "Create with mediaUrls", "POST", "/v1/posts", { body: { content: "Photo from a link", channels: [channel.id], mediaUrls: [PHOTO] }, status: 201, check: (b) => b.media.length !== 1 && "photo missing" });
  const now = await call("Posts", "Publish now, with a first comment", "POST", "/v1/posts", { body: { content: "Hello from the API", platforms: ["mastodon"], firstComment: "Link in bio", publishNow: true }, status: 201 });
  await settled(now.body.id, ["scheduled", "publishing"]);

  // ---------- refusals ----------
  await call("Posts", "Body isn't JSON", "POST", "/v1/posts", { raw: "{oops", status: 400, code: "INVALID_JSON" });
  await call("Posts", "Unknown field", "POST", "/v1/posts", { body: { content: "hi", text: "hi" }, status: 400, code: "INVALID_REQUEST" });
  await call("Posts", "Time without an offset", "POST", "/v1/posts", { body: { content: "hi", platforms: ["mastodon"], scheduledAt: "2026-12-20T10:00:00" }, status: 400, code: "INVALID_REQUEST" });
  await call("Posts", "Two time options at once", "POST", "/v1/posts", { body: { content: "hi", platforms: ["mastodon"], publishNow: true, queue: true }, status: 400, code: "AMBIGUOUS_TIME" });
  await call("Posts", "Time in the past", "POST", "/v1/posts", { body: { content: "hi", platforms: ["mastodon"], scheduledAt: "2025-01-01T10:00:00+05:30" }, status: 400, code: "SCHEDULED_TIME_IN_PAST" });
  await call("Posts", "More than 30 days ahead on Free", "POST", "/v1/posts", { body: { content: "hi", platforms: ["mastodon"], scheduledAt: inDays(45) }, status: 400, code: "SCHEDULE_TOO_FAR" });
  await call("Posts", "Platform not connected", "POST", "/v1/posts", { body: { content: "hi", platforms: ["linkedin"] }, status: 400, code: "CHANNEL_NOT_CONNECTED" });
  await call("Posts", "YouTube is dashboard only", "POST", "/v1/posts", { body: { content: "hi", platforms: ["youtube"] }, status: 400, code: "INVALID_REQUEST" });
  await call("Posts", "No account chosen", "POST", "/v1/posts", { body: { content: "hi", publishNow: true }, status: 400, code: "NO_CHANNELS" });
  await call("Posts", "Malformed channel id", "POST", "/v1/posts", { body: { content: "hi", channels: ["abc"] }, status: 400, code: "INVALID_ID" });
  await call("Posts", "Channel from another workspace", "POST", "/v1/posts", { body: { content: "hi", channels: [missing] }, status: 400, code: "CHANNEL_NOT_FOUND" });
  await call("Posts", "Malformed media id", "POST", "/v1/posts", { body: { content: "hi", media: ["abc"] }, status: 400, code: "MEDIA_NOT_FOUND" });
  await call("Posts", "Unknown media id", "POST", "/v1/posts", { body: { content: "hi", media: [missing] }, status: 400, code: "MEDIA_NOT_FOUND" });
  await call("Posts", "Text too long for the platform", "POST", "/v1/posts", { body: { content: "x".repeat(600), platforms: ["mastodon"], publishNow: true }, status: 422, code: "VALIDATION_FAILED" });
  await call("Posts", "Viewer can't create posts", "POST", "/v1/posts", { key: keys.viewer.key, body: { content: "hi" }, status: 403, code: "FORBIDDEN" });

  // ---------- reading and changing ----------
  await call("Posts", "Get a published post", "GET", `/v1/posts/${now.body.id}`, { status: 200, doc: "GET /posts/{id}", check: (b) => (b.status !== "published" || !b.deliveries[0].permalink) && `status is ${b.status}` });
  await call("Posts", "List posts", "GET", "/v1/posts?limit=2", { status: 200, doc: "GET /posts", check: (b) => (b.posts.length !== 2 || !b.nextCursor) && "paging is wrong" }).then((r) =>
    call("Posts", "Next page with cursor", "GET", `/v1/posts?limit=2&cursor=${r.body.nextCursor}`, { status: 200, check: (b) => (!b.posts.length || b.posts.some((p: { id: string }) => r.body.posts.some((q: { id: string }) => q.id === p.id))) && "page repeats posts" }),
  );
  await call("Posts", "Filter by status, platform and dates", "GET", `/v1/posts?status=scheduled&platform=mastodon&from=${encodeURIComponent(inDays(2))}&to=${encodeURIComponent(inDays(4))}`, { status: 200, check: (b) => !b.posts.some((p: { id: string }) => p.id === scheduled.body.id) && "scheduled post missing" });
  await call("Posts", "Unknown status filter", "GET", "/v1/posts?status=sent", { status: 400, code: "INVALID_REQUEST" });
  await call("Posts", "Malformed cursor", "GET", "/v1/posts?cursor=abc", { status: 400, code: "INVALID_REQUEST" });
  await call("Posts", "Change only the text", "PATCH", `/v1/posts/${scheduled.body.id}`, { body: { content: "Site visits open this Saturday!" }, status: 200, doc: "PATCH /posts/{id}", check: (b) => (b.scheduledAt !== scheduled.body.scheduledAt || b.media.length !== 1) && "other fields changed" });
  await call("Posts", "Turn a draft into a scheduled post", "PATCH", `/v1/posts/${draft.body.id}`, { body: { scheduledAt: inDays(5) }, status: 200, check: (b) => b.status !== "scheduled" && "not scheduled" });
  await call("Posts", "Edit after publishing", "PATCH", `/v1/posts/${now.body.id}`, { body: { content: "too late" }, status: 409, code: "POST_NOT_EDITABLE" });
  await call("Posts", "Delete a post", "DELETE", `/v1/posts/${draft.body.id}`, { status: 200, doc: "DELETE /posts/{id}", check: (b) => b.deleted !== true && "not deleted" });
  await call("Posts", "Get a deleted post", "GET", `/v1/posts/${draft.body.id}`, { status: 404, code: "NOT_FOUND" });
  await call("Posts", "Malformed post id", "GET", "/v1/posts/abc", { status: 404, code: "NOT_FOUND" });

  // ---------- retry ----------
  await call("Posts", "Retry when nothing failed", "POST", `/v1/posts/${now.body.id}/retry`, { status: 409, code: "NOTHING_TO_RETRY" });
  rejectPosts = true;
  const failing = await call("Posts", "Publish now while the platform refuses", "POST", "/v1/posts", { body: { content: "Will fail first", platforms: ["mastodon"], publishNow: true }, status: 201 });
  await settled(failing.body.id, ["scheduled", "publishing"]);
  await call("Posts", "Failed post shows the platform's reason", "GET", `/v1/posts/${failing.body.id}`, { status: 200, check: (b) => (b.status !== "failed" || !b.deliveries[0].error) && `status is ${b.status}` });
  rejectPosts = false;
  await call("Posts", "Retry the failed post", "POST", `/v1/posts/${failing.body.id}/retry`, { status: 200, doc: "POST /posts/{id}/retry" });
  await settled(failing.body.id, ["scheduled", "publishing"]);
  await call("Posts", "Retried post is published", "GET", `/v1/posts/${failing.body.id}`, { status: 200, check: (b) => b.status !== "published" && `status is ${b.status}` });

  // ---------- analytics ----------
  await collectAnalytics({ workspaceId: home.toString(), minAgeMs: 0, budgetMs: 20_000 });
  await call("Analytics", "Last 7 days", "GET", "/v1/analytics?range=7", { status: 200, doc: "GET /analytics", check: (b) => (b.totals.likes !== 84 || b.followers.now !== 1280) && `likes ${b.totals.likes}, followers ${b.followers.now}` });
  await call("Analytics", "Default range is 30 days", "GET", "/v1/analytics", { status: 200, check: (b) => b.rangeDays !== 30 && "wrong range" });
  await call("Analytics", "Range that isn't 7, 30 or 90", "GET", "/v1/analytics?range=15", { status: 400, code: "INVALID_REQUEST" });

  // ---------- MCP ----------
  let rpcId = 0;
  const rpc = (name: string, method: string, params: unknown, o: Partial<Opts> = {}) =>
    call("MCP", name, "POST", "/mcp", { key: keys.all.key, status: 200, ...o, body: { jsonrpc: "2.0", id: ++rpcId, method, params } });
  const tool = (name: string, args: Record<string, unknown>, o: Partial<Opts> & { title?: string; fails?: boolean } = {}) =>
    rpc(o.title ?? name, "tools/call", { name, arguments: args }, {
      ...o,
      check: (b) => (Boolean(b.result?.isError) !== Boolean(o.fails) ? b.result?.content?.[0]?.text ?? "no result" : o.check?.(b.result.structuredContent ?? b.result.content[0].text)),
    });

  await rpc("initialize", "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } }, { check: (b) => b.result.serverInfo.name !== "prasaar" && "wrong server" });
  const list = await rpc("tools/list", "tools/list", {}, { check: (b) => b.result.tools.length !== 14 && "expected 14 tools" });
  await tool("list_workspaces", {}, { check: (r) => r.workspaces.length !== 2 && "expected 2" });
  await tool("get_account", { workspace: "Acme Realty" }, { check: (r) => r.plan.name !== "Free" && "wrong plan" });
  await tool("list_channels", { workspace: "Acme Realty" }, { check: (r) => r.channels.length !== 1 && "expected 1" });
  await tool("get_platform_rules", {}, { check: (r) => r.platforms.length !== 6 && "expected 6" });
  const viaMcp = await tool("create_post", { workspace: "Acme Realty", content: "From an AI assistant", platforms: ["mastodon"], idempotencyKey: "agent-1" }, { doc: "mcp", check: (r) => r.status !== "draft" && "not a draft" });
  const mcpPost = viaMcp.body.result?.structuredContent?.id as string;
  await tool("create_post", { workspace: "Acme Realty", content: "From an AI assistant", platforms: ["mastodon"], idempotencyKey: "agent-1" }, { title: "create_post again with the same idempotencyKey", check: (r) => r.id !== mcpPost && "made a second post" });
  await tool("list_posts", { workspace: "Acme Realty", status: "draft" }, { check: (r) => !r.posts.some((p: { id: string }) => p.id === mcpPost) && "post missing" });
  await tool("get_post", { workspace: "Acme Realty", postId: mcpPost }, { check: (r) => r.source !== "mcp" && "wrong source" });
  await tool("update_post", { workspace: "Acme Realty", postId: mcpPost, scheduledAt: inDays(6) }, { check: (r) => r.status !== "scheduled" && "not scheduled" });
  await tool("import_media", { workspace: "Acme Realty", url: PHOTO }, { check: (r) => r.media.status !== "ready" && "not ready" });
  const up = await tool("create_media_upload", { workspace: "Acme Realty", filename: "a.png", mime: "image/png", sizeBytes: png.length });
  const target = up.body.result.structuredContent;
  await fetch(target.upload.url, { method: "PUT", headers: target.upload.headers, body: png });
  await tool("complete_media_upload", { workspace: "Acme Realty", mediaId: target.media.id }, { check: (r) => r.media.status !== "ready" && "not ready" });
  await tool("get_analytics", { workspace: "Acme Realty", rangeDays: 7 }, { check: (r) => r.totals.posts !== 2 && `posts ${r.totals.posts}` });
  rejectPosts = true;
  const failing2 = await tool("create_post", { workspace: "Acme Realty", content: "Fails, then retried", platforms: ["mastodon"], publishNow: true }, { title: "create_post with publishNow" });
  const failing2Id = failing2.body.result.structuredContent.id as string;
  await settled(failing2Id, ["scheduled", "publishing"]);
  rejectPosts = false;
  await tool("retry_post", { workspace: "Acme Realty", postId: failing2Id });
  await settled(failing2Id, ["scheduled", "publishing"]);
  await tool("delete_post", { workspace: "Acme Realty", postId: mcpPost }, { check: (r) => r.deleted !== true && "not deleted" });
  await tool("get_post", { workspace: "Acme Realty", postId: mcpPost }, { title: "get_post after deleting it", fails: true });
  await tool("create_post", { workspace: "Someone Else", content: "hi" }, { title: "create_post in a workspace the key can't use", fails: true });
  await tool("no_such_tool", {}, { title: "Unknown tool", fails: true });
  await rpc("No key", "tools/list", {}, { key: null, status: 401, code: "UNAUTHORIZED" });

  // ---------- limits ----------
  await upsertChannels(ctx, [account("Two", "two"), account("Three", "three")]);
  let left = 25;
  while (left-- > 0) {
    const r = await fetch(`${ORIGIN}/api/v1/posts`, { method: "POST", headers: { Authorization: `Bearer ${keys.one.key}`, "Content-Type": "application/json" }, body: JSON.stringify({ content: "Filler", channels: [channel.id], scheduledAt: inDays(3) }) });
    if (r.status !== 201) break;
  }
  await call("Limits", "21st post of the month on Free", "POST", "/v1/posts", { body: { content: "One too many", channels: [channel.id], scheduledAt: inDays(3) }, status: 402, code: "POST_LIMIT" });
  await Promise.all(Array.from({ length: 300 }, () => fetch(`${ORIGIN}/api/v1/platforms`, { headers: { Authorization: `Bearer ${keys.busy.key}` } }).then((r) => r.arrayBuffer())));
  const limited = await call("Limits", "301st request in a minute", "GET", "/v1/platforms", { key: keys.busy.key, status: 429, code: "RATE_LIMITED" });
  if (!limited.headers.get("retry-after")) console.log("    no Retry-After header");

  // ---------- live API, no key ----------
  const live: Entry[] = [];
  const probe = async (name: string, method: string, path: string, want: number) => {
    const t = performance.now();
    const res = await fetch(`${LIVE}${path}`, { method, redirect: "manual", headers: { "Content-Type": "application/json" }, body: method === "POST" || method === "PATCH" ? "{}" : undefined });
    const text = await res.text();
    const ok = res.status === want;
    live.push({ group: "Live", name, method, path, status: res.status, ms: Math.round(performance.now() - t), ok, problem: ok ? undefined : `expected ${want}` });
    console.log(`${ok ? "✓" : "✗"} Live: ${method} ${path} → ${res.status}${ok ? "" : ` ${text.slice(0, 200)}`}`);
  };
  if (!process.argv.includes("--no-live")) {
    await probe("API index", "GET", "/", 200);
    await probe("OpenAPI file", "GET", "/v1/openapi.json", 200);
    for (const [m, p] of [["GET", "/me"], ["GET", "/workspaces"], ["GET", "/channels"], ["GET", "/platforms"], ["POST", "/posts"], ["GET", "/posts"], ["GET", `/posts/${missing}`], ["PATCH", `/posts/${missing}`], ["DELETE", `/posts/${missing}`], ["POST", `/posts/${missing}/retry`], ["POST", "/media/import"], ["POST", "/media"], ["POST", `/media/${missing}/complete`], ["GET", "/analytics"]]) {
      await probe("Refused without a key", m, `/v1${p}`, 401);
    }
    await probe("MCP refused without a key", "POST", "/mcp", 401);
  }

  const { writeDoc } = await import("./api-doc");
  await writeDoc({ entries, live, tools: list.body.result.tools, origin: ORIGIN, secrets: Object.values(keys).map((k) => k.key) });
} finally {
  server.kill();
  fake.close();
  for (const id of [home, client._id]) rmSync(`.storage/media/${id}`, { recursive: true, force: true });
  await conn.dropDatabase();
  await conn.close();
}

const failed = entries.filter((e) => !e.ok);
if (/\[api\]|Error:/.test(serverLog)) console.log(`\nServer log:\n${serverLog.split("\n").filter((l) => /\[api\]|Error/.test(l)).slice(0, 10).join("\n")}`);
console.log(`\n${entries.length - failed.length} of ${entries.length} local checks passed.`);
process.exit(failed.length ? 1 : 0);
