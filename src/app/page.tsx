import Link from "next/link";
import { ArrowRight, Bot, Building2, CalendarDays, Check, Clock, IndianRupee, PenLine, RotateCw, ShieldCheck, Users } from "lucide-react";
import { AGENTS, AgentTile } from "@/components/agent-logos";
import { CodeTabs } from "@/components/code-tabs";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { AGENT_PROMPTS, mcpExamples } from "@/lib/api/snippets";
import { apiUrl } from "@/lib/env";
import { Glyph, PlatformIcon, UPCOMING } from "@/components/platform-icon";
import { Button } from "@/components/ui/button";
import { AWAITING_APPROVAL } from "@/lib/platforms/availability";
import { API_PLATFORMS, PLATFORMS, PLATFORM_INFO, type Platform } from "@/lib/platforms/catalog";

// Facebook and Instagram open once Meta approves the app (see lib/platforms/availability.ts).
const LIVE = PLATFORMS.filter((p) => !AWAITING_APPROVAL.includes(p));
import { cn } from "@/lib/utils";

const FEATURES = [
  {
    icon: PenLine,
    title: "Write once, fit every platform",
    body: "One composer for all your accounts. Change the text for LinkedIn or YouTube when you want to, and see character limits and media rules checked as you type.",
  },
  {
    icon: CalendarDays,
    title: "A calendar your team shares",
    body: "Month, week and day views. Drag a post to a new day to move it. Filter by account or status to see what's going out.",
  },
  {
    icon: Clock,
    title: "Queue with posting times",
    body: "Set weekly times for each account. Add a post to the queue and it takes the next free slot, in IST by default.",
  },
  {
    icon: Bot,
    title: "Built for AI agents",
    body: "A REST API and an MCP server, so Claude, Codex, Cursor, n8n or your own scripts can draft, schedule and check posts for you. YouTube stays in the dashboard, where you approve each video.",
  },
  {
    icon: Users,
    title: "Workspaces and roles",
    body: "A workspace per brand or client, with owners, admins, editors and viewers. One login moves between all of them.",
  },
  {
    icon: RotateCw,
    title: "Publishing you can trust",
    body: "Posts go out on time, retry on their own when a platform is busy, and never post twice. If something fails, you get an email in plain words.",
  },
  {
    icon: IndianRupee,
    title: "Made for India",
    body: "IST scheduling by default, servers in Mumbai, and support in Indian hours. Hindi is coming soon.",
  },
];

const FAQ = [
  {
    q: "Which platforms can I post to?",
    a: "LinkedIn, YouTube, Telegram, Bluesky and Mastodon today. Facebook Pages and Instagram open as soon as Meta approves Prasaar. Threads, X, Google Business Profile, TikTok and Pinterest follow.",
  },
  {
    q: "Is my data stored in India?",
    a: "Yes. Our database and servers run in Mumbai. Account logins from each platform are encrypted, and we only use them to publish the posts you schedule.",
  },
  {
    q: "How does billing work?",
    a: "Prasaar is free for now: up to 3 connected accounts and 20 posts a month, with the API and MCP included. Paid plans for more accounts will be priced in rupees with GST invoices, and we'll tell you well before anything changes.",
  },
  {
    q: "Can I manage accounts for my clients?",
    a: "Yes. Create a workspace for each client, invite your team with the right role, and switch between clients from one login.",
  },
  {
    q: "Can AI assistants post for me?",
    a: "Yes. Connect Claude, ChatGPT Codex, Cursor, VS Code or any MCP client with an API key and ask in plain words: \"Schedule this on LinkedIn tomorrow at 9.\" Assistants are told to confirm before publishing straight away, and every post goes through the same checks as the dashboard. YouTube is the exception: assistants can't see your channel or post to it, so you schedule those videos yourself in the dashboard.",
  },
  {
    q: "Is there an API?",
    a: "Yes, both are live. A REST API for scripts, n8n, Make and Zapier, and an MCP server for AI assistants. They cover every platform except YouTube, which you use from the dashboard. Create a key under API in the dashboard; the API docs are linked at the top of this page.",
  },
];

const PREVIEW: { day: number; items: { time: string; text: string; platforms: Platform[] }[] }[] = [
  { day: 3, items: [{ time: "9:00", text: "Diwali offer", platforms: ["linkedin", "telegram"] }] },
  { day: 5, items: [{ time: "11:30", text: "Site visit open", platforms: ["linkedin"] }] },
  { day: 9, items: [{ time: "18:00", text: "New flats tour", platforms: ["youtube"] }, { time: "19:00", text: "Channel update", platforms: ["telegram"] }] },
  { day: 12, items: [{ time: "10:00", text: "Client story", platforms: ["linkedin", "bluesky"] }] },
];

// Drawn rather than the 🇮🇳 emoji, which Windows shows as the letters "IN".
function IndianFlag({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 20" className={className} role="img" aria-label="Indian flag">
      <rect width="30" height="20" fill="#FFFFFF" />
      <rect width="30" height="6.67" fill="#FF9933" />
      <rect y="13.33" width="30" height="6.67" fill="#138808" />
      <g stroke="#000080" fill="none">
        <circle cx="15" cy="10" r="2.9" strokeWidth="0.55" />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i * Math.PI) / 12;
          return <line key={i} x1={15 - 2.9 * Math.cos(a)} y1={10 - 2.9 * Math.sin(a)} x2={15 + 2.9 * Math.cos(a)} y2={10 + 2.9 * Math.sin(a)} strokeWidth="0.25" />;
        })}
      </g>
      <circle cx="15" cy="10" r="0.6" fill="#000080" />
    </svg>
  );
}

function ProductPreview() {
  const days = Array.from({ length: 14 }, (_, i) => i + 1);
  return (
    <div className="relative rounded-3xl border bg-background p-4 shadow-xl shadow-black/5 sm:p-5" aria-hidden="true">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="font-display text-lg font-bold">November 2026</p>
          <p className="text-xs text-muted-foreground">6 posts scheduled · 4 accounts</p>
        </div>
        <div className="flex gap-1 rounded-lg bg-muted p-0.5 text-xs">
          <span className="rounded-md px-2 py-1 text-muted-foreground">Week</span>
          <span className="rounded-md bg-background px-2 py-1 font-medium shadow-xs">Month</span>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1.5 text-[11px]">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i} className="pb-1 text-center font-medium text-muted-foreground">
            {d}
          </span>
        ))}
        {days.map((d) => {
          const cell = PREVIEW.find((p) => p.day === d);
          return (
            <div key={d} className={cn("min-h-16 rounded-lg border p-1.5 sm:min-h-20", d === 9 && "border-brand/50 bg-brand-soft")}>
              <span className={cn("text-[11px] text-muted-foreground", d === 9 && "font-semibold text-foreground")}>{d}</span>
              <div className="mt-1 space-y-1">
                {cell?.items.map((it) => (
                  <div key={it.text} className="rounded-md bg-muted px-1 py-0.5">
                    <div className="flex gap-0.5">
                      {it.platforms.map((p) => (
                        <PlatformIcon key={p} platform={p} size="xs" />
                      ))}
                    </div>
                    <p className="mt-0.5 hidden truncate leading-tight sm:block">
                      {it.time} {it.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="absolute -bottom-5 left-6 hidden items-center gap-2 rounded-xl border bg-background px-3 py-2 text-xs shadow-lg sm:flex">
        <span className="size-2 rounded-full bg-emerald-500" />
        Published to LinkedIn and Telegram · 9:00 AM
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 pb-20 sm:px-6 sm:pt-20 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-sm text-muted-foreground">
              <IndianFlag className="h-3 w-[18px] rounded-[2px] ring-1 ring-black/10" />
              Made in India
            </p>
            <h1 className="font-display text-4xl font-extrabold tracking-tight text-balance sm:text-5xl lg:text-[56px] lg:leading-[1.05]">
              The social media scheduler built for <span className="text-brand">AI agents</span>.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-pretty text-muted-foreground">
              Schedule to LinkedIn, YouTube, Telegram, Bluesky and Mastodon from one calendar. Use our API or your AI assistant for every platform except YouTube. Made for
              Indian creators, businesses and the agencies that run them.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" className="h-11 px-5 text-[15px]" render={<Link href="/signup" />}>
                Create a free account
              </Button>
              <Button size="lg" variant="outline" className="h-11 px-5 text-[15px]" render={<Link href="/docs" />}>
                Read the API docs
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">Free for up to 3 accounts, API and MCP included. No card needed.</p>
          </div>
          <ProductPreview />
        </section>

        <section id="platforms" className="scroll-mt-20 border-y bg-muted/30">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <p className="mb-6 text-center text-sm font-medium text-muted-foreground">Post to the platforms your audience uses</p>
            <ul className="flex flex-wrap justify-center gap-3">
              {LIVE.map((p) => (
                <li key={p} className="flex items-center gap-2 rounded-full border bg-background py-1.5 pr-4 pl-1.5 text-sm">
                  <PlatformIcon platform={p} size="md" /> {PLATFORM_INFO[p].label}
                </li>
              ))}
              {AWAITING_APPROVAL.map((p) => (
                <li key={p} className="flex items-center gap-2 rounded-full border border-dashed py-1.5 pr-4 pl-1.5 text-sm text-muted-foreground">
                  <PlatformIcon platform={p} size="md" muted /> {PLATFORM_INFO[p].label}
                  <span className="text-xs">· Coming soon</span>
                </li>
              ))}
              {UPCOMING.map((u) => (
                <li key={u.key} className="flex items-center gap-2 rounded-full border border-dashed py-1.5 pr-4 pl-1.5 text-sm text-muted-foreground">
                  <span className="flex size-6 items-center justify-center rounded-md bg-muted-foreground/30 text-white">
                    <Glyph path={u.path} className="size-3.5" />
                  </span>
                  {u.label}
                  <span className="text-xs">· Coming soon</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Everything to run your social calendar</h2>
            <p className="mt-3 text-lg text-muted-foreground">From the first draft to the published link, in one place your whole team can use.</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-2xl border bg-background p-6">
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <AgentsSection />

        <section id="pricing" className="scroll-mt-20 border-t bg-muted/30">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <PricingFree />
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-20 sm:px-6">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Questions</h2>
          <div className="mt-8 divide-y rounded-2xl border bg-background">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="text-xl leading-none text-muted-foreground transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-brand-soft p-8 sm:flex-row sm:items-center sm:p-10">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Start posting smarter today</h2>
              <p className="mt-2 text-muted-foreground">Connect your first accounts in a few minutes.</p>
            </div>
            <Button size="lg" className="h-11 px-5 text-[15px]" render={<Link href="/signup" />}>
              Create a free account
            </Button>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

const FREE_INCLUDES = [
  "3 connected accounts",
  "20 posts a month",
  "Schedule up to 30 days ahead",
  "REST API and MCP server for AI agents",
  "Workspaces and team roles",
  "Analytics, failure alerts, retries",
];

function PricingFree() {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
      <div className="max-w-xl">
        <p className="text-sm font-medium text-brand">Pricing</p>
        <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">Start free. No card needed.</h2>
        <p className="mt-3 text-lg text-muted-foreground">
          Connect up to 3 accounts and post from the calendar, the API or your AI assistant (YouTube from the calendar only). Plans for more accounts and agencies are coming, priced in rupees with GST invoices.
        </p>
      </div>
      <div className="rounded-3xl border-2 border-brand bg-background p-6 sm:p-8">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="text-lg font-semibold">Free</h3>
          <p className="font-display text-4xl font-bold">₹0</p>
        </div>
        <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
          {FREE_INCLUDES.map((item) => (
            <li key={item} className="flex items-start gap-2 text-sm">
              <Check className="mt-0.5 size-4 shrink-0 text-brand" />
              {item}
            </li>
          ))}
        </ul>
        <Button className="mt-6 w-full" size="lg" render={<Link href="/signup" />}>
          Create a free account
        </Button>
      </div>
    </div>
  );
}

function AgentsSection() {
  const setup = mcpExamples(apiUrl());
  return (
    <section id="agents" className="scroll-mt-20 border-t bg-muted/30">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium text-brand">For developers and AI agents</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">Let your tools post for you</h2>
          <p className="mt-3 text-lg text-muted-foreground">One API key works for scripts, automations and AI assistants. Same checks, queue and retries as the dashboard.</p>
        </div>

        <div className="mt-12 grid gap-5 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col rounded-3xl border bg-background p-7 sm:p-9">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-sm font-medium text-emerald-700 dark:text-emerald-400">
              <span className="size-2 rounded-full bg-emerald-500" /> REST API
            </span>
            <h3 className="mt-4 text-2xl font-semibold tracking-tight">One POST request, many platforms.</h3>
            <p className="mt-2 text-muted-foreground">Cron jobs, CI, n8n, Make, Zapier or your own app. Name the platforms, attach media by URL, pick a time.</p>
            <ul className="mt-6 grid grid-cols-4 gap-4 sm:grid-cols-6">
              {API_PLATFORMS.map((p) => {
                const soon = AWAITING_APPROVAL.includes(p);
                return (
                  <li key={p} className="flex flex-col items-center gap-1.5 text-center text-xs text-muted-foreground" title={soon ? "Coming soon" : undefined}>
                    <PlatformIcon platform={p} size="lg" muted={soon} className={soon ? "opacity-50" : undefined} />
                    {PLATFORM_INFO[p].label.replace(" Page", "")}
                    {soon ? <span className="-mt-1 text-[10px]">Soon</span> : null}
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-sm text-muted-foreground">YouTube isn&apos;t available through the API or AI assistants. You schedule those videos yourself in the dashboard.</p>
            <pre className="mt-6 overflow-x-auto rounded-xl bg-zinc-950 p-4 text-xs leading-relaxed text-zinc-100">
              <code>{`POST ${apiUrl()}/v1/posts
{
  "content": "Site visits open this Sunday!",
  "platforms": ["linkedin", "telegram"],
  "mediaUrls": ["https://example.com/flat-tour.mp4"],
  "scheduledAt": "2026-12-20T10:00:00+05:30"
}`}</code>
            </pre>
            <Button className="mt-6 w-full" size="lg" render={<Link href="/docs" />}>
              Read the API docs <ArrowRight />
            </Button>
          </div>

          <div className="flex min-w-0 flex-col rounded-3xl border bg-background p-7 sm:p-9">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-violet-500/10 px-3 py-1 text-sm font-medium text-violet-700 dark:text-violet-300">
              <Bot className="size-4" /> For AI agents
            </span>
            <h3 className="mt-4 text-2xl font-semibold tracking-tight">Your assistant calls Prasaar&apos;s MCP server.</h3>
            <p className="mt-2 text-muted-foreground">14 tools to draft, schedule, check, retry and report, across every client workspace. No glue code.</p>
            <ul className="mt-6 grid grid-cols-4 gap-x-3 gap-y-4 sm:grid-cols-6">
              {AGENTS.map((a) => (
                <li key={a.name}>
                  <AgentTile {...a} />
                </li>
              ))}
            </ul>
            <p className="mt-6 text-center text-muted-foreground">
              &ldquo;Schedule a LinkedIn post for tomorrow at 9 am.&rdquo;
              <span className="block text-sm">No coding needed. Just plain words.</span>
            </p>
            <Button className="mt-auto w-full bg-violet-600 text-white hover:bg-violet-700" size="lg" render={<Link href="/docs#mcp" />}>
              See how it works <ArrowRight />
            </Button>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.1fr_1fr]">
          <div className="min-w-0 rounded-3xl border bg-background p-7 sm:p-9">
            <h3 className="text-xl font-semibold tracking-tight">Just tell your AI what to post</h3>
            <ul className="mt-5 space-y-4">
              {AGENT_PROMPTS.map((p) => (
                <li key={p.you} className="space-y-2 text-[15px]">
                  <p className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-primary-foreground">{p.you}</p>
                  <p className="w-fit max-w-[90%] rounded-2xl rounded-bl-md bg-muted px-4 py-2.5">{p.ai}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex min-w-0 flex-col rounded-3xl border bg-background p-7 sm:p-9">
            <h3 className="text-xl font-semibold tracking-tight">Set up in 2 minutes</h3>
            <p className="mt-1 mb-5 text-muted-foreground">Create a key under API in Prasaar, then add the server to your assistant.</p>
            <CodeTabs examples={{ "Claude Code": setup["Claude Code"], Cursor: setup.Cursor, "Codex CLI": setup["Codex CLI"] }} label="Assistant" />
            <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              Assistants confirm before publishing straight away or deleting. Keys can be limited to one workspace and revoked any time.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col items-start justify-between gap-6 rounded-3xl bg-primary p-7 text-primary-foreground sm:flex-row sm:items-center sm:p-9">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 text-sm font-medium text-brand">
              <Building2 className="size-4" /> For agencies
            </p>
            <h3 className="mt-2 text-2xl font-semibold tracking-tight">Every client in its own workspace, one login, one API key</h3>
            <p className="mt-2 text-primary-foreground/75">Separate accounts, calendars and teams per client. Your scripts and AI agents pick the client on every request, so nothing posts to the wrong brand.</p>
          </div>
          <Button variant="secondary" size="lg" render={<Link href="/agencies" />}>
            Prasaar for agencies <ArrowRight />
          </Button>
        </div>
      </div>
    </section>
  );
}
