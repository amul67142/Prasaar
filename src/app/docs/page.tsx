import type { Metadata } from "next";
import Link from "next/link";
import { CodeTabs, CopyButton } from "@/components/code-tabs";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { ENDPOINTS, ERROR_CODES, POST_FIELDS } from "@/lib/api/reference";
import { TOOLS } from "@/lib/api/mcp";
import { apiExamples, mcpExamples, mcpUrl } from "@/lib/api/snippets";
import { apiUrl } from "@/lib/env";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "API and MCP docs",
  description: "Schedule social media posts from scripts, automations and AI agents with Prasaar's REST API and MCP server.",
};

const SECTIONS = [
  { id: "quickstart", label: "Quickstart" },
  { id: "auth", label: "Authentication" },
  { id: "workspaces", label: "Workspaces and agencies" },
  { id: "posts", label: "Creating posts" },
  { id: "media", label: "Media" },
  { id: "endpoints", label: "Endpoints" },
  { id: "errors", label: "Errors and limits" },
  { id: "mcp", label: "MCP for AI agents" },
  { id: "for-agents", label: "For LLMs" },
];

const METHOD_STYLE: Record<string, string> = {
  GET: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  POST: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  PATCH: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  DELETE: "bg-red-500/10 text-red-700 dark:text-red-300",
};

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="scroll-mt-24 border-t pt-10 font-display text-2xl font-bold tracking-tight first:border-0 first:pt-0">
      <a href={`#${id}`}>{children}</a>
    </h2>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em]">{children}</code>;
}

function Pre({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-xl bg-zinc-950 p-4 text-[13px] leading-relaxed text-zinc-100">
      <code>{children}</code>
    </pre>
  );
}

export default function DocsPage() {
  const root = apiUrl();
  const api = `${root}/v1`;
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[200px_1fr]">
        <aside className="hidden lg:block">
          <nav className="sticky top-24 space-y-1 text-sm">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="block rounded-lg px-3 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                {s.label}
              </a>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 space-y-6 text-[15px] leading-relaxed [&_p]:text-muted-foreground">
          <div className="space-y-3">
            <p className="text-sm font-medium !text-brand">Developers and AI agents</p>
            <h1 className="font-display text-4xl font-extrabold tracking-tight">Prasaar API and MCP</h1>
            <p className="text-lg">
              Schedule and publish to LinkedIn, Telegram, Bluesky and Mastodon from your code or your AI assistant, with Facebook and Instagram coming soon.
              Posts go through the same checks, queue and retries as the dashboard. Free to start: 3 accounts and 20 posts a month.
            </p>
            <p>
              YouTube isn&apos;t available through the API or MCP. Neither can read your channel&apos;s data or upload to it; a person schedules YouTube videos in the dashboard.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-sm">
              <span className="rounded-full border px-3 py-1">
                REST <Code>{api}</Code>
              </span>
              <span className="rounded-full border px-3 py-1">
                MCP <Code>{mcpUrl(root)}</Code>
              </span>
              <a href={`${api}/openapi.json`} className="rounded-full border px-3 py-1 hover:bg-muted">
                OpenAPI spec
              </a>
              <a href="/docs.md" className="rounded-full border px-3 py-1 hover:bg-muted">
                Markdown for LLMs
              </a>
            </div>
          </div>

          <H2 id="quickstart">Quickstart</H2>
          <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
            <li>
              <Link href="/signup" className="font-medium text-foreground underline underline-offset-4">
                Create a free account
              </Link>{" "}
              and connect your accounts under Channels.
            </li>
            <li>
              Under{" "}
              <Link href="/api-keys" className="font-medium text-foreground underline underline-offset-4">
                API
              </Link>
              , create a key. It starts with <Code>pk_live_</Code> and is shown once.
            </li>
            <li>Send your first post:</li>
          </ol>
          <CodeTabs examples={apiExamples(root)} label="Language" />
          <p>
            You get back the post with an <Code>id</Code>, its <Code>status</Code> and a delivery per account. Leave out <Code>scheduledAt</Code> to save a draft you can
            check in the calendar first.
          </p>

          <H2 id="auth">Authentication</H2>
          <p>
            Send the key in <Code>Authorization: Bearer pk_live_…</Code> (or <Code>X-Prasaar-Key</Code>). A key acts as the person who created it, with their role: viewers
            can read but not post. Keep keys on servers; anyone with the key can post as you. Revoke a key under API and it stops working at once.
          </p>

          <H2 id="workspaces">Workspaces and agencies</H2>
          <p>
            Each brand or client is a workspace with its own accounts, calendar and team. When you create a key, choose its reach:
          </p>
          <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
            <li>
              <span className="font-medium text-foreground">One workspace</span>: every request acts there. Best for a script that serves one brand.
            </li>
            <li>
              <span className="font-medium text-foreground">All my workspaces</span>: for agencies. Pick the client on each request with{" "}
              <Code>X-Prasaar-Workspace</Code> (id or exact name) or <Code>?workspace=</Code>. Without it, the key uses the workspace you last opened.
            </li>
          </ul>
          <Pre>{`curl ${api}/workspaces -H "Authorization: Bearer pk_live_YOUR_KEY"

curl ${api}/channels \\
  -H "Authorization: Bearer pk_live_YOUR_KEY" \\
  -H "X-Prasaar-Workspace: Acme Realty"`}</Pre>

          <H2 id="posts">Creating posts</H2>
          <p>
            <Code>POST /posts</Code> takes JSON. Name accounts by <Code>platforms</Code> (every active account on them) or exact <Code>channels</Code> ids. Choose at most
            one of <Code>scheduledAt</Code>, <Code>publishNow</Code>, <Code>queue</Code> or <Code>draft</Code>; with none, the post is a draft.
          </p>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <tbody>
                {POST_FIELDS.map((f) => (
                  <tr key={f.name} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 pl-4 align-top font-mono text-[13px] whitespace-nowrap">{f.name}</td>
                    <td className="py-2.5 pr-3 align-top text-xs whitespace-nowrap text-muted-foreground">{f.type}</td>
                    <td className="py-2.5 pr-4 text-muted-foreground">{f.about}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Each platform&apos;s rules (text length, media types and counts, formats such as reels) are checked before saving; <Code>GET /platforms</Code> lists them.
            Instagram, when it opens, needs a video or image. Send an <Code>Idempotency-Key</Code> header with any unique string so a retried request never creates a second post; the
            same key with a different body is refused.
          </p>
          <Pre>{`{
  "content": "New 3 BHK flats in Sector 65, site visits this Sunday.",
  "platforms": ["linkedin", "telegram"],
  "mediaUrls": ["https://example.com/tour.mp4"],
  "scheduledAt": "2026-12-20T10:00:00+05:30",
  "firstComment": "Book a visit: example.com/visit",
  "platformSettings": {
    "linkedin": { "content": "Our new Sector 65 project is open for site visits." }
  }
}`}</Pre>
          <p>
            Statuses: <Code>draft</Code>, <Code>scheduled</Code>, <Code>publishing</Code>, <Code>published</Code>, <Code>partially_published</Code>, <Code>failed</Code>.
            Each delivery has its own status, <Code>permalink</Code> once live, and an <Code>error</Code> in plain words if it failed. <Code>POST /posts/{"{id}"}/retry</Code>{" "}
            retries the failed ones.
          </p>

          <H2 id="media">Media</H2>
          <p>
            Public files are easiest: put up to 10 https links in <Code>mediaUrls</Code>, or import one with <Code>POST /media/import</Code> and reuse its id. For a file on
            your machine:
          </p>
          <Pre>{`# 1. Ask for an upload URL
curl ${api}/media -H "Authorization: Bearer pk_live_YOUR_KEY" -H "Content-Type: application/json" \\
  -d '{"filename":"reel.mp4","mime":"video/mp4","sizeBytes":18234567}'

# 2. PUT the bytes to upload.url with the headers it gave you
curl -X PUT "<upload.url>" -H "Content-Type: video/mp4" --data-binary @reel.mp4

# 3. Mark it complete, then pass the id in "media"
curl -X POST ${api}/media/<id>/complete -H "Authorization: Bearer pk_live_YOUR_KEY"`}</Pre>

          <H2 id="endpoints">Endpoints</H2>
          <p>
            Base URL <Code>{api}</Code>
          </p>
          <ul className="divide-y rounded-xl border">
            {ENDPOINTS.map((e) => (
              <li key={`${e.method} ${e.path}`} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:gap-4">
                <span className="flex shrink-0 items-center gap-2 sm:w-64">
                  <span className={cn("w-14 rounded px-1.5 py-0.5 text-center font-mono text-[11px] font-semibold", METHOD_STYLE[e.method])}>{e.method}</span>
                  <span className="font-mono text-[13px]">{e.path}</span>
                </span>
                <span className="text-sm text-muted-foreground">
                  {e.summary}
                  {e.detail ? ` ${e.detail}` : ""}
                </span>
              </li>
            ))}
          </ul>

          <H2 id="errors">Errors and limits</H2>
          <p>
            Errors come as <Code>{`{ "error": { "code", "message", "field", "details" } }`}</Code> with a plain-words message you can show to people. Each key can make 300
            requests a minute; past that you get 429 with <Code>Retry-After</Code>.
          </p>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <tbody>
                {ERROR_CODES.map((e) => (
                  <tr key={e.code} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 pl-4 font-mono text-[13px] whitespace-nowrap">{e.code}</td>
                    <td className="py-2.5 pr-3 text-muted-foreground">{e.status}</td>
                    <td className="py-2.5 pr-4 text-muted-foreground">{e.about}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <H2 id="mcp">MCP for AI agents</H2>
          <p>
            Prasaar runs a remote MCP server, so assistants like Claude, Codex, Cursor and VS Code can draft, schedule and check posts when you ask in plain words. It uses
            Streamable HTTP and the same API key.
          </p>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            Server URL <Code>{mcpUrl(root)}</Code> <CopyButton text={mcpUrl(root)} />
          </div>
          <CodeTabs examples={mcpExamples(root)} label="Assistant" />
          <p>
            Agency keys see every client: the assistant calls <Code>list_workspaces</Code> and passes <Code>workspace</Code> on each tool. Assistants are told to
            confirm with you before publishing straight away or deleting.
          </p>
          <ul className="grid gap-x-8 gap-y-3 rounded-xl border p-4 sm:grid-cols-2">
            {TOOLS.map((t) => (
              <li key={t.name} className="text-sm">
                <code className="font-mono font-medium">{t.name}</code>
                <span className="block text-muted-foreground">{t.description}</span>
              </li>
            ))}
          </ul>

          <H2 id="for-agents">For LLMs and coding agents</H2>
          <p>
            Point your agent at <a href="/llms.txt" className="font-medium text-foreground underline underline-offset-4">/llms.txt</a> or the whole reference as{" "}
            <a href="/docs.md" className="font-medium text-foreground underline underline-offset-4">Markdown</a>. Building a client? The{" "}
            <a href={`${api}/openapi.json`} className="font-medium text-foreground underline underline-offset-4">OpenAPI 3.1 spec</a> works with code generators and
            tools like Postman.
          </p>
          <p>
            Agents can&apos;t sign up, connect social accounts or create keys; a person does that once in the dashboard. After that the agent can do the rest, except on YouTube.
          </p>
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}
