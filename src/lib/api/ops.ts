import "server-only";
import { z } from "zod";
import { db } from "../db/mongo";
import { Channel, Post, PostGroup, Workspace, Types, type PostGroupDoc } from "../db/models";
import { appUrl } from "../env";
import { AppError, isAppError, notFound } from "../errors";
import { planLimits } from "../plans";
import { ANALYTICS_SUPPORT } from "../platforms/analytics-info";
import { API_PLATFORMS, DASHBOARD_ONLY, DASHBOARD_ONLY_MESSAGE, isDashboardOnly, PLATFORM_INFO } from "../platforms/catalog";
import { AWAITING_APPROVAL } from "../platforms/availability";
import { assertPublicHttpsOrigin } from "../platforms/connect/safe-url";
import { PLATFORM_RULES } from "../platforms/rules";
import { assertCan, type Ctx } from "../session";
import { ANALYTICS_RANGES, getAnalytics, type AnalyticsRange } from "../services/analytics";
import { listChannels } from "../services/channels";
import { completeUpload, createUpload, type MediaView } from "../services/media";
import {
  deletePostGroup,
  getPostGroup,
  platformOverrideSchema,
  retryPost,
  savePostGroup,
  type PostGroupView,
  type PostInput,
} from "../services/posts";
import { GROUP_STATUSES } from "../db/models";

// The operations behind both the REST API (/api/v1) and the MCP server (/api/mcp).
// Each takes a Ctx for one workspace and returns plain JSON; permissions, validation,
// scheduling and publishing all go through the same services the dashboard uses.
//
// YouTube is the exception: its developer policies don't allow offering its data or uploads
// through an API of our own, so no operation here shows, creates or changes anything on it.

export type Source = "api" | "mcp";

// ---------- account ----------

export async function getAccount(ctx: Ctx) {
  await db();
  const ws = await Workspace.findById(ctx.workspaceId).select("name type planId timezone").lean();
  const limits = planLimits(ws?.planId);
  const channels = await Channel.countDocuments({ workspaceId: ctx.workspaceId });
  return {
    workspace: { id: ctx.workspaceId.toString(), name: ws?.name ?? "", type: ws?.type ?? "personal", timezone: ctx.timezone },
    role: ctx.role,
    plan: {
      name: limits.name,
      price: "Free",
      maxChannels: limits.maxChannels,
      postsPerMonth: Number.isFinite(limits.postsPerMonth) ? limits.postsPerMonth : "unlimited",
      maxScheduleDays: limits.maxScheduleDays,
      maxVideoMB: Math.round(limits.maxVideoBytes / 1024 / 1024),
    },
    channelsConnected: channels,
    dashboard: appUrl(),
  };
}

// ---------- channels ----------

export async function listChannelsOp(ctx: Ctx) {
  const channels = await listChannels(ctx);
  return {
    channels: channels.filter((c) => !isDashboardOnly(c.platform)).map((c) => ({
      id: c.id,
      platform: c.platform,
      name: c.displayName,
      username: c.username,
      status: c.status,
      tokenExpiresAt: c.tokenExpiresAt,
      problem: c.status !== "active" ? (c.lastError ?? "Reconnect this account in Prasaar.") : undefined,
    })),
  };
}

/** What each platform accepts, so an agent can shape a post before sending it. */
export function platformRules() {
  return {
    platforms: API_PLATFORMS.map((p) => {
      const r = PLATFORM_RULES[p];
      const soon = AWAITING_APPROVAL.includes(p);
      return {
        platform: p,
        label: PLATFORM_INFO[p].label,
        available: !soon,
        ...(soon ? { note: "Coming soon: waiting for Meta to approve Prasaar." } : {}),
        maxChars: r.maxChars,
        maxCaptionCharsWithMedia: r.maxCaptionChars,
        requiresMedia: r.requiresMedia,
        maxImages: r.maxImages,
        maxVideos: r.maxVideos,
        maxDocuments: r.maxDocuments,
        imageTypes: r.mimes.image,
        videoTypes: r.mimes.video,
        formats: r.formats ?? ["feed"],
        firstComment: r.firstComment,
        analytics: ANALYTICS_SUPPORT[p].metrics,
      };
    }),
  };
}

// ---------- posts ----------

const refuseDashboardOnly = (iss: { input?: unknown }) => (isDashboardOnly(String(iss.input)) ? DASHBOARD_ONLY_MESSAGE : undefined);
export const apiPlatform = z.enum(API_PLATFORMS, { error: refuseDashboardOnly });
// The other override fields (title, privacy, tags…) are YouTube's.
const platformSettings = z.partialRecord(apiPlatform, platformOverrideSchema.pick({ content: true, firstComment: true, format: true }), {
  error: (iss) => ((iss as { keys?: string[] }).keys?.some(isDashboardOnly) ? DASHBOARD_ONLY_MESSAGE : undefined),
});

/** The friendly input the API and MCP accept; turned into the dashboard's PostInput. */
export const apiPostSchema = z
  .object({
    content: z.string().max(70000).optional(),
    channels: z.array(z.string()).max(200).optional(),
    platforms: z.array(apiPlatform).max(API_PLATFORMS.length).optional(),
    media: z.array(z.string()).max(20).optional(),
    mediaUrls: z.array(z.url()).max(10).optional(),
    firstComment: z.string().max(5000).optional(),
    scheduledAt: z.iso.datetime({ offset: true }).optional(),
    publishNow: z.boolean().optional(),
    queue: z.boolean().optional(),
    draft: z.boolean().optional(),
    platformSettings: platformSettings.optional(),
  })
  .strict();
export type ApiPostInput = z.infer<typeof apiPostSchema>;

function whenOf(input: ApiPostInput): PostInput["when"] {
  const modes = [input.publishNow, input.queue, input.scheduledAt, input.draft].filter(Boolean).length;
  if (modes > 1) throw new AppError("AMBIGUOUS_TIME", "Use only one of scheduledAt, publishNow, queue or draft.", 400, "scheduledAt");
  if (input.publishNow) return { mode: "now" };
  if (input.queue) return { mode: "queue" };
  if (input.scheduledAt) return { mode: "schedule", scheduledAt: input.scheduledAt };
  return { mode: "draft" };
}

async function channelIdsFor(ctx: Ctx, input: ApiPostInput): Promise<string[] | undefined> {
  if (input.channels?.length) return input.channels;
  if (!input.platforms?.length) return undefined;
  await db();
  const found = await Channel.find({ workspaceId: ctx.workspaceId, platform: { $in: input.platforms }, status: "active" }).select("platform").lean();
  const missing = input.platforms.filter((p) => !found.some((c) => c.platform === p));
  if (missing.length) {
    throw new AppError("CHANNEL_NOT_CONNECTED", `No active ${missing.map((p) => PLATFORM_INFO[p].label).join(" or ")} account in this workspace. Connect it in Prasaar first.`, 400, "platforms");
  }
  return found.map((c) => c._id.toString());
}

async function mediaIdsFor(ctx: Ctx, input: ApiPostInput): Promise<string[] | undefined> {
  if (!input.media?.length && !input.mediaUrls?.length) return undefined;
  const ids = [...(input.media ?? [])];
  for (const url of input.mediaUrls ?? []) ids.push((await importMediaFromUrl(ctx, url)).id);
  return ids;
}

export async function createPostOp(ctx: Ctx, input: ApiPostInput, source: Source) {
  const channelIds = (await channelIdsFor(ctx, input)) ?? [];
  const group = await savePostGroup(
    ctx,
    {
      content: input.content ?? "",
      channelIds,
      mediaIds: (await mediaIdsFor(ctx, input)) ?? [],
      firstComment: input.firstComment,
      perPlatform: input.platformSettings ?? {},
      when: whenOf(input),
    },
    { source },
  );
  return postView(ctx, group);
}

/** The post, unless it goes to YouTube: those can be seen and changed only in the dashboard. */
async function apiPostGroup(ctx: Ctx, id: string): Promise<PostGroupView> {
  const group = await getPostGroup(ctx, id);
  const hidden =
    group.posts.some((p) => isDashboardOnly(p.platform)) ||
    (await Channel.exists({ _id: { $in: group.channelIds }, workspaceId: ctx.workspaceId, platform: { $in: [...DASHBOARD_ONLY] } }));
  if (hidden) throw new AppError("DASHBOARD_ONLY", `This post goes to YouTube. ${DASHBOARD_ONLY_MESSAGE}`, 403);
  return group;
}

/** Changes only the fields given; anything left out keeps its current value. */
export async function updatePostOp(ctx: Ctx, id: string, input: ApiPostInput, source: Source) {
  const current = await apiPostGroup(ctx, id);
  const timeGiven = input.publishNow || input.queue || input.scheduledAt || input.draft;
  const when: PostInput["when"] = timeGiven
    ? whenOf(input)
    : current.status === "draft" || !current.scheduledAt
      ? { mode: "draft" }
      : { mode: "schedule", scheduledAt: current.scheduledAt };
  const group = await savePostGroup(
    ctx,
    {
      content: input.content ?? current.content,
      channelIds: (await channelIdsFor(ctx, input)) ?? current.channelIds,
      mediaIds: (await mediaIdsFor(ctx, input)) ?? current.media.map((m) => m.id),
      firstComment: input.firstComment ?? current.firstComment,
      perPlatform: input.platformSettings ?? current.perPlatform,
      when,
    },
    { id, source },
  );
  return postView(ctx, group);
}

export async function getPostOp(ctx: Ctx, id: string) {
  return postView(ctx, await apiPostGroup(ctx, id));
}

export async function deletePostOp(ctx: Ctx, id: string) {
  await apiPostGroup(ctx, id);
  await deletePostGroup(ctx, id);
  return { deleted: true, id };
}

/** Retries every failed delivery of a post. */
export async function retryPostOp(ctx: Ctx, id: string) {
  const group = await apiPostGroup(ctx, id);
  const failed = group.posts.filter((p) => p.status === "failed");
  if (!failed.length) throw new AppError("NOTHING_TO_RETRY", "None of this post's deliveries have failed.", 409);
  for (const p of failed) await retryPost(ctx, p.id);
  return postView(ctx, await getPostGroup(ctx, id));
}

const listSchema = z.object({
  status: z.enum(GROUP_STATUSES).optional(),
  platform: apiPlatform.optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  cursor: z.string().regex(/^[a-f0-9]{24}$/, "use nextCursor from the previous page").optional(),
});
export type ListPostsInput = z.input<typeof listSchema>;

/** Newest first by scheduled time (falling back to last edit). Cursor-paged. */
export async function listPostsOp(ctx: Ctx, raw: ListPostsInput) {
  const q = listSchema.parse(raw);
  await db();
  // Leave out posts that go to YouTube, including ones whose channel has since been removed.
  const hidden = { workspaceId: ctx.workspaceId, platform: { $in: [...DASHBOARD_ONLY] } };
  const [hiddenChannels, hiddenGroups] = await Promise.all([Channel.find(hidden).distinct("_id"), Post.find(hidden).distinct("postGroupId")]);
  const channelFilter: Record<string, unknown> = { $nin: hiddenChannels };
  if (q.platform) channelFilter.$in = await Channel.find({ workspaceId: ctx.workspaceId, platform: q.platform }).distinct("_id");
  const filter: Record<string, unknown> = { workspaceId: ctx.workspaceId, channelIds: channelFilter };
  if (q.status) filter.status = q.status;
  if (q.from || q.to) filter.scheduledAt = { ...(q.from ? { $gte: new Date(q.from) } : {}), ...(q.to ? { $lte: new Date(q.to) } : {}) };
  filter._id = { $nin: hiddenGroups, ...(q.cursor ? { $lt: new Types.ObjectId(q.cursor) } : {}) };

  const limit = q.limit ?? 25;
  const docs = (await PostGroup.find(filter).sort({ _id: -1 }).limit(limit + 1).lean()) as (PostGroupDoc & { createdAt: Date })[];
  const page = docs.slice(0, limit);
  const deliveries = await Post.find({ postGroupId: { $in: page.map((g) => g._id) } })
    .select("postGroupId channelId platform status permalink lastError publishedAt")
    .lean();
  const names = new Map((await Channel.find({ workspaceId: ctx.workspaceId }).select("displayName").lean()).map((c) => [c._id.toString(), c.displayName]));

  return {
    posts: page.map((g) => ({
      id: g._id.toString(),
      status: g.status,
      content: (g.content ?? "").slice(0, 280),
      scheduledAt: g.scheduledAt?.toISOString(),
      createdAt: g.createdAt.toISOString(),
      deliveries: deliveries
        .filter((d) => d.postGroupId.toString() === g._id.toString())
        .map((d) => ({
          channelId: d.channelId.toString(),
          channel: names.get(d.channelId.toString()),
          platform: d.platform,
          status: d.status,
          permalink: d.permalink ?? undefined,
          error: d.lastError?.message ?? undefined,
        })),
    })),
    nextCursor: docs.length > limit ? page[page.length - 1]._id.toString() : undefined,
  };
}

async function postView(ctx: Ctx, g: PostGroupView) {
  const names = new Map((await listChannels(ctx)).map((c) => [c.id, c.displayName]));
  return {
    id: g.id,
    status: g.status,
    content: g.content,
    scheduledAt: g.scheduledAt,
    firstComment: g.firstComment,
    platformSettings: Object.fromEntries(Object.entries(g.perPlatform).filter(([p]) => !isDashboardOnly(p))),
    media: g.media.map((m) => ({ id: m.id, url: m.url, kind: m.kind, filename: m.filename })),
    deliveries: g.posts.map((p) => ({
      channelId: p.channelId,
      channel: names.get(p.channelId),
      platform: p.platform,
      status: p.status,
      scheduledAt: p.scheduledAt,
      publishedAt: p.publishedAt,
      permalink: p.permalink,
      error: p.lastError?.message,
      metrics: p.metrics,
    })),
    channelIds: g.channelIds,
    source: g.source,
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
    url: `${appUrl()}/posts/${g.id}`,
  };
}

// ---------- media ----------

export async function createMediaUploadOp(ctx: Ctx, input: { filename: string; mime: string; sizeBytes: number; folder?: string }) {
  const { media, upload } = await createUpload(ctx, input);
  return {
    media: mediaJson(media),
    upload: { ...upload, instructions: "PUT the file's bytes to upload.url with exactly these headers, then call complete for this media id." },
  };
}

export async function completeMediaOp(ctx: Ctx, id: string) {
  return { media: mediaJson(await completeUpload(ctx, id)) };
}

function mediaJson(m: MediaView) {
  return { id: m.id, url: m.url, kind: m.kind, mime: m.mime, filename: m.filename, sizeBytes: m.sizeBytes, status: m.status, width: m.width, height: m.height };
}

const MAX_IMPORT_BYTES = 300 * 1024 * 1024;

const tooLarge = () => new AppError("MEDIA_TOO_LARGE", "That file is over 300 MB.", 413, "mediaUrls");

/** Reads a body of unknown length, giving up as soon as it passes the limit. */
async function readCapped(stream: ReadableStream<Uint8Array>): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of stream as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > MAX_IMPORT_BYTES) throw tooLarge();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function filenameFrom(url: string): string {
  const last = new URL(url).pathname.split("/").pop() || "file";
  try {
    return decodeURIComponent(last).slice(0, 120);
  } catch {
    return last.slice(0, 120);
  }
}

/**
 * Downloads a public https file and stores it in the workspace's media library. Each
 * redirect is checked again, so a URL can't bounce the server into a private network.
 */
export async function importMediaFromUrl(ctx: Ctx, rawUrl: string) {
  assertCan(ctx, "media:write");
  let url = rawUrl;
  let res: Response | undefined;
  for (let hop = 0; hop < 4; hop++) {
    await assertPublicHttpsOrigin(url, "media URL").catch((err) => {
      throw isAppError(err) ? new AppError("MEDIA_URL_INVALID", `${err.message} Media URLs must be public https links.`, 400, "mediaUrls") : err;
    });
    try {
      res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(60_000) });
    } catch {
      throw new AppError("MEDIA_FETCH_FAILED", `Couldn't download ${rawUrl}: the server didn't answer.`, 400, "mediaUrls");
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url).toString();
      continue;
    }
    break;
  }
  if (!res || !res.ok || !res.body) throw new AppError("MEDIA_FETCH_FAILED", `Couldn't download ${rawUrl} (HTTP ${res?.status ?? "no response"}).`, 400, "mediaUrls");

  const mime = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const declared = Number(res.headers.get("content-length"));
  // Without a usable length (none sent, or that of a compressed body) we must buffer to learn the size.
  const body = Number.isFinite(declared) && declared > 0 && !res.headers.get("content-encoding") ? null : await readCapped(res.body);
  const sizeBytes = body ? body.length : declared;
  if (sizeBytes > MAX_IMPORT_BYTES) throw tooLarge();
  const filename = filenameFrom(url);

  const { media, upload } = await createUpload(ctx, { filename, mime, sizeBytes });
  const put = await fetch(upload.url, {
    method: "PUT",
    headers: upload.headers,
    body: body ?? res.body,
    // Needed to stream a request body in Node's fetch.
    ...(body ? {} : { duplex: "half" }),
    signal: AbortSignal.timeout(240_000),
  } as RequestInit);
  if (!put.ok) throw new AppError("MEDIA_STORE_FAILED", `Couldn't store ${filename} (HTTP ${put.status}).`, 502, "mediaUrls");
  return mediaJson(await completeUpload(ctx, media.id));
}

// ---------- analytics ----------

export async function analyticsOp(ctx: Ctx, rangeDays = 30) {
  if (!(ANALYTICS_RANGES as readonly number[]).includes(rangeDays)) {
    throw new AppError("INVALID_REQUEST", `range: use ${ANALYTICS_RANGES.join(", ")} (days).`, 400, "range");
  }
  const a = await getAnalytics(ctx, rangeDays as AnalyticsRange, DASHBOARD_ONLY);
  return {
    rangeDays: a.range,
    totals: a.totals,
    previousPeriod: a.previous,
    followers: { now: a.followersNow, change: a.followersChange, since: a.followersSince, history: a.followers },
    channels: a.channels.map((c) => ({ id: c.id, platform: c.platform, name: c.displayName, followers: c.followers, followersChange: c.followersChange, posts: c.posts, engagement: c.engagement, note: c.note })),
    topPosts: a.topPosts.map((p) => ({ postId: p.groupId, platform: p.platform, channel: p.channelName, publishedAt: p.publishedAt, text: p.snippet, metrics: p.metrics, engagement: p.engagement, permalink: p.permalink })),
    lastCollectedAt: a.lastCollectedAt,
  };
}

export function assertObjectId(id: string, what = "Post") {
  if (!Types.ObjectId.isValid(id)) throw notFound(what);
}
