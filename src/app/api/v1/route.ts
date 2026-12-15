import { apiUrl, appUrl } from "@/lib/env";

/** GET https://api.prasaar.site/ — what this API is and where its docs are. No key needed. */
export function GET() {
  const api = apiUrl();
  return Response.json(
    {
      name: "Prasaar API",
      version: "v1",
      rest: `${api}/v1`,
      mcp: `${api}/mcp`,
      openapi: `${api}/v1/openapi.json`,
      docs: `${appUrl()}/docs`,
      auth: "Authorization: Bearer pk_live_… (create a key at " + appUrl() + "/api-keys)",
    },
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
