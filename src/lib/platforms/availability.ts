import { PLATFORMS, type Platform } from "./catalog";

/**
 * Platforms waiting on the platform's own app review. Facebook and Instagram open once Meta
 * approves Prasaar: set META_LIVE=true. Until then META_TESTERS (comma-separated emails) lets
 * you and Meta's reviewers connect them, which App Review needs.
 */
export const AWAITING_APPROVAL: readonly Platform[] = ["facebook", "instagram"];

export const COMING_SOON_MESSAGE = "Facebook and Instagram are coming soon. We're waiting for Meta to approve Prasaar.";

export function closedPlatforms(email?: string | null): Platform[] {
  if (process.env.META_LIVE === "true") return [];
  const testers = (process.env.META_TESTERS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (email && testers.includes(email.toLowerCase())) return [];
  return [...AWAITING_APPROVAL];
}

/** Platforms anyone can connect today. */
export function livePlatforms(email?: string | null): Platform[] {
  const closed = closedPlatforms(email);
  return PLATFORMS.filter((p) => !closed.includes(p));
}
