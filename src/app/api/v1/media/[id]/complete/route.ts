import { apiRoute } from "@/lib/api/http";
import { assertObjectId, completeMediaOp } from "@/lib/api/ops";

/** Step 2 of an upload: checks the stored file and marks the media ready to attach. */
export const POST = apiRoute(({ ctx, params }) => {
  assertObjectId(params.id, "Media");
  return completeMediaOp(ctx, params.id);
});
