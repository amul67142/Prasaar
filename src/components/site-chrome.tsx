import Link from "next/link";
import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";

const NAV = [
  { href: "/#features", label: "Features" },
  { href: "/#agents", label: "AI agents" },
  { href: "/agencies", label: "For agencies" },
  { href: "/docs", label: "API docs" },
  { href: "/#pricing", label: "Pricing" },
];

/** Header for the public pages: home, docs, agencies. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="Prasaar home">
          <Logo className="text-[28px]" />
        </Link>
        <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="hover:text-foreground">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="ghost" className="hidden sm:inline-flex" render={<Link href="/login" />}>
            Log in
          </Button>
          <Button render={<Link href="/signup" />}>Start free</Button>
          <details className="relative md:hidden">
            <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-lg hover:bg-muted [&::-webkit-details-marker]:hidden" aria-label="Menu">
              <span className="flex w-4 flex-col gap-1">
                <span className="h-0.5 rounded bg-foreground" />
                <span className="h-0.5 rounded bg-foreground" />
                <span className="h-0.5 rounded bg-foreground" />
              </span>
            </summary>
            <div className="absolute right-0 mt-2 flex w-48 flex-col rounded-xl border bg-background p-2 text-sm shadow-lg">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-lg px-3 py-2 hover:bg-muted">
                  {n.label}
                </Link>
              ))}
              <Link href="/login" className="rounded-lg px-3 py-2 hover:bg-muted">
                Log in
              </Link>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-3">
          <Logo className="text-[22px]" />
          <span className="whitespace-nowrap">© 2026 Prasaar · Powered by Artors</span>
        </div>
        <nav className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/docs" className="hover:text-foreground">API docs</Link>
          <Link href="/docs#mcp" className="hover:text-foreground">MCP</Link>
          <Link href="/agencies" className="hover:text-foreground">Agencies</Link>
          <a href="/llms.txt" className="hover:text-foreground">llms.txt</a>
          <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
          <Link href="/terms" className="hover:text-foreground">Terms</Link>
          <Link href="/data-deletion" className="hover:text-foreground">Data deletion</Link>
        </nav>
      </div>
    </footer>
  );
}
