// Client-safe API reference: one source for the /docs page, /docs.md, /llms.txt and OpenAPI.

export interface Endpoint {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  summary: string;
  detail?: string;
  example?: string;
}

export const ENDPOINTS: Endpoint[] = [
  { method: "GET", path: "/me", summary: "The workspace this key acts in, your role, timezone and plan limits." },
  { method: "GET", path: "/workspaces", summary: "Workspaces this key can act in (agencies: every client)." },
  { method: "GET", path: "/channels", summary: "Connected accounts with id, platform, name and status." },
  { method: "GET", path: "/platforms", summary: "Rules per platform: text limits, media types and counts, formats." },
  {
    method: "POST",
    path: "/posts",
    summary: "Create a post: draft, scheduled, queued or published now.",
    detail: "Send an Idempotency-Key header so a retry never creates a second post. Returns 201 with the post.",
  },
  { method: "GET", path: "/posts", summary: "List posts, newest first.", detail: "Query: status, platform, from, to (ISO 8601), limit (≤100), cursor." },
  { method: "GET", path: "/posts/{id}", summary: "One post with each account's delivery status, permalink, error and stats." },
  { method: "PATCH", path: "/posts/{id}", summary: "Change a draft or scheduled post. Only the fields you send change." },
  { method: "DELETE", path: "/posts/{id}", summary: "Delete a post. Copies already published stay on the platforms." },
  { method: "POST", path: "/posts/{id}/retry", summary: "Retry every failed delivery of a post." },
  { method: "POST", path: "/media/import", summary: "Copy a public https image, video or PDF into the media library.", example: `{ "url": "https://example.com/photo.jpg" }` },
  {
    method: "POST",
    path: "/media",
    summary: "Start an upload of a local file: returns a media id and a signed PUT URL.",
    example: `{ "filename": "reel.mp4", "mime": "video/mp4", "sizeBytes": 18234567 }`,
  },
  { method: "POST", path: "/media/{id}/complete", summary: "After the PUT: checks the file and marks it ready to attach." },
  { method: "GET", path: "/analytics", summary: "Likes, comments, shares, views, reach, followers and top posts.", detail: "Query: range = 7, 30 or 90 (days)." },
];

export const POST_FIELDS: { name: string; type: string; about: string }[] = [
  { name: "content", type: "string", about: "The post text, shared by every account." },
  { name: "platforms", type: "string[]", about: "Platform names (instagram, facebook, linkedin, youtube, telegram, bluesky, mastodon): every active account on them." },
  { name: "channels", type: "string[]", about: "Or exact channel ids from GET /channels." },
  { name: "mediaUrls", type: "string[]", about: "Up to 10 public https URLs, downloaded and attached." },
  { name: "media", type: "string[]", about: "Or media ids you uploaded or imported." },
  { name: "scheduledAt", type: "ISO 8601", about: "Publish at this time. Include an offset, e.g. 2026-12-20T09:00:00+05:30." },
  { name: "publishNow", type: "boolean", about: "Publish immediately." },
  { name: "queue", type: "boolean", about: "Take the next free slot from the workspace's posting times." },
  { name: "draft", type: "boolean", about: "Save as a draft. Also the default when no time field is given." },
  { name: "firstComment", type: "string", about: "Posted as the first comment right after publishing, where supported." },
  {
    name: "platformSettings",
    type: "object",
    about:
      'Per platform, e.g. { "linkedin": { "content": "…" }, "instagram": { "format": "reel" }, "youtube": { "title": "…", "privacy": "unlisted", "format": "reel", "tags": ["…"] } }.',
  },
];

export const ERROR_CODES: { code: string; status: number; about: string }[] = [
  { code: "UNAUTHORIZED", status: 401, about: "Missing, unknown or revoked key." },
  { code: "FORBIDDEN", status: 403, about: "Your role in this workspace can't do that (e.g. a viewer creating posts)." },
  { code: "WORKSPACE_NOT_FOUND", status: 404, about: "The workspace you named isn't one this key can use." },
  { code: "INVALID_REQUEST", status: 400, about: "A field is missing, has the wrong type, or isn't a known field." },
  { code: "VALIDATION_FAILED", status: 422, about: "The post breaks a platform's rules. details lists the problems per account." },
  { code: "CHANNEL_NOT_CONNECTED", status: 400, about: "No active account on a platform you named." },
  { code: "AMBIGUOUS_TIME", status: 400, about: "More than one of scheduledAt, publishNow, queue, draft." },
  { code: "IDEMPOTENCY_KEY_REUSED", status: 422, about: "That Idempotency-Key was used for a different request." },
  { code: "CHANNEL_LIMIT", status: 402, about: "The plan's connected-account limit is reached (Free: 3)." },
  { code: "POST_LIMIT", status: 402, about: "The plan's posts this month are used up (Free: 20)." },
  { code: "SCHEDULE_TOO_FAR", status: 400, about: "scheduledAt is further ahead than the plan allows (Free: 30 days)." },
  { code: "RATE_LIMITED", status: 429, about: "Over 300 requests a minute for this key. Wait for Retry-After seconds." },
];

export function docsMarkdown(base: string, apiRoot: string): string {
  const api = `${apiRoot}/v1`;
  return `# Prasaar API and MCP

Prasaar schedules and publishes social media posts to LinkedIn, YouTube, Telegram, Bluesky and Mastodon. Facebook Pages and Instagram are coming soon, once Meta approves the app. The Free plan includes 3 connected accounts and 20 posts a month, API and MCP included.

- REST base URL: ${api}
- MCP server (Streamable HTTP): ${apiRoot}/mcp
- OpenAPI: ${api}/openapi.json
- Human docs: ${base}/docs

## Before you start (a person must do this)

AI agents cannot create accounts, connect social accounts or make keys. The user does it once in the dashboard:

1. Sign up at ${base}/signup.
2. Connect accounts under Channels (OAuth in the browser).
3. Create a key under API (${base}/api-keys). It starts with pk_live_ and is shown once.

## Authentication

Send \`Authorization: Bearer pk_live_…\` (or \`X-Prasaar-Key: pk_live_…\`). A key acts as the person who made it, with their role in the workspace.

- Single-workspace keys always act in that workspace.
- "All my workspaces" keys (agencies) pick the workspace per request with the \`X-Prasaar-Workspace\` header (id or exact name) or \`?workspace=\`. List them with GET /workspaces.
- Limit: 300 requests a minute per key.

## Endpoints

${ENDPOINTS.map((e) => `- \`${e.method} ${e.path}\` — ${e.summary}${e.detail ? ` ${e.detail}` : ""}${e.example ? ` Body: \`${e.example}\`` : ""}`).join("\n")}

## Creating a post

POST ${api}/posts with JSON:

${POST_FIELDS.map((f) => `- \`${f.name}\` (${f.type}): ${f.about}`).join("\n")}

Leave out every time field for a draft. Instagram and YouTube need media. Check limits with GET /platforms.

\`\`\`bash
curl ${api}/posts \\
  -H "Authorization: Bearer pk_live_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: launch-post-1" \\
  -d '{"content":"Site visits open this Sunday!","platforms":["linkedin","bluesky"],"mediaUrls":["https://example.com/photo.jpg"],"scheduledAt":"2026-12-20T10:00:00+05:30"}'
\`\`\`

The response has the post \`id\`, \`status\` (draft, scheduled, publishing, published, partially_published, failed) and \`deliveries\` per account with \`status\`, \`permalink\` and \`error\`.

## Uploading local files

1. POST /media with filename, mime, sizeBytes → { media.id, upload.url, upload.headers }.
2. PUT the bytes to upload.url with exactly upload.headers.
3. POST /media/{id}/complete. Then pass the id in \`media\`.

Public files are simpler: pass them in \`mediaUrls\`, or POST /media/import.

## Errors

Errors are \`{ "error": { "code", "message", "field", "details" } }\`.

${ERROR_CODES.map((e) => `- ${e.code} (${e.status}): ${e.about}`).join("\n")}

## MCP

Server URL: ${apiRoot}/mcp — Streamable HTTP, stateless, JSON responses. Auth header as above.

Claude Code:

\`\`\`bash
claude mcp add --transport http prasaar ${apiRoot}/mcp --header "Authorization: Bearer pk_live_YOUR_KEY"
\`\`\`

Other clients (Cursor, VS Code, Codex CLI, Claude Desktop via mcp-remote): see ${base}/docs#mcp.

Tools: list_workspaces, get_account, list_channels, get_platform_rules, list_posts, get_post, create_post, update_post, delete_post, retry_post, import_media, create_media_upload, complete_media_upload, get_analytics. Each takes an optional \`workspace\` (id or name) for agency keys. Confirm with the user before publishNow or delete_post.
`;
}
