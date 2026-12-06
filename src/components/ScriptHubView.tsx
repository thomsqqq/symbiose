import { useEffect, useRef, useState } from "react";
import { clsx } from "clsx";
import { Select } from "@base-ui/react/select";
import { ArrowDownWideNarrow, Check, ChevronDown, Copy, Play, Search, Star, X } from "lucide-react";
import { toast } from "sonner";
import { copy, runSource } from "../lib/actions";
import * as api from "../lib/scriptblox";
import type { HubDetails, HubFilters, HubScript, HubSort } from "../lib/scriptblox";
import { useStore } from "../lib/store";
import { IconButton, MENU, MENU_ITEM, SnapButton, segment, useSnap } from "./ui";

type Feed = "latest" | "trending" | "favorites" | "history";

const FEEDS: { id: Feed; label: string }[] = [
  { id: "latest", label: "Latest" },
  { id: "trending", label: "Trending" },
  { id: "favorites", label: "Favorites" },
  { id: "history", label: "History" },
];

const FILTERS: { id: keyof HubFilters; label: string }[] = [
  { id: "free", label: "Free" },
  { id: "verified", label: "Verified" },
  { id: "noKey", label: "No key" },
  { id: "universal", label: "Universal" },
];

const SORTS: { value: HubSort; label: string }[] = [
  { value: "updatedAt", label: "Recently updated" },
  { value: "views", label: "Most viewed" },
  { value: "likeCount", label: "Most liked" },
  { value: "createdAt", label: "Newest" },
];

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const CHIP =
  "h-7 rounded-md px-2 text-[13px] font-medium transition-colors duration-100 disabled:pointer-events-none disabled:opacity-40";

function fileName(title: string) {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28)
    .replace(/-+$/, "");
  return `${base || "script"}.luau`;
}

function Thumb({ src, className }: { src: string | null; className: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={clsx("block shrink-0 overflow-hidden rounded-md bg-raised", className)}>
      {src && !failed && (
        <img src={src} alt="" loading="lazy" draggable={false} onError={() => setFailed(true)} className="size-full object-cover" />
      )}
    </span>
  );
}

/** Opening and running a hub script; both record it in the history. */
function useHubActions() {
  const [busy, setBusy] = useState<string | null>(null);

  async function withSource(script: HubScript, then: (source: string) => void) {
    if (busy) return;
    setBusy(script._id);
    try {
      then(await api.source(script));
      api.useShelf.getState().remember(script);
    } catch {
      toast("Could not load this script");
    } finally {
      setBusy(null);
    }
  }

  return {
    busy,
    // Loaded into a tab for review; nothing from the hub runs on its own.
    open: (script: HubScript) => withSource(script, (src) => useStore.getState().importFile(fileName(script.title), src)),
    run: (script: HubScript) => {
      const targets = useStore.getState().clients.filter((c) => c.attached && c.selected).length;
      useStore.getState().setAsk({
        title: "Run this script?",
        body: `"${script.title}" comes from ScriptBlox and has not been reviewed. It will run on ${targets} ${targets === 1 ? "client" : "clients"}.`,
        actions: [
          { label: "Cancel" },
          {
            label: "Execute",
            tone: "primary",
            run: () =>
              withSource(script, (src) => {
                if (runSource(fileName(script.title), src) > 0) toast(`Executed on ${targets} ${targets === 1 ? "client" : "clients"}`);
                else toast("No client selected");
              }),
          },
        ],
      });
    },
  };
}

function Details({ script, actions, onClose }: { script: HubScript; actions: ReturnType<typeof useHubActions>; onClose(): void }) {
  const [info, setInfo] = useState<HubDetails | null>(null);
  const [failed, setFailed] = useState(false);
  const favorite = api.useShelf((s) => s.favorites.some((x) => x._id === script._id));

  useEffect(() => {
    const ctl = new AbortController();
    setInfo(null);
    setFailed(false);
    api
      .details(script._id, ctl.signal)
      .then(setInfo)
      .catch(() => !ctl.signal.aborted && setFailed(true));
    return () => ctl.abort();
  }, [script._id]);

  const tags = (info?.tags ?? []).map((t) => (typeof t === "string" ? t : (t.name ?? ""))).filter(Boolean);
  const stats = [
    typeof script.views === "number" && `${compact.format(script.views)} views`,
    typeof info?.likeCount === "number" && `${compact.format(info.likeCount)} likes`,
    typeof info?.dislikeCount === "number" && `${compact.format(info.dislikeCount)} dislikes`,
  ].filter(Boolean);
  const avatar = api.absolute(info?.owner?.profilePicture);

  return (
    <aside className="flex w-[340px] shrink-0 flex-col border-l border-line">
      <div className="flex h-12 shrink-0 items-center justify-between pr-2 pl-4">
        <span className="text-[13px] font-semibold">Details</span>
        <div className="flex">
          <IconButton label={favorite ? "Remove from favorites" : "Add to favorites"} onClick={() => api.useShelf.getState().toggleFavorite(script)} className={clsx(favorite && "text-warn")}>
            <Star size={14} strokeWidth={1.75} fill={favorite ? "currentColor" : "none"} />
          </IconButton>
          <IconButton label="Close details" onClick={onClose}>
            <X size={14} strokeWidth={1.75} />
          </IconButton>
        </div>
      </div>

      <div className="selectable min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <Thumb src={api.imageUrl(script)} className="aspect-video w-full rounded-lg" />
        <h2 className="mt-3 text-[13px] font-semibold break-words">{script.title}</h2>
        <p className="text-[12px] text-fg-3">{script.isUniversal ? "Universal" : script.game?.name || "Unknown game"}</p>

        {info?.owner?.username && (
          <div className="mt-3 flex items-center gap-2">
            <Thumb src={avatar} className="size-6 rounded-full" />
            <span className="text-[13px] text-fg-2">{info.owner.username}</span>
            {info.owner.verified && <span className="text-[12px] text-fg-3">Verified author</span>}
          </div>
        )}

        {stats.length > 0 && <p className="mt-3 text-[12px] text-fg-2 tabular-nums">{stats.join("  ·  ")}</p>}

        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px]">
          {script.isPatched && <span className="text-err">Patched</span>}
          {script.key && <span className="text-warn">Needs a key</span>}
          {script.scriptType === "paid" && <span className="text-fg-2">Paid</span>}
          {script.verified && <span className="text-fg-2">Verified</span>}
        </div>

        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">
            {tags.slice(0, 12).map((t) => (
              <span key={t} className="rounded-sm bg-raised px-1.5 text-[12px] leading-5 text-fg-2">
                {t}
              </span>
            ))}
          </div>
        )}

        {info?.keyLink && (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-raised py-1 pr-1 pl-2">
            <span className="min-w-0 flex-1 truncate text-[12px] text-fg-2">{info.keyLink}</span>
            <IconButton label="Copy key link" onClick={() => copy(info.keyLink!, "Key link copied")}>
              <Copy size={14} strokeWidth={1.75} />
            </IconButton>
          </div>
        )}

        {info?.features && <p className="mt-3 text-[13px] break-words whitespace-pre-wrap text-fg-2">{info.features.trim()}</p>}
        {!info && !failed && <p className="mt-3 text-[12px] text-fg-3">Loading details</p>}
        {failed && <p className="mt-3 text-[12px] text-fg-3">Details are not available</p>}
      </div>

      <div className="flex shrink-0 gap-2 border-t border-line p-2">
        <button
          type="button"
          disabled={actions.busy !== null}
          onClick={() => actions.open(script)}
          className="press h-8 flex-1 rounded-lg bg-fg text-[13px] font-medium text-ground hover:opacity-90 disabled:opacity-50"
        >
          Open in editor
        </button>
        <button
          type="button"
          disabled={actions.busy !== null}
          onClick={() => actions.run(script)}
          className="press h-8 flex-1 rounded-lg bg-raised text-[13px] font-medium text-fg hover:bg-raised-2 disabled:opacity-50"
        >
          Execute
        </button>
      </div>
    </aside>
  );
}

export default function ScriptHubView() {
  const [feed, setFeed] = useState<Feed>("latest");
  const [query, setQuery] = useState("");
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<HubFilters>({ free: false, verified: false, noKey: false, universal: false });
  const [sort, setSort] = useState<HubSort>("updatedAt");
  const [scripts, setScripts] = useState<HubScript[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState<"loading" | "ready" | "more" | "error">("loading");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<HubScript | null>(null);
  const abort = useRef<AbortController | null>(null);
  const actions = useHubActions();
  const sortRef = useSnap<HTMLButtonElement>(sort);

  const favorites = api.useShelf((s) => s.favorites);
  const history = api.useShelf((s) => s.history);

  const local = !q && (feed === "favorites" || feed === "history");
  // Trending takes no parameters, so filters and sorting only apply to Latest and to search.
  const filterable = q !== "" || feed === "latest";

  useEffect(() => {
    const id = setTimeout(() => setQ(query.trim()), 350);
    return () => clearTimeout(id);
  }, [query]);

  async function load(pageNo: number) {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setStatus(pageNo === 1 ? "loading" : "more");
    try {
      const request = { filters, sort };
      const res = q
        ? await api.search(q, request, pageNo, ctl.signal)
        : feed === "trending"
          ? await api.trending(ctl.signal)
          : await api.latest(request, pageNo, ctl.signal);
      if (ctl.signal.aborted) return;
      setScripts((prev) => (pageNo === 1 ? res.scripts : [...prev, ...res.scripts]));
      setTotalPages(q || feed === "latest" ? res.totalPages : 1);
      setPage(pageNo);
      setStatus("ready");
    } catch (e) {
      if (ctl.signal.aborted) return;
      setError(e instanceof TypeError ? "Could not reach ScriptBlox" : (e as Error).message);
      setStatus("error");
    }
  }

  useEffect(() => {
    if (local) {
      abort.current?.abort();
      setStatus("ready");
      setTotalPages(1);
      return;
    }
    setScripts([]);
    load(1);
    return () => abort.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feed, q, filters, sort, attempt, local]);

  const shown = local ? (feed === "favorites" ? favorites : history) : scripts;
  const favoriteIds = new Set(favorites.map((x) => x._id));

  return (
    <section className="flex min-w-0 flex-1 overflow-hidden rounded-xl border border-line bg-panel">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 shrink-0 items-center gap-3 pr-2 pl-4">
          <h1 className="text-[13px] font-semibold whitespace-nowrap">Script Hub</h1>
          <span className="text-[12px] text-fg-3">ScriptBlox</span>

          <div className="ml-auto flex min-w-0 items-center gap-2">
            <div className="flex shrink-0 gap-0.5 rounded-lg bg-raised p-0.5">
              {FEEDS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={!q && feed === f.id}
                  onClick={() => {
                    setQuery("");
                    setQ("");
                    setFeed(f.id);
                  }}
                  className={clsx(segment(!q && feed === f.id), "w-[76px]")}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <label className="flex h-8 w-52 min-w-24 shrink items-center gap-2 rounded-lg bg-raised px-2.5 text-fg-3 focus-within:shadow-[inset_0_0_0_1px_var(--color-line-strong)]">
              <Search size={14} strokeWidth={1.75} className="shrink-0" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search ScriptBlox"
                spellCheck={false}
                className="min-w-0 flex-1 bg-transparent text-[13px] text-fg placeholder:text-fg-3"
              />
            </label>
          </div>
        </div>

        <div className="flex h-[41px] shrink-0 items-center gap-1 border-b border-line px-2">
          {FILTERS.map((f) => (
            <SnapButton
              key={f.id}
              disabled={!filterable}
              aria-pressed={filters[f.id]}
              onClick={() => setFilters((v) => ({ ...v, [f.id]: !v[f.id] }))}
              className={clsx(CHIP, filters[f.id] ? "bg-raised-2 text-fg" : "text-fg-3 hover:bg-raised hover:text-fg-2")}
            >
              {f.label}
            </SnapButton>
          ))}
          <Select.Root value={sort} onValueChange={(v) => setSort(v as HubSort)} items={SORTS} disabled={!filterable}>
            <Select.Trigger
              ref={sortRef}
              className="ml-auto flex h-7 shrink-0 items-center justify-between gap-1.5 rounded-md px-2 text-[13px] font-medium text-fg-2 transition-colors duration-100 hover:bg-raised hover:text-fg data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[popup-open]:bg-raised data-[popup-open]:text-fg"
            >
              <ArrowDownWideNarrow size={14} strokeWidth={1.75} />
              <Select.Value />
              <ChevronDown size={12} strokeWidth={2} className="text-fg-3" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner side="bottom" align="end" sideOffset={6} alignItemWithTrigger={false} className="z-40">
                <Select.Popup className={MENU}>
                  {SORTS.map((o) => (
                    <Select.Item key={o.value} value={o.value} className={MENU_ITEM}>
                      <Select.ItemText>{o.label}</Select.ItemText>
                      <Select.ItemIndicator>
                        <Check size={12} strokeWidth={2.25} />
                      </Select.ItemIndicator>
                    </Select.Item>
                  ))}
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {status === "loading" &&
            Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex h-14 items-center gap-3 px-2">
                <span className="h-10 w-[72px] rounded-md bg-raised" />
                <span className="flex flex-col gap-2">
                  <span className="h-2.5 w-56 rounded-sm bg-raised" />
                  <span className="h-2.5 w-32 rounded-sm bg-raised/60" />
                </span>
              </div>
            ))}

          {status === "error" && (
            <div className="flex h-full flex-col items-center justify-center gap-3">
              <p className="text-[13px] text-fg-3">{error}</p>
              <SnapButton
                onClick={() => setAttempt((n) => n + 1)}
                className="press h-8 rounded-lg bg-raised px-3 text-[13px] font-medium text-fg hover:bg-raised-2"
              >
                Try again
              </SnapButton>
            </div>
          )}

          {status !== "loading" && status !== "error" && shown.length === 0 && (
            <p className="px-2 py-2 text-[13px] text-fg-3">
              {feed === "favorites" && local
                ? "Star a script to keep it here"
                : feed === "history" && local
                  ? "Scripts you open or run appear here"
                  : "No scripts match"}
            </p>
          )}

          {status !== "loading" &&
            status !== "error" &&
            shown.map((s) => {
              const fav = favoriteIds.has(s._id);
              return (
                <div
                  key={s._id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelected(s)}
                  onKeyDown={(e) => e.key === "Enter" && setSelected(s)}
                  className={clsx(
                    "group flex h-14 w-full items-center gap-3 rounded-lg px-2 text-left transition-colors duration-100",
                    selected?._id === s._id ? "bg-raised" : "hover:bg-raised/60",
                    actions.busy === s._id && "opacity-60",
                  )}
                >
                  <Thumb src={api.imageUrl(s)} className="h-10 w-[72px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{s.title}</span>
                    <span className="block truncate text-[12px] text-fg-3">
                      {s.isUniversal ? "Universal" : s.game?.name || "Unknown game"}
                      {typeof s.views === "number" && <span className="ml-2 tabular-nums">{compact.format(s.views)} views</span>}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3 text-[12px] group-hover:hidden">
                    {s.isPatched && <span className="text-err">Patched</span>}
                    {s.key && <span className="text-warn">Key</span>}
                    {s.scriptType === "paid" && <span className="text-fg-2">Paid</span>}
                    {s.verified && <span className="text-fg-2">Verified</span>}
                    {fav && <Star size={12} strokeWidth={1.75} fill="currentColor" className="text-warn" />}
                  </span>
                  <span className="hidden shrink-0 items-center gap-0.5 group-hover:flex" onClick={(e) => e.stopPropagation()}>
                    <IconButton
                      label={fav ? "Remove from favorites" : "Add to favorites"}
                      onClick={() => api.useShelf.getState().toggleFavorite(s)}
                      className={clsx("hover:bg-tint/5", fav && "text-warn")}
                    >
                      <Star size={14} strokeWidth={1.75} fill={fav ? "currentColor" : "none"} />
                    </IconButton>
                    <IconButton label="Execute" onClick={() => actions.run(s)} className="hover:bg-tint/5">
                      <Play size={14} strokeWidth={1.75} />
                    </IconButton>
                  </span>
                </div>
              );
            })}

          {!local && (status === "ready" || status === "more") && page < totalPages && (
            <div className="flex justify-center py-2">
              <SnapButton
                snap={status}
                disabled={status === "more"}
                onClick={() => load(page + 1)}
                className="press h-8 rounded-lg bg-raised px-3 text-[13px] font-medium text-fg hover:bg-raised-2 disabled:opacity-50"
              >
                {status === "more" ? "Loading" : "Load more"}
              </SnapButton>
            </div>
          )}
        </div>
      </div>

      {selected && <Details script={selected} actions={actions} onClose={() => setSelected(null)} />}
    </section>
  );
}
