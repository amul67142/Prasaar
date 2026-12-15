import { apiRoute } from "@/lib/api/http";
import { analyticsOp } from "@/lib/api/ops";

/** Engagement, followers and top posts for the last 7, 30 or 90 days (?range=). */
export const GET = apiRoute(({ ctx, req }) => analyticsOp(ctx, Number(req.nextUrl.searchParams.get("range") ?? 30)));
