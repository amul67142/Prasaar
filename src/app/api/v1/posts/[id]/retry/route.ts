import { apiRoute } from "@/lib/api/http";
import { assertObjectId, retryPostOp } from "@/lib/api/ops";

/** Retry every failed delivery of this post. */
export const POST = apiRoute(({ ctx, params }) => {
  assertObjectId(params.id);
  return retryPostOp(ctx, params.id);
});
