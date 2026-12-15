import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bot, Building2, CalendarDays, KeyRound, ShieldCheck, Users } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Prasaar for agencies",
  description: "Run every client's social media from one login: a workspace per client, team roles, and one API key your scripts and AI agents can use across clients.",
};

const POINTS = [
  { icon: Building2, title: "A workspace per client", body: "Each client gets their own connected accounts, calendar, posting times, media and history. Nothing mixes between brands." },
  { icon: Users, title: "Roles that fit how you work", body: "Owners, admins, editors and viewers per workspace. Freelancers see only the clients you add them to." },
  { icon: CalendarDays, title: "One calendar per client", body: "Plan the month, drag posts to new days, and filter by account or status before the client call." },
  { icon: KeyRound, title: "One API key, every client", body: "Create an \"All my workspaces\" key. Scripts pass the client's name on each request, so nothing posts to the wrong brand." },
  { icon: Bot, title: "AI agents that know your clients", body: "Connect Claude, Codex or Cursor once. Ask \"Schedule Acme's Diwali post for Friday\" and it picks the right workspace." },
  { icon: ShieldCheck, title: "Trust built in", body: "Posts never go out twice, retry on their own, and failures reach you by email in plain words. Data stays in Mumbai." },
];

export default function AgenciesPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="mx-auto max-w-4xl px-4 pt-16 pb-12 text-center sm:px-6">
          <p className="text-sm font-medium text-brand">For agencies</p>
          <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">Every client in one login. Every client in your AI agent.</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
            Prasaar gives each client a workspace of their own, and gives your team, scripts and AI assistants one way into all of them. Free to start.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button size="lg" className="h-11 px-5 text-[15px]" render={<Link href="/signup" />}>
              Set up your agency
            </Button>
            <Button size="lg" variant="outline" className="h-11 px-5 text-[15px]" render={<Link href="/docs#workspaces" />}>
              Agency API docs <ArrowRight />
            </Button>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {POINTS.map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-2xl border bg-background p-6">
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Icon className="size-5" />
                </span>
                <h2 className="mt-4 font-semibold">{title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t bg-muted/30">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight">How agencies set up</h2>
              <ol className="mt-6 space-y-4">
                {[
                  "Sign up and create a workspace for each client from the workspace menu.",
                  "Connect each client's accounts in their workspace. The client can log in to connect, or share access with you.",
                  "Invite your team with the right role in each workspace.",
                  "Create an \"All my workspaces\" API key and connect your AI assistant or automations.",
                ].map((step, i) => (
                  <li key={step} className="flex gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{i + 1}</span>
                    <span className="pt-0.5 text-muted-foreground">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="min-w-0">
              <pre className="overflow-x-auto rounded-2xl bg-zinc-950 p-5 text-[13px] leading-relaxed text-zinc-100">
                <code>{`# Which clients can this key reach?
GET /v1/workspaces

# Schedule for one client
POST /v1/posts
X-Prasaar-Workspace: Acme Realty
{
  "content": "Diwali offer: 10% off bookings this week",
  "platforms": ["instagram", "facebook"],
  "mediaUrls": ["https://acme.example/diwali.jpg"],
  "scheduledAt": "2026-10-30T18:00:00+05:30"
}`}</code>
              </pre>
              <p className="mt-4 text-sm text-muted-foreground">Coming next: client approval links, a client portal, and connection health alerts across clients.</p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
