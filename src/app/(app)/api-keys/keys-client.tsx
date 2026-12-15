"use client";

import { useState, useTransition } from "react";
import { KeyRound, Plus, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyButton } from "@/components/code-tabs";
import { cn } from "@/lib/utils";
import type { ApiKeyView } from "@/lib/api/keys";
import { createKeyAction, revokeKeyAction } from "./actions";

const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Never");

export function ApiKeys({ keys, workspaceName, multiWorkspace }: { keys: ApiKeyView[]; workspaceName: string; multiWorkspace: boolean }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [scope, setScope] = useState<"workspace" | "all">("workspace");
  const [created, setCreated] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<ApiKeyView | null>(null);
  const [pending, start] = useTransition();

  const create = () =>
    start(async () => {
      const res = await createKeyAction(name || "API key", scope);
      if (!res.ok) return void toast.error(res.error.message);
      setCreated(res.data.key);
      setName("");
    });

  return (
    <section className="rounded-2xl border bg-background p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">API keys</h2>
          <p className="mt-1 text-[15px] text-muted-foreground">
            A key acts as you, with your role in the workspace. It works for the REST API and the MCP server. Each key is shown once.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus /> Create key
        </Button>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[600px] text-left text-[15px]">
          <thead>
            <tr className="border-b text-sm text-muted-foreground">
              <th className="pb-3 font-medium">Name</th>
              <th className="pb-3 font-medium">Key</th>
              <th className="pb-3 font-medium">Works in</th>
              <th className="pb-3 font-medium">Created</th>
              <th className="pb-3 font-medium">Last used</th>
              <th className="pb-3 text-right font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {keys.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted-foreground">
                  No keys yet
                </td>
              </tr>
            ) : (
              keys.map((k) => (
                <tr key={k.id} className="border-b last:border-0">
                  <td className="py-3 font-medium">{k.name}</td>
                  <td className="py-3 font-mono text-sm text-muted-foreground">{k.prefix}…</td>
                  <td className="py-3 text-sm">{k.workspace ? k.workspace.name : <span className="font-medium">All your workspaces</span>}</td>
                  <td className="py-3 text-sm text-muted-foreground">{fmt(k.createdAt)}</td>
                  <td className="py-3 text-sm text-muted-foreground">{fmt(k.lastUsedAt)}</td>
                  <td className="py-3 text-right">
                    <Button variant="ghost" size="icon-sm" aria-label={`Revoke ${k.name}`} onClick={() => setRevoking(k)}>
                      <Trash2 className="text-muted-foreground" />
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setCreated(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          {created ? (
            <>
              <DialogHeader>
                <DialogTitle>Copy your key now</DialogTitle>
                <DialogDescription>For your security we only store a fingerprint of it. You won&apos;t see it again.</DialogDescription>
              </DialogHeader>
              <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-2 pl-3">
                <code className="min-w-0 flex-1 truncate font-mono text-sm">{created}</code>
                <CopyButton text={created} />
              </div>
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
                Keep it out of browser code and public repos. Anyone with it can post as you.
              </p>
              <DialogFooter>
                <Button onClick={() => setOpen(false)}>Done</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Create an API key</DialogTitle>
                <DialogDescription>Use it in scripts, n8n or Make, or to connect an AI assistant over MCP.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="key-name">Name</Label>
                  <Input id="key-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Claude Code, n8n, Reels pipeline" maxLength={60} />
                </div>
                <fieldset className="space-y-2">
                  <legend className="mb-1.5 text-sm font-medium">Works in</legend>
                  <ScopeOption checked={scope === "workspace"} onSelect={() => setScope("workspace")} title={`Only ${workspaceName}`} hint="Safest. Requests always act in this workspace." />
                  <ScopeOption
                    checked={scope === "all"}
                    onSelect={() => setScope("all")}
                    title="All my workspaces"
                    hint={multiWorkspace ? "For agencies: pick the client per request (X-Prasaar-Workspace header or the workspace argument)." : "Also covers workspaces you create or join later."}
                  />
                </fieldset>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={create} disabled={pending}>
                  <KeyRound /> {pending ? "Creating…" : "Create key"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!revoking} onOpenChange={(o) => !o && setRevoking(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke {revoking?.name}?</DialogTitle>
            <DialogDescription>Scripts and assistants using it stop working at once. This can&apos;t be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevoking(null)}>
              Keep
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await revokeKeyAction(revoking!.id);
                  if (!res.ok) return void toast.error(res.error.message);
                  toast.success("Key revoked");
                  setRevoking(null);
                })
              }
            >
              Revoke key
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function ScopeOption({ checked, onSelect, title, hint }: { checked: boolean; onSelect: () => void; title: string; hint: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={cn("flex w-full items-start gap-3 rounded-xl border p-3 text-left transition", checked ? "border-brand bg-brand-soft" : "hover:border-foreground/25")}
    >
      <span className={cn("mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border", checked && "border-brand")}>
        {checked ? <span className="size-2 rounded-full bg-brand" /> : null}
      </span>
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}
