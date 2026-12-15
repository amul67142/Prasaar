import { z } from "zod";
import { apiRoute, readJson } from "@/lib/api/http";
import { importMediaFromUrl } from "@/lib/api/ops";

export const maxDuration = 300;

/** Copy a public https image, video or PDF into the media library in one call. */
export const POST = apiRoute(
  async ({ ctx, req }) => ({ media: await importMediaFromUrl(ctx, z.object({ url: z.url() }).parse(await readJson(req)).url) }),
  { status: 201 },
);
