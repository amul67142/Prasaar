import { apiRoute, readJson, withIdempotency } from "@/lib/api/http";
import { apiPostSchema, createPostOp, listPostsOp } from "@/lib/api/ops";

// mediaUrls are downloaded during the request.
export const maxDuration = 300;

/** Posts, newest first. Filters: status, platform, from, to (ISO 8601); paging: limit, cursor. */
export const GET = apiRoute(({ ctx, req }) => listPostsOp(ctx, Object.fromEntries(req.nextUrl.searchParams)));

/**
 * Create a post. Leave out every time field for a draft, or set one of
 * scheduledAt / publishNow / queue. Send an Idempotency-Key header so retries can't double-post.
 */
export const POST = apiRoute(
  async ({ ctx, caller, req }) => {
    const body = await readJson(req);
    const input = apiPostSchema.parse(body);
    return withIdempotency(caller, req.headers.get("idempotency-key"), body, () => createPostOp(ctx, input, "api"));
  },
  { status: 201 },
);
