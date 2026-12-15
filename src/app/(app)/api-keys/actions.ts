"use server";

import { refresh } from "next/cache";
import { createApiKey, revokeApiKey } from "@/lib/api/keys";
import { toActionResult } from "@/lib/errors";
import { requireCtx } from "@/lib/session";

export async function createKeyAction(name: string, scope: "workspace" | "all") {
  const ctx = await requireCtx();
  const res = await toActionResult(() => createApiKey(ctx, { name, scope }));
  if (res.ok) refresh();
  return res;
}

export async function revokeKeyAction(id: string) {
  const ctx = await requireCtx();
  const res = await toActionResult(() => revokeApiKey(ctx.userId, id));
  if (res.ok) refresh();
  return res;
}
