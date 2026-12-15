"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const FAST_MS = 4_000;
const SLOW_MS = 30_000;
/** Most posts go out within a minute. After this, the post is being retried, so check less often. */
const FAST_FOR_MS = 2 * 60_000;
/** setTimeout overflows past about 24 days; nobody keeps the page open that long. */
const MAX_WAIT_MS = 24 * 60 * 60_000;

/**
 * Reloads the post's data while it is being published, so the status changes without a manual
 * refresh. Render it only while something is still to be sent. `dueAt` is when sending starts.
 */
export function AutoRefresh({ dueAt }: { dueAt: string }) {
  const router = useRouter();
  useEffect(() => {
    const wait = new Date(dueAt).getTime() - Date.now();
    if (wait > MAX_WAIT_MS) return;
    let timer: ReturnType<typeof setTimeout>;
    let startedAt = 0;
    const tick = () => {
      if (!startedAt) startedAt = Date.now();
      // A background tab skips the request but keeps checking, so it is fresh soon after you return.
      if (document.visibilityState === "visible") router.refresh();
      timer = setTimeout(tick, Date.now() - startedAt < FAST_FOR_MS ? FAST_MS : SLOW_MS);
    };
    timer = setTimeout(tick, Math.max(wait, 0) + FAST_MS);
    return () => clearTimeout(timer);
  }, [dueAt, router]);
  return null;
}
