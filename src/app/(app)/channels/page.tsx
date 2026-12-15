import { Suspense } from "react";
import type { Metadata } from "next";
import { Link2 } from "lucide-react";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/page-header";
import { can } from "@/lib/permissions";
import { closedPlatforms } from "@/lib/platforms/availability";
import { currentUser, requireCtx } from "@/lib/session";
import { listChannels } from "@/lib/services/channels";
import { getUsage } from "@/lib/services/usage";
import { formatInTz } from "@/lib/time";
import { ChannelRow, ConnectButton, Flash, PlatformStrip } from "./channels-client";

export const metadata: Metadata = { title: "Channels" };

async function Content({ searchParams }: { searchParams: PageProps<"/channels">["searchParams"] }) {
  const sp = await searchParams;
  const ctx = await requireCtx();
  const [channels, usage, user] = await Promise.all([listChannels(ctx), getUsage(ctx), currentUser()]);
  const closed = closedPlatforms(user?.email);
  const manage = can(ctx.role, "channel:manage");
  const counts = channels.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.platform]: (acc[c.platform] ?? 0) + 1 }), {});

  return (
    <>
      <PageHeader title="Channels" description="Manage your connected social media channels" actions={manage ? <ConnectButton closed={closed} /> : null} />
      <Flash error={typeof sp.error === "string" ? sp.error : undefined} connected={typeof sp.connected === "string" ? sp.connected : undefined} />
      <PlatformStrip counts={counts} manage={manage} closed={closed} />

      <div className="mt-8 mb-3 flex items-center justify-between">
        <p className="font-medium">
          {usage.channels}/{usage.channelsLimit} channels used across workspace
        </p>
        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{usage.plan} plan</span>
      </div>

      {channels.length === 0 ? (
        <div className="rounded-2xl border bg-background">
          <EmptyState
            icon={<Link2 />}
            title="No channels yet"
            description={
              closed.length
                ? "Connect a LinkedIn, YouTube, Telegram, Bluesky or Mastodon account to start posting. Facebook and Instagram are coming soon."
                : "Connect a Facebook Page, Instagram, LinkedIn, YouTube, Telegram, Bluesky or Mastodon account to start posting."
            }
            action={manage ? <ConnectButton closed={closed} /> : undefined}
          />
        </div>
      ) : (
        <ul className="space-y-3">
          {channels.map((c) => (
            <ChannelRow
              key={c.id}
              channel={c}
              manage={manage}
              expiresLabel={c.tokenExpiresAt ? formatInTz(c.tokenExpiresAt, ctx.timezone, "d MMM yyyy") : undefined}
            />
          ))}
        </ul>
      )}
    </>
  );
}

export default function ChannelsPage(props: PageProps<"/channels">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}
