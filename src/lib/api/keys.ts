import "server-only";
import { db } from "../db/mongo";
import { ApiKey, Member, User, Workspace, Types, type ApiKeyDoc } from "../db/models";
import { randomToken, sha256 } from "../crypto";
import { AppError, notFound } from "../errors";
import type { Role } from "../permissions";
import type { Ctx } from "../session";

/** Keys look like pk_live_<43 random chars>; only a SHA-256 of the key is stored. */
export const KEY_PREFIX = "pk_live_";
const MAX_KEYS_PER_USER = 10;

export interface ApiKeyView {
  id: string;
  name: string;
  prefix: string;
  /** Workspace the key is limited to; undefined means all of the owner's workspaces. */
  workspace?: { id: string; name: string };
  createdAt: string;
  lastUsedAt?: string;
}

function toView(k: ApiKeyDoc & { createdAt: Date }, workspaceNames: Map<string, string>): ApiKeyView {
  const ws = k.workspaceId?.toString();
  return {
    id: k._id.toString(),
    name: k.name,
    prefix: k.prefix,
    workspace: ws ? { id: ws, name: workspaceNames.get(ws) ?? "Removed workspace" } : undefined,
    createdAt: k.createdAt.toISOString(),
    lastUsedAt: k.lastUsedAt?.toISOString(),
  };
}

export async function listApiKeys(userId: Types.ObjectId): Promise<ApiKeyView[]> {
  await db();
  const keys = (await ApiKey.find({ userId, revokedAt: { $exists: false } }).sort({ createdAt: -1 }).lean()) as (ApiKeyDoc & { createdAt: Date })[];
  const wsIds = keys.map((k) => k.workspaceId).filter((id): id is Types.ObjectId => Boolean(id));
  const names = new Map((await Workspace.find({ _id: { $in: wsIds } }).select("name").lean()).map((w) => [w._id.toString(), w.name]));
  return keys.map((k) => toView(k, names));
}

/** Returns the full key once; it can't be shown again. */
export async function createApiKey(ctx: Ctx, input: { name: string; scope: "workspace" | "all" }): Promise<{ key: string; view: ApiKeyView }> {
  await db();
  const name = input.name.trim().slice(0, 60) || "API key";
  if ((await ApiKey.countDocuments({ userId: ctx.userId, revokedAt: { $exists: false } })) >= MAX_KEYS_PER_USER) {
    throw new AppError("KEY_LIMIT", `You can have up to ${MAX_KEYS_PER_USER} keys. Revoke one you no longer use.`, 409);
  }
  const key = `${KEY_PREFIX}${randomToken(32)}`;
  const doc = await ApiKey.create({
    userId: ctx.userId,
    workspaceId: input.scope === "workspace" ? ctx.workspaceId : undefined,
    name,
    prefix: key.slice(0, KEY_PREFIX.length + 6),
    keyHash: sha256(key),
  });
  const ws = await Workspace.findById(ctx.workspaceId).select("name").lean();
  const names = new Map(ws ? [[ws._id.toString(), ws.name]] : []);
  return { key, view: toView(doc.toObject() as ApiKeyDoc & { createdAt: Date }, names) };
}

export async function revokeApiKey(userId: Types.ObjectId, id: string) {
  await db();
  if (!Types.ObjectId.isValid(id)) throw notFound("API key");
  const res = await ApiKey.updateOne({ _id: id, userId, revokedAt: { $exists: false } }, { revokedAt: new Date() });
  if (!res.matchedCount) throw notFound("API key");
}

export interface ApiCaller {
  key: ApiKeyDoc;
  userId: Types.ObjectId;
}

/** Finds the live key behind a bearer token. Unknown and revoked keys look the same to the caller. */
export async function authenticateKey(token: string | null | undefined): Promise<ApiCaller> {
  if (!token || !token.startsWith(KEY_PREFIX)) {
    throw new AppError("UNAUTHORIZED", "Send your API key as `Authorization: Bearer pk_live_…`. Create one in Prasaar under API.", 401);
  }
  await db();
  const key = (await ApiKey.findOne({ keyHash: sha256(token), revokedAt: { $exists: false } }).lean()) as ApiKeyDoc | null;
  if (!key) throw new AppError("UNAUTHORIZED", "This API key is invalid or was revoked.", 401);
  // Throttled: one write a minute is enough to show "last used".
  if (!key.lastUsedAt || Date.now() - key.lastUsedAt.getTime() > 60_000) {
    void ApiKey.updateOne({ _id: key._id }, { lastUsedAt: new Date() }).catch(() => {});
  }
  return { key, userId: key.userId };
}

export interface WorkspaceAccess {
  id: string;
  name: string;
  role: Role;
  type: string;
}

/** Workspaces this key may act in: its one workspace, or every one the owner belongs to. */
export async function keyWorkspaces(caller: ApiCaller): Promise<WorkspaceAccess[]> {
  await db();
  const filter: Record<string, unknown> = { userId: caller.userId };
  if (caller.key.workspaceId) filter.workspaceId = caller.key.workspaceId;
  const members = await Member.find(filter).lean();
  const workspaces = await Workspace.find({ _id: { $in: members.map((m) => m.workspaceId) } }).select("name type").lean();
  const byId = new Map(workspaces.map((w) => [w._id.toString(), w]));
  return members
    .map((m) => {
      const w = byId.get(m.workspaceId.toString());
      return w ? ({ id: w._id.toString(), name: w.name, role: m.role as Role, type: String(w.type ?? "personal") } satisfies WorkspaceAccess) : null;
    })
    .filter((w): w is WorkspaceAccess => w !== null);
}

/**
 * The Ctx for one request. A single-workspace key always uses its workspace. An all-workspaces
 * key uses the one named (by id or exact name), else the owner's last-used workspace, else the first.
 * Access follows the owner's current membership, so removing someone from a workspace also cuts off their keys.
 */
export async function resolveApiCtx(caller: ApiCaller, workspaceHint?: string | null): Promise<Ctx> {
  const access = await keyWorkspaces(caller);
  if (access.length === 0) throw new AppError("NO_WORKSPACE", "This key's owner no longer belongs to the key's workspace.", 403);

  let chosen: WorkspaceAccess | undefined;
  const hint = workspaceHint?.trim();
  if (hint) {
    chosen = access.find((w) => w.id === hint) ?? access.find((w) => w.name.toLowerCase() === hint.toLowerCase());
    if (!chosen) {
      throw new AppError("WORKSPACE_NOT_FOUND", `No workspace "${hint}" for this key. List them with GET /v1/workspaces (or the list_workspaces tool).`, 404, "workspace");
    }
  } else if (access.length === 1) {
    chosen = access[0];
  } else {
    const user = await User.findById(caller.userId).select("lastWorkspaceId").lean();
    chosen = access.find((w) => w.id === user?.lastWorkspaceId?.toString()) ?? access[0];
  }

  const ws = await Workspace.findById(chosen.id).select("timezone").lean();
  return {
    userId: caller.userId,
    workspaceId: new Types.ObjectId(chosen.id),
    role: chosen.role,
    timezone: ws?.timezone ?? "Asia/Kolkata",
  };
}
