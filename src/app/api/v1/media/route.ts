import { z } from "zod";
import { apiRoute, readJson } from "@/lib/api/http";
import { createMediaUploadOp } from "@/lib/api/ops";

const schema = z.object({
  filename: z.string().min(1).max(200),
  mime: z.string().min(3),
  sizeBytes: z.number().int().positive(),
  folder: z.string().max(80).optional(),
});

/**
 * Step 1 of an upload: returns a media id and a signed URL. PUT the bytes there with the
 * given headers, then POST /api/v1/media/{id}/complete.
 */
export const POST = apiRoute(async ({ ctx, req }) => createMediaUploadOp(ctx, schema.parse(await readJson(req))), { status: 201 });
