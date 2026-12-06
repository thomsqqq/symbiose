import { useEffect, useState } from "react";

// Roblox avatar headshots. thumbnails.roblox.com sends no CORS headers, so the
// request goes through Tauri's HTTP plugin (scoped to that host in capabilities).
// In a plain browser the lookup is skipped and the placeholder stays.

const cache = new Map<number, string>();
const pending = new Map<number, Promise<void>>();

async function resolve(ids: number[]) {
  if (!("__TAURI_INTERNALS__" in window)) return;
  const { fetch } = await import("@tauri-apps/plugin-http");
  const url = `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${ids.join(",")}&size=150x150&format=Png&isCircular=false`;
  const res = await fetch(url);
  if (!res.ok) return;
  const body = (await res.json()) as { data?: { targetId: number; state: string; imageUrl: string }[] };
  for (const item of body.data ?? []) {
    if (item.state === "Completed" && item.imageUrl) cache.set(item.targetId, item.imageUrl);
  }
}

/** Maps Roblox user ids to headshot URLs, filling in as they resolve. */
export function useHeadshots(ids: number[]): Map<number, string> {
  const [, bump] = useState(0);
  const key = ids.join(",");

  useEffect(() => {
    const missing = ids.filter((id) => !cache.has(id) && !pending.has(id));
    if (missing.length === 0) return;
    let alive = true;
    const job = resolve(missing)
      .catch(() => {})
      .finally(() => {
        missing.forEach((id) => pending.delete(id));
        if (alive) bump((n) => n + 1);
      });
    missing.forEach((id) => pending.set(id, job));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return cache;
}
