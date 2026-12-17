// Client-safe API reference: one source for the /docs page, /docs.md, /llms.txt and OpenAPI.

export interface Endpoint {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  summary: string;
  detail?: string;
  example?: string;
  /** Success status; 200 unless set. */
  status?: 201;
  query?: { name: string; about: string; values?: readonly (string | number)[] }[];
}

const GROUP_STATUS_VALUES = ["draft", "scheduled", "publishing", "published", "partially_published", "failed"] as const;
const PLATFORM_VALUES = ["instagram", "facebook", "linkedin", "telegram", "bluesky", "mastodon"] as const;

export const ENDPOINTS: Endpoint[] = [
  { method: "GET", path: "/me", summary: "The workspace this key acts in, your role, timezone and plan limits." },
  { method: "GET", path: "/workspaces", summary: "Workspaces this key can act in (agencies: every client)." },
  { method: "GET", path: "/channels", summary: "Connected accounts with id, platform, name and status. YouTube channels aren't listed." },
  { method: "GET", path: "/platforms", summary: "Rules per platform: text limits, media types and counts, formats." },
  {
    method: "POST",
    path: "/posts",
    summary: "Create a post: draft, scheduled, queued or published now.",
    status: 201,
    detail: "Send an Idempotency-Key header so a retry never creates a second post. Returns 201 with the post.",
  },
  {
    method: "GET",
    path: "/posts",
    summary: "List posts, newest first. Posts that go to YouTube aren't included.",
    detail: "Query: status, platform, from, to (ISO 8601), limit (≤100), cursor.",
    query: [
      { name: "status", about: "Only posts in this state.", values: GROUP_STATUS_VALUES },
      { name: "platform", about: "Only posts going to this platform.", values: PLATFORM_VALUES },
      { name: "from", about: "Scheduled on or after this time (ISO 8601 with offset)." },
      { name: "to", about: "Scheduled on or before this time (ISO 8601 with offset)." },
      { name: "limit", about: "Posts per page, 1 to 100. Default 25." },
      { name: "cursor", about: "nextCursor from the previous page." },
    ],
  },
  { method: "GET", path: "/posts/{id}", summary: "One post with each account's delivery status, permalink, error and stats." },
  { method: "PATCH", path: "/posts/{id}", summary: "Change a draft or scheduled post. Only the fields you send change." },
  { method: "DELETE", path: "/posts/{id}", summary: "Delete a post. Copies already published stay on the platforms." },
  { method: "POST", path: "/posts/{id}/retry", summary: "Retry every failed delivery of a post." },
  { method: "POST", path: "/media/import", summary: "Copy a public https image, video or PDF into the media library.", example: `{ "url": "https://example.com/photo.jpg" }`, status: 201 },
  {
    method: "POST",
    path: "/media",
    summary: "Start an upload of a local file: returns a media id and a signed PUT URL.",
    example: `{ "filename": "reel.mp4", "mime": "video/mp4", "sizeBytes": 18234567 }`,
    status: 201,
  },
  { method: "POST", path: "/media/{id}/complete", summary: "After the PUT: checks the file and marks it ready to attach." },
  { method: "GET", path: "/analytics", summary: "Likes, comments, shares, views, reach, followers and top posts, without YouTube.", detail: "Query: range = 7, 30 or 90 (days).", query: [{ name: "range", about: "Days to cover. Default 30.", values: [7, 30, 90] }] },
];

export const POST_FIELDS: { name: string; type: string; about: string }[] = [
  { name: "content", type: "string", about: "The post text, shared by every account." },
  { name: "platforms", type: "string[]", about: "Platform names (instagram, facebook, linkedin, telegram, bluesky, mastodon): every active account on them. YouTube is dashboard only." },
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
      'Per platform, e.g. { "linkedin": { "content": "…" }, "instagram": { "format": "reel" } }.',
  },
];

export const ERROR_CODES: { code: string; status: number; about: string }[] = [
  { code: "UNAUTHORIZED", status: 401, about: "Missing, unknown or revoked key." },
  { code: "FORBIDDEN", status: 403, about: "Your role in this workspace can't do that (e.g. a viewer creating posts)." },
  { code: "DASHBOARD_ONLY", status: 403, about: "The channel or post is on YouTube, which works only from the dashboard." },
  { code: "NO_WORKSPACE", status: 403, about: "The key's owner no longer belongs to its workspace." },
  { code: "WORKSPACE_NOT_FOUND", status: 404, about: "The workspace you named isn't one this key can use." },
  { code: "NOT_FOUND", status: 404, about: "No post or media with that id in this workspace." },
  { code: "INVALID_JSON", status: 400, about: "The body isn't valid JSON." },
  { code: "INVALID_REQUEST", status: 400, about: "A field is missing, has the wrong type, or isn't a known field." },
  { code: "VALIDATION_FAILED", status: 422, about: "The post breaks a platform's rules. details lists the problems per account." },
  { code: "CHANNEL_NOT_CONNECTED", status: 400, about: "No active account on a platform you named." },
  { code: "CHANNEL_NOT_ACTIVE", status: 400, about: "An account needs to be reconnected in the dashboard first (409 when retrying)." },
  { code: "CHANNEL_NOT_FOUND", status: 400, about: "A channel id isn't in this workspace. INVALID_ID means it isn't an id at all." },
  { code: "NO_CHANNELS", status: 400, about: "A post with a time needs at least one account." },
  { code: "AMBIGUOUS_TIME", status: 400, about: "More than one of scheduledAt, publishNow, queue, draft." },
  { code: "SCHEDULED_TIME_IN_PAST", status: 400, about: "scheduledAt has already passed." },
  { code: "QUEUE_NO_SLOTS", status: 400, about: "No posting times are set on the Queue page. QUEUE_FULL: none free in the next 90 days." },
  { code: "POST_NOT_EDITABLE", status: 409, about: "The post is publishing or already published." },
  { code: "POST_PUBLISHING", status: 409, about: "Can't delete a post while it is being sent. Try again in a minute." },
  { code: "NOTHING_TO_RETRY", status: 409, about: "None of the post's deliveries have failed." },
  { code: "MEDIA_TYPE_UNSUPPORTED", status: 400, about: "Not a JPEG, PNG, GIF, WebP, MP4, MOV or PDF." },
  { code: "MEDIA_TOO_LARGE", status: 413, about: "Over the limit: images 20 MB, PDFs 100 MB, videos per plan (Free: 100 MB)." },
  { code: "MEDIA_NOT_FOUND", status: 400, about: "An attached media id doesn't exist in this workspace." },
  { code: "MEDIA_NOT_READY", status: 400, about: "An attached file hasn't finished uploading." },
  { code: "UPLOAD_MISSING", status: 409, about: "complete was called before the file arrived." },
  { code: "MEDIA_URL_INVALID", status: 400, about: "A media URL isn't a public https link." },
  { code: "MEDIA_FETCH_FAILED", status: 400, about: "A media URL didn't return a file." },
  { code: "IDEMPOTENCY_IN_PROGRESS", status: 409, about: "The first request with this Idempotency-Key is still running." },
  { code: "IDEMPOTENCY_KEY_REUSED", status: 422, about: "That Idempotency-Key was used for a different request." },
  { code: "CHANNEL_LIMIT", status: 402, about: "The plan's connected-account limit is reached (Free: 3)." },
  { code: "POST_LIMIT", status: 402, about: "The plan's posts this month are used up (Free: 20)." },
  { code: "SCHEDULE_TOO_FAR", status: 400, about: "scheduledAt is further ahead than the plan allows (Free: 30 days)." },
  { code: "RATE_LIMITED", status: 429, about: "Over 300 requests a minute for this key. Wait for Retry-After seconds." },
  { code: "INTERNAL", status: 500, about: "A fault on our side. Safe to retry with the same Idempotency-Key." },
];

export function docsMarkdown(base: string, apiRoot: string): string {
  const api = `${apiRoot}/v1`;
  return `# Prasaar API and MCP

Prasaar schedules and publishes social media posts to LinkedIn, Telegram, Bluesky and Mastodon. Facebook Pages and Instagram are coming soon, once Meta approves the app. The Free plan includes 3 connected accounts and 20 posts a month, API and MCP included.

YouTube isn't available through the API or MCP: neither can read a channel's data or upload to it. A person schedules YouTube videos in the dashboard.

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

Leave out every time field for a draft. Instagram needs media. Check limits with GET /platforms.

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
