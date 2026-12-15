import { apiRoute } from "@/lib/api/http";
import { platformRules } from "@/lib/api/ops";

/** What each platform accepts: text limits, media types and counts, post formats. */
export const GET = apiRoute(async () => platformRules());
