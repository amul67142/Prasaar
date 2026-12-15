import { apiRoute, readJson } from "@/lib/api/http";
import { apiPostSchema, assertObjectId, deletePostOp, getPostOp, updatePostOp } from "@/lib/api/ops";

export const maxDuration = 300;

/** One post with each account's delivery status, permalink and stats. */
export const GET = apiRoute(({ ctx, params }) => {
  assertObjectId(params.id);
  return getPostOp(ctx, params.id);
});

/** Change a draft or scheduled post. Only the fields you send change. */
export const PATCH = apiRoute(async ({ ctx, req, params }) => {
  assertObjectId(params.id);
  return updatePostOp(ctx, params.id, apiPostSchema.parse(await readJson(req)), "api");
});

/** Delete a post. Already-published copies stay on the platforms. */
export const DELETE = apiRoute(({ ctx, params }) => {
  assertObjectId(params.id);
  return deletePostOp(ctx, params.id);
});
