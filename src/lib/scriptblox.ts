// ScriptBlox public catalogue (https://docs.scriptblox.com).
// The API sends `Access-Control-Allow-Origin: *`, so plain fetch works in the webview.

import { create } from "zustand";

const BASE = "https://scriptblox.com";

export interface HubScript {
  _id: string;
  title: string;
  game?: { name?: string; imageUrl?: string; gameId?: number };
  slug: string;
  verified?: boolean;
  key?: boolean;
  views?: number;
  scriptType?: string;
  isUniversal?: boolean;
  isPatched?: boolean;
  image?: string;
  script?: string;
}

export interface HubDetails extends HubScript {
  features?: string;
  tags?: (string | { name?: string })[];
  owner?: { username?: string; verified?: boolean; profilePicture?: string };
  keyLink?: string;
  likeCount?: number;
  dislikeCount?: number;
  createdAt?: string;
}

export interface HubPage {
  scripts: HubScript[];
  totalPages: number;
}

export interface HubFilters {
  free: boolean;
  verified: boolean;
  noKey: boolean;
  universal: boolean;
}

export type HubSort = "updatedAt" | "views" | "likeCount" | "createdAt";

export interface HubQuery {
  filters: HubFilters;
  sort: HubSort;
  placeId?: number;
}

// Answers are kept for a few minutes so that paging back, switching feeds or
// returning to the tab does not hit the network again.
const TTL = 5 * 60 * 1000;
const cache = new Map<string, { at: number; data: unknown }>();

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < TTL) return hit.data as T;
  const res = await fetch(BASE + path, { signal });
  if (!res.ok) throw new Error(`ScriptBlox answered ${res.status}`);
  const data = await res.json();
  if (data && typeof data.message === "string" && !data.result && !data.script) throw new Error(data.message);
  cache.set(path, { at: Date.now(), data });
  return data as T;
}

function params(query: HubQuery, page: number) {
  const p = new URLSearchParams({ page: String(page), max: "20" });
  if (query.filters.free) p.set("mode", "free");
  if (query.filters.verified) p.set("verified", "1");
  if (query.filters.noKey) p.set("key", "0");
  if (query.filters.universal) p.set("universal", "1");
  if (query.placeId) p.set("placeId", String(query.placeId));
  if (query.sort !== "updatedAt") {
    p.set("sortBy", query.sort);
    p.set("order", "desc");
  }
  return p;
}

type Listing = { result?: { scripts?: HubScript[]; totalPages?: number } };

function page(data: Listing): HubPage {
  return { scripts: data.result?.scripts ?? [], totalPages: data.result?.totalPages ?? 1 };
}

export async function latest(query: HubQuery, pageNo: number, signal?: AbortSignal) {
  return page(await request<Listing>(`/api/script/fetch?${params(query, pageNo)}`, signal));
}

export async function search(q: string, query: HubQuery, pageNo: number, signal?: AbortSignal) {
  const p = params(query, pageNo);
  p.set("q", q);
  return page(await request<Listing>(`/api/script/search?${p}`, signal));
}

export async function trending(signal?: AbortSignal) {
  return page(await request<Listing>("/api/script/trending", signal));
}

export async function details(id: string, signal?: AbortSignal) {
  const data = await request<{ script?: HubDetails }>(`/api/script/${id}`, signal);
  if (!data.script) throw new Error("Script not found");
  return data.script;
}

/** Source of one script. Listings usually carry it; trending and saved entries do not. */
export async function source(script: HubScript): Promise<string> {
  if (script.script) return script.script;
  const res = await fetch(`${BASE}/api/script/raw/${script._id}`);
  if (!res.ok) throw new Error(`ScriptBlox answered ${res.status}`);
  const text = await res.text();
  try {
    const json = JSON.parse(text);
    if (typeof json?.script === "string") return json.script;
    if (typeof json?.message === "string") throw new Error(json.message);
  } catch (e) {
    if (!(e instanceof SyntaxError)) throw e;
  }
  return text;
}

export function absolute(path?: string): string | null {
  if (!path) return null;
  return path.startsWith("http") ? path : BASE + path;
}

export const imageUrl = (script: HubScript) => absolute(script.game?.imageUrl || script.image);

// ------------------------------------------------- favourites and history

const KEY = "symbiose.hub";
const HISTORY_MAX = 50;

/** Saved entries keep the listing fields only; the source is fetched again when needed. */
function slim(s: HubScript): HubScript {
  const { script: _script, ...rest } = s;
  return rest;
}

function load(): { favorites: HubScript[]; history: HubScript[] } {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return { favorites: saved.favorites ?? [], history: saved.history ?? [] };
  } catch {
    return { favorites: [], history: [] };
  }
}

interface Shelf {
  favorites: HubScript[];
  history: HubScript[];
  toggleFavorite(script: HubScript): void;
  remember(script: HubScript): void;
}

export const useShelf = create<Shelf>((set, get) => {
  const persist = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ favorites: get().favorites, history: get().history }));
    } catch {}
  };
  return {
    ...load(),
    toggleFavorite: (script) => {
      set((s) => ({
        favorites: s.favorites.some((x) => x._id === script._id)
          ? s.favorites.filter((x) => x._id !== script._id)
          : [slim(script), ...s.favorites],
      }));
      persist();
    },
    remember: (script) => {
      set((s) => ({
        history: [slim(script), ...s.history.filter((x) => x._id !== script._id)].slice(0, HISTORY_MAX),
      }));
      persist();
    },
  };
});
