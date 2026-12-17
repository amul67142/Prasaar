// Client-safe platform metadata. No secrets, no server imports.

export const PLATFORMS = ["facebook", "instagram", "linkedin", "telegram", "bluesky", "mastodon", "youtube"] as const;
export type Platform = (typeof PLATFORMS)[number];

/**
 * Platforms people use only from the dashboard. YouTube's developer policies (III.I.15) don't let us
 * offer its data or uploads through our own API, so the REST API, the MCP server and the ingest
 * routes leave these out completely. Removing one from this list breaks our agreement with Google.
 */
export const DASHBOARD_ONLY = ["youtube"] as const satisfies readonly Platform[];
export type ApiPlatform = Exclude<Platform, (typeof DASHBOARD_ONLY)[number]>;

export function isDashboardOnly(p: string): boolean {
  return (DASHBOARD_ONLY as readonly string[]).includes(p);
}

/** What the REST API and MCP server can reach. */
export const API_PLATFORMS = PLATFORMS.filter((p): p is ApiPlatform => !isDashboardOnly(p));

export const DASHBOARD_ONLY_MESSAGE = "YouTube works only from the Prasaar dashboard, not through the API, AI assistants or automations.";

export type ConnectMethod = "oauth" | "form";

export const PLATFORM_INFO: Record<
  Platform,
  { label: string; color: string; connect: ConnectMethod; connectHint: string }
> = {
  facebook: {
    label: "Facebook Page",
    color: "#1877F2",
    connect: "oauth",
    connectHint: "Log in with Facebook and pick the Pages to add.",
  },
  instagram: {
    label: "Instagram",
    color: "#E1306C",
    connect: "oauth",
    connectHint: "Log in with Instagram. Business or Creator accounts.",
  },
  linkedin: {
    label: "LinkedIn",
    color: "#0A66C2",
    connect: "oauth",
    connectHint: "Your profile, and any company pages you admin.",
  },
  telegram: {
    label: "Telegram",
    color: "#229ED9",
    connect: "form",
    connectHint: "Add your bot as an admin of the channel or group, then paste its token.",
  },
  bluesky: {
    label: "Bluesky",
    color: "#0085FF",
    connect: "form",
    connectHint: "Use an app password from Settings → Privacy and security → App passwords.",
  },
  mastodon: {
    label: "Mastodon",
    color: "#6364FF",
    connect: "oauth",
    connectHint: "Enter your server (for example mastodon.social) and log in there.",
  },
  youtube: {
    label: "YouTube",
    color: "#FF0000",
    connect: "oauth",
    connectHint: "Log in with Google and pick your channel. Uploads videos and Shorts.",
  },
};

export function isPlatform(value: string): value is Platform {
  return (PLATFORMS as readonly string[]).includes(value);
}
