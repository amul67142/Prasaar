// End-to-end check of the public REST API (/api/v1) and the MCP server (/api/mcp), calling the
// real route handlers against a scratch database. Nothing is published to any platform.
// Run: npm run api:check   (needs `npm run db:dev` running; uses a separate prasaar_apicheck database)
import assert from "node:assert/strict";

process.env.MONGODB_URI = (process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/prasaar").replace(/\/[^/]*$/, "/prasaar_apicheck");
const ok = (msg: string) => console.log(`✓ ${msg}`);

const { NextRequest } = await import("next/server");
const { db } = await import("@/lib/db/mongo");
const conn = (await db()).connection;
await conn.dropDatabase();

const { Member, Workspace } = await import("@/lib/db/models");
const { createUserWithWorkspace } = await import("@/lib/services/accounts");
const { upsertChannels } = await import("@/lib/services/channels");
const { createApiKey, revokeApiKey } = await import("@/lib/api/keys");
const me = await import("@/app/api/v1/me/route");
const workspaces = await import("@/app/api/v1/workspaces/route");
const channels = await import("@/app/api/v1/channels/route");
const posts = await import("@/app/api/v1/posts/route");
const post = await import("@/app/api/v1/posts/[id]/route");
const platforms = await import("@/app/api/v1/platforms/route");
const mcp = await import("@/app/api/mcp/route");

// An owner with two workspaces: their own, and an agency client.
const user = await createUserWithWorkspace({ email: "api@prasaar.test", name: "API Test", password: "not-used-here", emailVerified: true });
const home = user.lastWorkspaceId!;
const ctx = { userId: user._id, workspaceId: home, role: "owner" as const, timezone: "Asia/Kolkata" };
const client = await Workspace.create({ name: "Acme Client", ownerId: user._id, type: "client", timezone: "Asia/Kolkata" });
await Member.create({ workspaceId: client._id, userId: user._id, role: "editor" });
const masto = (id: string) => ({
  platform: "mastodon" as const,
  externalId: `${id}@test`,
  displayName: `Mastodon ${id}`,
  credentials: { accessToken: "x" },
  meta: { instance: "https://masto.example", accountId: id, username: id, maxChars: 500 },
});
const [homeChannel] = await upsertChannels(ctx, [masto("home")]);
await upsertChannels({ ...ctx, workspaceId: client._id }, [masto("acme")]);

const single = await createApiKey(ctx, { name: "script", scope: "workspace" });
const agency = await createApiKey(ctx, { name: "agency", scope: "all" });

const BASE = "https://prasaar.test";
type Init = { method?: string; body?: unknown; key?: string | null; headers?: Record<string, string> };
function request(path: string, init: Init = {}) {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...init.headers };
  if (init.key !== null) headers.Authorization = `Bearer ${init.key ?? single.key}`;
  return new NextRequest(`${BASE}${path}`, { method: init.method ?? "GET", headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) });
}
async function call(handler: (req: InstanceType<typeof NextRequest>, seg?: { params: Promise<Record<string, string>> }) => Promise<Response>, path: string, init: Init = {}, params?: Record<string, string>) {
  const res = await handler(request(path, init), params ? { params: Promise.resolve(params) } : undefined);
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : undefined };
}

// ---------- auth ----------
let r = await call(me.GET, "/api/v1/me", { key: null });
assert.equal(r.status, 401);
assert.equal(r.body.error.code, "UNAUTHORIZED");
r = await call(me.GET, "/api/v1/me", { key: "pk_live_not-a-real-key" });
assert.equal(r.status, 401);
r = await call(me.GET, "/api/v1/me", { key: null, headers: { "X-Prasaar-Key": single.key } });
assert.equal(r.status, 200);
assert.equal(r.body.workspace.id, home.toString());
assert.equal(r.body.plan.name, "Free");
assert.equal(r.body.plan.maxChannels, 3);
assert.equal(r.body.plan.postsPerMonth, 20);
ok("auth: missing and unknown keys get 401; Bearer and X-Prasaar-Key both work");

// ---------- channels, platforms ----------
r = await call(channels.GET, "/api/v1/channels");
assert.deepEqual(r.body.channels.map((c: { name: string }) => c.name), ["Mastodon home"]);
r = await call(platforms.GET, "/api/v1/platforms");
assert.equal(r.body.platforms.find((p: { platform: string }) => p.platform === "instagram").requiresMedia, true);
ok("channels list the key's workspace only; platform rules are exposed");

// ---------- posts ----------
r = await call(posts.POST, "/api/v1/posts", { method: "POST", body: { content: "Draft from the API", platforms: ["mastodon"] } });
assert.equal(r.status, 201, JSON.stringify(r.body));
assert.equal(r.body.status, "draft");
const draftId = r.body.id;
assert.match(r.body.url, /\/posts\//);

const later = new Date(Date.now() + 3 * 86_400_000).toISOString();
const scheduled = { content: "Scheduled via API", channels: [homeChannel.id], scheduledAt: later };
const first = await call(posts.POST, "/api/v1/posts", { method: "POST", body: scheduled, headers: { "Idempotency-Key": "launch-1" } });
const again = await call(posts.POST, "/api/v1/posts", { method: "POST", body: scheduled, headers: { "Idempotency-Key": "launch-1" } });
assert.equal(first.status, 201);
assert.equal(first.body.status, "scheduled");
assert.equal(again.body.id, first.body.id, "a retry with the same Idempotency-Key must not create a second post");
const reused = await call(posts.POST, "/api/v1/posts", { method: "POST", body: { ...scheduled, content: "different" }, headers: { "Idempotency-Key": "launch-1" } });
assert.equal(reused.status, 422);
assert.equal(reused.body.error.code, "IDEMPOTENCY_KEY_REUSED");
ok("create: drafts by default, scheduled with scheduledAt; Idempotency-Key replays retries and refuses a changed body");

r = await call(posts.POST, "/api/v1/posts", { method: "POST", body: { content: "x".repeat(600), platforms: ["mastodon"], publishNow: true } });
assert.equal(r.status, 422);
assert.equal(r.body.error.code, "VALIDATION_FAILED");
r = await call(posts.POST, "/api/v1/posts", { method: "POST", body: { content: "hi", platforms: ["instagram"] } });
assert.equal(r.body.error.code, "CHANNEL_NOT_CONNECTED");
r = await call(posts.POST, "/api/v1/posts", { method: "POST", body: { content: "hi", bogus: true } });
assert.equal(r.body.error.code, "INVALID_REQUEST");
r = await call(posts.POST, "/api/v1/posts", { method: "POST", body: { content: "hi", platforms: ["mastodon"], publishNow: true, scheduledAt: later } });
assert.equal(r.body.error.code, "AMBIGUOUS_TIME");
ok("create: platform rules, unconnected platforms, unknown fields and conflicting times are refused with clear codes");

r = await call(posts.GET, "/api/v1/posts?status=scheduled");
assert.equal(r.body.posts.length, 1);
assert.equal(r.body.posts[0].deliveries[0].channel, "Mastodon home");
r = await call(post.PATCH, `/api/v1/posts/${draftId}`, { method: "PATCH", body: { content: "Edited draft" } }, { id: draftId });
assert.equal(r.body.content, "Edited draft");
assert.equal(r.body.status, "draft");
r = await call(post.GET, `/api/v1/posts/${draftId}`, {}, { id: draftId });
assert.equal(r.body.content, "Edited draft");
r = await call(post.DELETE, `/api/v1/posts/${draftId}`, { method: "DELETE" }, { id: draftId });
assert.equal(r.body.deleted, true);
r = await call(post.GET, `/api/v1/posts/${draftId}`, {}, { id: draftId });
assert.equal(r.status, 404);
ok("list with filters, update only the given fields, get, delete");

// ---------- workspaces (agency) ----------
r = await call(channels.GET, "/api/v1/channels", { headers: { "X-Prasaar-Workspace": client._id.toString() } });
assert.equal(r.status, 404, "a single-workspace key can't reach another workspace");
r = await call(workspaces.GET, "/api/v1/workspaces", { key: agency.key });
assert.equal(r.body.workspaces.length, 2);
r = await call(channels.GET, "/api/v1/channels", { key: agency.key, headers: { "X-Prasaar-Workspace": "Acme Client" } });
assert.deepEqual(r.body.channels.map((c: { name: string }) => c.name), ["Mastodon acme"]);
r = await call(me.GET, "/api/v1/me?workspace=Acme%20Client", { key: agency.key });
assert.equal(r.body.role, "editor", "the key carries the owner's role in that workspace");
ok("agency key: lists every workspace, picks one by name or id; single-workspace keys stay locked to theirs");

// ---------- MCP ----------
async function rpc(body: unknown, key: string | null = agency.key) {
  const res = await mcp.POST(request("/api/mcp", { method: "POST", body, key }));
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : undefined };
}
let m = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "check", version: "1" } } });
assert.equal(m.body.result.protocolVersion, "2025-06-18");
assert.match(m.body.result.instructions, /list_channels/);
assert.equal((await rpc({ jsonrpc: "2.0", method: "notifications/initialized" })).status, 202);
m = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
const tools = m.body.result.tools as { name: string; inputSchema: { type: string } }[];
assert.ok(tools.length >= 14);
assert.ok(tools.every((t) => t.inputSchema.type === "object"));
m = await rpc({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "list_workspaces", arguments: {} } });
assert.equal(m.body.result.structuredContent.workspaces.length, 2);
m = await rpc({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "create_post", arguments: { workspace: "Acme Client", content: "From an agent", platforms: ["mastodon"], idempotencyKey: "agent-1" } } });
assert.equal(m.body.result.isError, undefined, JSON.stringify(m.body));
assert.equal(m.body.result.structuredContent.status, "draft");
const agentPost = m.body.result.structuredContent.id;
m = await rpc({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "list_posts", arguments: { workspace: "Acme Client" } } });
assert.equal(m.body.result.structuredContent.posts[0].id, agentPost);
m = await rpc({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "get_post", arguments: { workspace: "Acme Client", postId: "nope" } } });
assert.equal(m.body.result.isError, true);
m = await rpc([
  { jsonrpc: "2.0", id: 7, method: "ping" },
  { jsonrpc: "2.0", id: 8, method: "no/such" },
]);
assert.equal(m.body[0].result !== undefined, true);
assert.equal(m.body[1].error.code, -32601);
assert.equal((await rpc({ jsonrpc: "2.0", id: 9, method: "tools/list" }, null)).status, 401);
ok(`MCP: initialize, ${tools.length} tools with JSON schemas, calls across client workspaces, tool errors, batches, auth`);

// ---------- Free plan limits ----------
await upsertChannels(ctx, [masto("two"), masto("three")]);
await assert.rejects(() => upsertChannels(ctx, [masto("four")]), { code: "CHANNEL_LIMIT" });
await Workspace.updateOne({ _id: home }, { planId: "pro" });
await upsertChannels(ctx, [masto("four")]);
await Workspace.updateOne({ _id: home }, { planId: "beta" });
await upsertChannels(ctx, [masto("home")]); // over the limit, but this only reconnects
await assert.rejects(() => upsertChannels(ctx, [masto("five")]), { code: "CHANNEL_LIMIT" });
r = await call(posts.POST, "/api/v1/posts", { method: "POST", body: { content: "Too far", channels: [homeChannel.id], scheduledAt: new Date(Date.now() + 45 * 86_400_000).toISOString() } });
assert.equal(r.body.error.code, "SCHEDULE_TOO_FAR");
let refused;
for (let i = 0; i < 21 && !refused; i++) {
  r = await call(posts.POST, "/api/v1/posts", { method: "POST", body: { content: `Post ${i}`, channels: [homeChannel.id], scheduledAt: later } });
  if (r.status !== 201) refused = r;
}
assert.equal(refused?.status, 402);
assert.equal(refused?.body.error.code, "POST_LIMIT");
ok("Free plan: 3 accounts, 20 posts a month, 30 days ahead; old beta workspaces are on Free and can still reconnect");

// ---------- Facebook and Instagram wait for Meta ----------
const { closedPlatforms } = await import("@/lib/platforms/availability");
delete process.env.META_LIVE;
process.env.META_TESTERS = "reviewer@prasaar.test";
assert.deepEqual(closedPlatforms("someone@prasaar.test"), ["facebook", "instagram"]);
assert.deepEqual(closedPlatforms("Reviewer@prasaar.test"), []);
process.env.META_LIVE = "true";
assert.deepEqual(closedPlatforms(), []);
ok("Facebook and Instagram stay closed until META_LIVE=true, except for META_TESTERS");

// ---------- revoke ----------
await revokeApiKey(user._id, single.view.id);
r = await call(me.GET, "/api/v1/me");
assert.equal(r.status, 401);
ok("revoked keys stop working at once");

await conn.dropDatabase();
await conn.close();
console.log("\nAll API and MCP checks passed.");
