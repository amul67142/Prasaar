import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { PageHeader, PageSkeleton } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { CodeTabs } from "@/components/code-tabs";
import { listApiKeys } from "@/lib/api/keys";
import { apiExamples } from "@/lib/api/snippets";
import { db } from "@/lib/db/mongo";
import { Member, Workspace } from "@/lib/db/models";
import { apiUrl } from "@/lib/env";
import { requireCtx } from "@/lib/session";
import { ApiKeys } from "./keys-client";

export const metadata: Metadata = { title: "API" };

async function Content() {
  const ctx = await requireCtx();
  await db();
  const [keys, ws, memberships] = await Promise.all([
    listApiKeys(ctx.userId),
    Workspace.findById(ctx.workspaceId).select("name").lean(),
    Member.countDocuments({ userId: ctx.userId }),
  ]);
  const api = apiUrl();
  return (
    <div className="space-y-6">
      <ApiKeys keys={keys} workspaceName={ws?.name ?? "this workspace"} multiWorkspace={memberships > 1} />

      <section className="rounded-2xl border bg-background p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Schedule a post with one request</h2>
            <p className="mt-1 text-[15px] text-muted-foreground">
              Base URL <code className="rounded bg-muted px-1 py-0.5 text-sm">{api}/v1</code>. Name platforms, or pass channel ids from{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-sm">GET /channels</code>. Leave out the time to save a draft.
            </p>
          </div>
          <Button variant="outline" render={<Link href="/docs" target="_blank" />}>
            <BookOpen /> API docs
          </Button>
        </div>
        <div className="mt-5">
          <CodeTabs examples={apiExamples(api)} />
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          API and MCP access are free and included, with the same plan limits as the dashboard. Up to 300 requests a minute per key. YouTube works only from the dashboard.
        </p>
      </section>
    </div>
  );
}

export default function ApiKeysPage() {
  return (
    <>
      <PageHeader title="API" description="Post from your own scripts, n8n, Make or Zapier, and connect AI assistants." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
