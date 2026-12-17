import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { CodeTabs, CopyButton } from "@/components/code-tabs";
import { TOOLS } from "@/lib/api/mcp";
import { AGENT_PROMPTS, mcpExamples, mcpUrl } from "@/lib/api/snippets";
import { apiUrl } from "@/lib/env";

export const metadata: Metadata = { title: "MCP" };

export default function McpPage() {
  const api = apiUrl();
  const url = mcpUrl(api);
  return (
    <>
      <PageHeader title="Connect your AI assistant" description="Let Claude, ChatGPT Codex, Cursor and other assistants plan and schedule posts for you, in plain words." />
      <div className="space-y-6">
        <section className="rounded-2xl border bg-background p-6">
          <h2 className="text-lg font-semibold">1. Create an API key</h2>
          <p className="mt-1 text-[15px] text-muted-foreground">The assistant uses it to act as you. Agencies: choose &ldquo;All my workspaces&rdquo; to work across clients.</p>
          <Button className="mt-4" render={<Link href="/api-keys" />}>
            <KeyRound /> Create a key
          </Button>
        </section>

        <section className="rounded-2xl border bg-background p-6">
          <h2 className="text-lg font-semibold">2. Add Prasaar to your assistant</h2>
          <div className="mt-2 mb-5 flex flex-wrap items-center gap-2 text-[15px] text-muted-foreground">
            Server URL
            <code className="rounded bg-muted px-1.5 py-0.5 text-sm text-foreground">{url}</code>
            <CopyButton text={url} />
          </div>
          <CodeTabs examples={mcpExamples(api)} label="Assistant" />
          <p className="mt-3 text-sm text-muted-foreground">Replace pk_live_YOUR_KEY with your key. Restart the assistant if it doesn&apos;t pick up the change.</p>
        </section>

        <section className="rounded-2xl border bg-background p-6">
          <h2 className="text-lg font-semibold">3. Ask in plain words</h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {AGENT_PROMPTS.map((p) => (
              <li key={p.you} className="rounded-xl border p-4 text-[15px]">
                <p>
                  <span className="font-medium">You: </span>&ldquo;{p.you}&rdquo;
                </p>
                <p className="mt-2 text-muted-foreground">
                  <span className="font-medium text-foreground">Assistant: </span>
                  {p.ai}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            Assistants are told to confirm before publishing immediately or deleting. Everything they do goes through the same checks, queue and logs as the dashboard. They can&apos;t see or post to YouTube; do that here yourself.
          </p>
        </section>

        <section className="rounded-2xl border bg-background p-6">
          <h2 className="text-lg font-semibold">{TOOLS.length} tools</h2>
          <ul className="mt-4 grid gap-x-8 gap-y-3 md:grid-cols-2">
            {TOOLS.map((t) => (
              <li key={t.name} className="text-sm">
                <code className="font-mono font-medium">{t.name}</code>
                <span className="block text-muted-foreground">{t.description}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
