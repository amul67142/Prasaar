import { z } from "zod";
import { apiPostSchema } from "@/lib/api/ops";
import { ENDPOINTS, ERROR_CODES } from "@/lib/api/reference";
import { apiUrl, appUrl } from "@/lib/env";

/** OpenAPI 3.1 description of the REST API, built from the same schemas the API validates with. */
export function GET() {
  const postBody = z.toJSONSchema(apiPostSchema, { io: "input", unrepresentable: "any", target: "draft-2020-12" });
  const error = {
    type: "object",
    properties: {
      error: {
        type: "object",
        properties: {
          code: { type: "string", enum: ERROR_CODES.map((e) => e.code) },
          message: { type: "string" },
          field: { type: "string" },
          details: {},
        },
        required: ["code", "message"],
      },
    },
  };
  const paths: Record<string, Record<string, unknown>> = {};
  for (const e of ENDPOINTS) {
    const params = [...e.path.matchAll(/\{(\w+)\}/g)].map((m) => ({ name: m[1], in: "path", required: true, schema: { type: "string" } }));
    const body =
      e.path === "/posts" && e.method === "POST"
        ? { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/PostInput" } } } }
        : e.path === "/posts/{id}" && e.method === "PATCH"
          ? { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/PostInput" } } } }
          : e.example
            ? { required: true, content: { "application/json": { schema: { type: "object" }, example: JSON.parse(e.example) } } }
            : undefined;
    paths[e.path] ??= {};
    paths[e.path][e.method.toLowerCase()] = {
      summary: e.summary,
      description: e.detail,
      parameters: [
        ...params,
        { name: "X-Prasaar-Workspace", in: "header", required: false, schema: { type: "string" }, description: "Agency keys: workspace id or exact name." },
        ...(e.query ?? []).map((q) => ({ name: q.name, in: "query", required: false, description: q.about, schema: q.values ? { type: typeof q.values[0] === "number" ? "integer" : "string", enum: q.values } : { type: "string" } })),
        ...(e.method === "POST" && e.path === "/posts" ? [{ name: "Idempotency-Key", in: "header", required: false, schema: { type: "string", maxLength: 200 } }] : []),
      ],
      requestBody: body,
      responses: {
        [String(e.status ?? 200)]: { description: "OK", content: { "application/json": { schema: { type: "object" } } } },
        default: { description: "Error", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
      },
    };
  }
  const spec = {
    openapi: "3.1.0",
    info: {
      title: "Prasaar API",
      version: "1.0.0",
      description: "Schedule and publish posts to LinkedIn, Telegram, Bluesky and Mastodon (Instagram and Facebook Pages are coming soon). YouTube isn't available through the API. Docs: " + appUrl() + "/docs",
    },
    servers: [{ url: `${apiUrl()}/v1` }],
    security: [{ bearer: [] }],
    paths,
    components: {
      securitySchemes: { bearer: { type: "http", scheme: "bearer", description: "An API key starting with pk_live_, created under API in Prasaar." } },
      schemas: { PostInput: postBody, Error: error },
    },
  };
  return Response.json(spec, { headers: { "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" } });
}
