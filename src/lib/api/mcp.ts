import "server-only";
import { z } from "zod";
import { GROUP_STATUSES } from "../db/models";
import type { Ctx } from "../session";
import { errorBody } from "./http";
import { keyWorkspaces, resolveApiCtx, type ApiCaller } from "./keys";
import {
  analyticsOp,
  apiPlatform,
  apiPostSchema,
  assertObjectId,
  completeMediaOp,
  createMediaUploadOp,
  createPostOp,
  deletePostOp,
  getAccount,
  getPostOp,
  importMediaFromUrl,
  listChannelsOp,
  listPostsOp,
  platformRules,
  retryPostOp,
  updatePostOp,
} from "./ops";
import { withIdempotency } from "./http";

// A stateless MCP server (Streamable HTTP, JSON responses). Every tool runs the same
// operations as the REST API, with the key owner's permissions in the chosen workspace.

export const SUPPORTED_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

export const SERVER_INSTRUCTIONS = `Prasaar schedules and publishes social media posts to Instagram, Facebook Pages, LinkedIn, Telegram, Bluesky and Mastodon.

How to work with it:
- Start with list_channels to see the connected accounts. Accounts are connected by the user in the Prasaar dashboard, never through these tools.
- To post, call create_post with the text and either channel ids or platform names. Omit every time field to save a draft; use scheduledAt (ISO 8601 with a timezone), queue (next free slot) or publishNow.
- Confirm with the user before using publishNow or deleting anything: published posts go out immediately and publicly.
- YouTube isn't available here. If the user asks for it, tell them to post to YouTube themselves in the Prasaar dashboard.
- Instagram needs media. Pass public image or video URLs in mediaUrls, or upload with create_media_upload then complete_media_upload.
- Call get_platform_rules if unsure about character limits, media types or formats (Reels, Stories).
- Pass an idempotencyKey (any unique string) to create_post so a retried call never posts twice.
- Times: the workspace timezone is in get_account; scheduledAt must include an offset, e.g. 2026-12-20T09:00:00+05:30.
- Agencies: a key can cover several client workspaces. Call list_workspaces, then pass workspace (id or name) to every other tool.`;

type Tool = {
  name: string;
  title: string;
  description: string;
  schema: z.ZodObject;
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
  run: (args: { ctx: Ctx; caller: ApiCaller; input: Record<string, unknown> }) => Promise<unknown>;
  /** Tools that work across workspaces skip resolving one. */
  noWorkspace?: boolean;
};

const workspace = z.string().optional().describe("Client workspace id or exact name, for keys that cover several workspaces. Omit to use the key's default.");
const postId = z.string().describe("Post id from create_post or list_posts.");

const postFields = {
  content: z.string().max(70000).optional().describe("The post text, shared by every account unless platformSettings overrides it."),
  channels: z.array(z.string()).optional().describe("Channel ids from list_channels."),
  platforms: z.array(apiPlatform).optional().describe("Or name platforms instead: every active account on them is used."),
  media: z.array(z.string()).optional().describe("Media ids from the library or an upload."),
  mediaUrls: z.array(z.url()).max(10).optional().describe("Public https image/video/PDF URLs to download and attach."),
  firstComment: z.string().max(5000).optional().describe("Posted as the first comment right after publishing (where the platform supports it)."),
  scheduledAt: z.iso.datetime({ offset: true }).optional().describe("When to publish, ISO 8601 with offset, e.g. 2026-12-20T09:00:00+05:30."),
  publishNow: z.boolean().optional().describe("Publish immediately. Confirm with the user first."),
  queue: z.boolean().optional().describe("Put in the next free posting slot."),
  draft: z.boolean().optional().describe("Save as a draft (also the default when no time is given)."),
  platformSettings: z
    .record(z.string(), z.record(z.string(), z.unknown()))
    .optional()
    .describe(
      "Per-platform options keyed by platform, e.g. {\"instagram\":{\"format\":\"reel\"},\"linkedin\":{\"content\":\"text just for LinkedIn\"}}. Formats: feed, reel, story.",
    ),
};

function postInput(input: Record<string, unknown>) {
  const skip = new Set(["workspace", "postId", "idempotencyKey"]);
  return apiPostSchema.parse(Object.fromEntries(Object.entries(input).filter(([k, v]) => !skip.has(k) && v !== undefined)));
}

export const TOOLS: Tool[] = [
  {
    name: "list_workspaces",
    title: "List workspaces",
    description: "Workspaces (for agencies: client workspaces) this key can act in, with your role in each.",
    schema: z.object({}),
    annotations: { readOnlyHint: true },
    noWorkspace: true,
    run: async ({ caller }) => ({ workspaces: await keyWorkspaces(caller) }),
  },
  {
    name: "get_account",
    title: "Get account",
    description: "The workspace in use, your role, its timezone and plan limits.",
    schema: z.object({ workspace }),
    annotations: { readOnlyHint: true },
    run: ({ ctx }) => getAccount(ctx),
  },
  {
    name: "list_channels",
    title: "List connected accounts",
    description: "Connected social accounts (channels) with their platform, name and status. Use the ids in create_post.",
    schema: z.object({ workspace }),
    annotations: { readOnlyHint: true },
    run: ({ ctx }) => listChannelsOp(ctx),
  },
  {
    name: "get_platform_rules",
    title: "Platform rules",
    description: "Character limits, media types and counts, formats and stats available for each platform.",
    schema: z.object({}),
    annotations: { readOnlyHint: true },
    noWorkspace: true,
    run: async () => platformRules(),
  },
  {
    name: "list_posts",
    title: "List posts",
    description: "Posts newest first, with each account's delivery status. Posts that go to YouTube aren't included. Filter by status, platform or a date range on the scheduled time.",
    schema: z.object({
      workspace,
      status: z.enum(GROUP_STATUSES).optional(),
      platform: apiPlatform.optional(),
      from: z.iso.datetime({ offset: true }).optional().describe("Scheduled on or after (ISO 8601)."),
      to: z.iso.datetime({ offset: true }).optional().describe("Scheduled on or before (ISO 8601)."),
      limit: z.number().int().min(1).max(100).optional(),
      cursor: z.string().optional().describe("nextCursor from the previous page."),
    }),
    annotations: { readOnlyHint: true },
    run: ({ ctx, input }) => listPostsOp(ctx, input as Parameters<typeof listPostsOp>[1]),
  },
  {
    name: "get_post",
    title: "Get post",
    description: "One post: text, media, schedule, and per-account status, permalink, error and stats.",
    schema: z.object({ workspace, postId }),
    annotations: { readOnlyHint: true },
    run: ({ ctx, input }) => {
      assertObjectId(String(input.postId));
      return getPostOp(ctx, String(input.postId));
    },
  },
  {
    name: "create_post",
    title: "Create post",
    description:
      "Create a post for one or more accounts: a draft (no time given), scheduled (scheduledAt), queued (queue) or immediate (publishNow). Checks every platform's rules before saving and reports problems per account.",
    schema: z.object({
      workspace,
      ...postFields,
      idempotencyKey: z.string().max(200).optional().describe("Any unique string. Retrying with the same key and arguments returns the first result instead of posting again."),
    }),
    annotations: { destructiveHint: false, openWorldHint: true },
    run: ({ ctx, caller, input }) => {
      const body = postInput(input);
      return withIdempotency(caller, input.idempotencyKey as string | undefined, { ...body, workspace: ctx.workspaceId.toString() }, () => createPostOp(ctx, body, "mcp"));
    },
  },
  {
    name: "update_post",
    title: "Update post",
    description: "Change a draft or scheduled post. Only the fields given change; giving a time field reschedules it.",
    schema: z.object({ workspace, postId, ...postFields }),
    annotations: { destructiveHint: false, openWorldHint: true },
    run: ({ ctx, input }) => {
      assertObjectId(String(input.postId));
      return updatePostOp(ctx, String(input.postId), postInput(input), "mcp");
    },
  },
  {
    name: "delete_post",
    title: "Delete post",
    description: "Delete a post and cancel deliveries that haven't gone out. Copies already published stay on the platforms. Confirm with the user first.",
    schema: z.object({ workspace, postId }),
    annotations: { destructiveHint: true, idempotentHint: true },
    run: ({ ctx, input }) => {
      assertObjectId(String(input.postId));
      return deletePostOp(ctx, String(input.postId));
    },
  },
  {
    name: "retry_post",
    title: "Retry failed post",
    description: "Retry every failed delivery of a post (after the user fixed the cause, e.g. reconnected an account).",
    schema: z.object({ workspace, postId }),
    annotations: { openWorldHint: true },
    run: ({ ctx, input }) => {
      assertObjectId(String(input.postId));
      return retryPostOp(ctx, String(input.postId));
    },
  },
  {
    name: "import_media",
    title: "Import media from URL",
    description: "Copy a public https image, video or PDF into the workspace's media library. Returns a media id for create_post.",
    schema: z.object({ workspace, url: z.url().describe("Public https URL of the file.") }),
    annotations: { openWorldHint: true },
    run: async ({ ctx, input }) => ({ media: await importMediaFromUrl(ctx, String(input.url)) }),
  },
  {
    name: "create_media_upload",
    title: "Start a media upload",
    description: "For local files: returns a media id and a signed URL. PUT the bytes there with the returned headers, then call complete_media_upload.",
    schema: z.object({
      workspace,
      filename: z.string().min(1).max(200),
      mime: z.string().describe("image/jpeg, image/png, image/webp, image/gif, video/mp4, video/quicktime or application/pdf."),
      sizeBytes: z.number().int().positive(),
    }),
    run: ({ ctx, input }) => createMediaUploadOp(ctx, { filename: String(input.filename), mime: String(input.mime), sizeBytes: Number(input.sizeBytes) }),
  },
  {
    name: "complete_media_upload",
    title: "Finish a media upload",
    description: "After the PUT succeeded: checks the stored file and makes the media ready to attach.",
    schema: z.object({ workspace, mediaId: z.string() }),
    run: ({ ctx, input }) => {
      assertObjectId(String(input.mediaId), "Media");
      return completeMediaOp(ctx, String(input.mediaId));
    },
  },
  {
    name: "get_analytics",
    title: "Get analytics",
    description: "Likes, comments, shares, views, reach, follower growth per account, and top posts for the last 7, 30 or 90 days. YouTube isn't included.",
    schema: z.object({ workspace, rangeDays: z.union([z.literal(7), z.literal(30), z.literal(90)]).optional() }),
    annotations: { readOnlyHint: true },
    run: ({ ctx, input }) => analyticsOp(ctx, input.rangeDays as number | undefined),
  },
];

export function toolList() {
  return TOOLS.map((t) => ({
    name: t.name,
    title: t.title,
    description: t.description,
    inputSchema: z.toJSONSchema(t.schema, { io: "input", unrepresentable: "any" }),
    annotations: { title: t.title, ...t.annotations },
  }));
}

export async function callTool(caller: ApiCaller, name: string, args: unknown) {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) return { content: [{ type: "text", text: `Unknown tool "${name}". Call tools/list for the available tools.` }], isError: true };
  try {
    const input = tool.schema.parse(args ?? {}) as Record<string, unknown>;
    const ctx = tool.noWorkspace ? (null as unknown as Ctx) : await resolveApiCtx(caller, input.workspace as string | undefined);
    const result = await tool.run({ ctx, caller, input });
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result as Record<string, unknown> };
  } catch (err) {
    const { body } = errorBody(err);
    const e = body.error;
    return { content: [{ type: "text", text: `${e.message} (${e.code}${e.field ? `, field: ${e.field}` : ""})` }], isError: true };
  }
}
