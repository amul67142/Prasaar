import { apiUrl, appUrl } from "@/lib/env";
import { docsMarkdown } from "@/lib/api/reference";

/** The API and MCP docs as Markdown, for AI agents and LLM tools. */
export function GET() {
  return new Response(docsMarkdown(appUrl(), apiUrl()), { headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
