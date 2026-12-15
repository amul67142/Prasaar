import { apiUrl, appUrl } from "@/lib/env";

/** llms.txt: where AI agents find Prasaar's docs. */
export function GET() {
  const base = appUrl();
  const api = apiUrl();
  const body = `# Prasaar

> Social media scheduler built for AI agents, made in India. Schedule and publish to LinkedIn, YouTube, Telegram, Bluesky and Mastodon from a calendar, a REST API or an MCP server (Facebook and Instagram coming soon). Free plan: 3 connected accounts, 20 posts a month.

## Docs

- [API and MCP docs (Markdown)](${base}/docs.md): authentication, endpoints, post fields, uploads, errors, MCP setup and tools
- [OpenAPI spec](${api}/v1/openapi.json): machine-readable REST API
- [Docs for people](${base}/docs)

## Connect

- REST base URL: ${api}/v1
- MCP server (Streamable HTTP): ${api}/mcp
- Auth: Authorization: Bearer pk_live_… (the user creates the key at ${base}/api-keys; agents can't)

## Optional

- [For agencies](${base}/agencies): client workspaces, one key across clients
- [Privacy](${base}/privacy)
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
