"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/** Tabbed code snippets with a copy button. Used in the app and the public docs. */
export function CodeTabs({ examples, label = "Language" }: { examples: Record<string, string>; label?: string }) {
  const names = Object.keys(examples);
  const [tab, setTab] = useState(names[0]);
  const code = examples[tab] ?? examples[names[0]];
  return (
    <div className="overflow-hidden rounded-xl border">
      <div className="flex items-center justify-between gap-2 border-b bg-background px-2">
        <div className="flex overflow-x-auto overflow-y-hidden [scrollbar-width:none]" role="tablist" aria-label={label}>
          {names.map((l) => (
            <button
              key={l}
              type="button"
              role="tab"
              aria-selected={l === tab}
              onClick={() => setTab(l)}
              className={cn(
                "-mb-px shrink-0 border-b-2 px-3 py-3 text-sm transition-colors",
                l === tab ? "border-brand font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {l}
            </button>
          ))}
        </div>
        <CopyButton text={code} />
      </div>
      <pre className="overflow-x-auto bg-zinc-950 p-5 text-[13px] leading-relaxed text-zinc-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function CopyButton({ text, label = "Copy", className }: { text: string; label?: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          toast.success("Copied");
        } catch {
          toast.error("Couldn't copy. Select the text and copy it instead.");
        }
      }}
      className={cn("flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground", className)}
    >
      <Copy className="size-4" /> {label}
    </button>
  );
}
