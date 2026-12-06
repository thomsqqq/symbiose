import { useMemo, useRef, useState } from "react";
import { clsx } from "clsx";
import { Popover } from "@base-ui/react/popover";
import { Virtuoso } from "react-virtuoso";
import { ArrowDownToLine, Check, ChevronDown, Copy, ListFilter, Search, SquareTerminal, Trash2 } from "lucide-react";
import { copy } from "../lib/actions";
import type { Level, LogLine } from "../lib/data";
import { useStore } from "../lib/store";
import { IconButton, MENU, MENU_ITEM, useSnap } from "./ui";

type LevelFilter = "all" | Level;

const LEVELS: { value: LevelFilter; label: string }[] = [
  { value: "all", label: "All levels" },
  { value: "info", label: "Info" },
  { value: "print", label: "Output" },
  { value: "warn", label: "Warnings" },
  { value: "error", label: "Errors" },
];

const HEIGHT_KEY = "symbiose.consoleHeight";
const DEFAULT_HEIGHT = 184;
const MIN_HEIGHT = 96;
// Space kept for the tab row, the gaps and a usable slice of editor.
const RESERVED = 208;

function storedHeight() {
  try {
    const n = Number(localStorage.getItem(HEIGHT_KEY));
    if (Number.isFinite(n) && n >= MIN_HEIGHT) return Math.round(n);
  } catch {}
  return DEFAULT_HEIGHT;
}

const TONE: Record<Level, string> = {
  info: "text-info",
  print: "text-fg-2",
  warn: "text-warn",
  error: "text-err",
};

function Line({ line, who }: { line: LogLine; who?: string }) {
  const jumpTo = useStore((s) => s.jumpTo);
  // "fly:11: message" links its "fly:11" part to that line in the editor.
  const prefix = line.source ? `${line.source.file}:${line.source.line}` : "";
  return (
    <div className="flex min-h-6 items-baseline gap-4 px-3 py-0.5 hover:bg-tint/[0.025]">
      <span className="shrink-0 font-mono text-[12px] text-fg-3 tabular-nums">{line.time}</span>
      <span className={clsx("min-w-0 flex-1 text-[13px] break-words", TONE[line.level])}>
        {line.source ? (
          <>
            <button
              type="button"
              title="Go to this line"
              onClick={() => jumpTo(line.source!.file, line.source!.line)}
              className="underline decoration-current/40 underline-offset-2 hover:decoration-current"
            >
              {prefix}
            </button>
            {line.text.slice(prefix.length)}
          </>
        ) : (
          line.text
        )}
      </span>
      {who && <span className="shrink-0 text-[12px] text-fg-3">@{who}</span>}
    </div>
  );
}

export function Console() {
  const logs = useStore((s) => s.logs);
  const clients = useStore((s) => s.clients);
  const clearLogs = useStore((s) => s.clearLogs);
  const [level, setLevel] = useState<LevelFilter>("all");
  const [client, setClient] = useState<number | null>(null);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [follow, setFollow] = useState(true);
  const open = useStore((s) => s.layout.consoleOpen);
  const setLayout = useStore((s) => s.setLayout);
  const [height, setHeight] = useState(storedHeight);
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ y: 0, height: 0, max: 0 });

  const names = useMemo(() => new Map(clients.map((c) => [c.pid, c.username])), [clients]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter(
      (l) =>
        (level === "all" || l.level === level) &&
        (client === null || l.pid === client) &&
        (!q || l.text.toLowerCase().includes(q)),
    );
  }, [logs, level, client, query]);

  const errors = logs.filter((l) => l.level === "error").length;
  const warnings = logs.filter((l) => l.level === "warn").length;
  const filtered = level !== "all" || client !== null;
  const filterLabel = filtered
    ? [level !== "all" && LEVELS.find((l) => l.value === level)!.label, client !== null && `@${names.get(client) ?? client}`]
        .filter(Boolean)
        .join(", ")
    : "Filter";
  const filterRef = useSnap<HTMLButtonElement>(filterLabel);

  function resizeTo(next: number) {
    setHeight(next);
    try {
      localStorage.setItem(HEIGHT_KEY, String(next));
    } catch {}
  }

  return (
    <>
      {/* The handle fills the 8px gap between editor and console. */}
      {open && (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize console"
          title="Drag to resize, double-click to reset"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {}
            const column = e.currentTarget.parentElement!.clientHeight;
            drag.current = { y: e.clientY, height, max: Math.max(MIN_HEIGHT, column - RESERVED) };
            setDragging(true);
          }}
          onPointerMove={(e) => {
            if (!dragging) return;
            const { y, height: from, max } = drag.current;
            resizeTo(Math.round(Math.min(max, Math.max(MIN_HEIGHT, from - (e.clientY - y)))));
          }}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          onDoubleClick={() => resizeTo(DEFAULT_HEIGHT)}
          className="group relative z-10 -my-2 flex h-2 shrink-0 cursor-row-resize touch-none items-center justify-center"
        >
          <span
            className={clsx(
              "h-0.5 w-10 rounded-full transition-colors duration-100",
              dragging ? "bg-fg-3" : "bg-transparent group-hover:bg-line-strong",
            )}
          />
        </div>
      )}
      <section
        style={open ? { height, maxHeight: `calc(100% - ${RESERVED}px)`, minHeight: MIN_HEIGHT } : undefined}
        className="flex shrink-0 flex-col overflow-hidden rounded-xl border border-line bg-panel"
      >
        <div className="flex h-10 shrink-0 items-center gap-2 pr-1 pl-3">
          <SquareTerminal size={14} strokeWidth={1.75} className="shrink-0 text-fg-3" />
          <span className="text-[13px] font-semibold">Console</span>
          <span className="truncate text-[12px] text-fg-3 tabular-nums">
            {shown.length === logs.length ? logs.length : `${shown.length} of ${logs.length}`}{" "}
            {logs.length === 1 ? "line" : "lines"}
          </span>

          <div className="ml-auto flex shrink-0 items-center gap-1">
            {searching ? (
              <label className="flex h-7 w-44 items-center gap-2 rounded-md bg-raised px-2 text-fg-3 focus-within:shadow-[inset_0_0_0_1px_var(--color-line-strong)]">
                <Search size={14} strokeWidth={1.75} className="shrink-0" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setQuery("");
                      setSearching(false);
                    }
                  }}
                  placeholder="Search output"
                  spellCheck={false}
                  className="min-w-0 flex-1 bg-transparent text-[13px] text-fg placeholder:text-fg-3"
                />
              </label>
            ) : (
              <>
                {errors > 0 && (
                  <span className="flex items-center gap-1.5 px-1 text-[12px] text-err tabular-nums">
                    <span className="size-1.5 rounded-full bg-err" />
                    <span className="w-4">{errors}</span>
                  </span>
                )}
                {warnings > 0 && (
                  <span className="mr-1 flex items-center gap-1.5 px-1 text-[12px] text-warn tabular-nums">
                    <span className="size-1.5 rounded-full bg-warn" />
                    <span className="w-4">{warnings}</span>
                  </span>
                )}
              </>
            )}

            <Popover.Root>
              <Popover.Trigger
                ref={filterRef}
                className={clsx(
                  "flex h-7 max-w-52 items-center justify-between gap-1.5 rounded-md bg-raised px-2 text-[13px] font-medium transition-colors duration-100 hover:text-fg data-[popup-open]:text-fg",
                  filtered ? "text-fg" : "text-fg-2",
                )}
              >
                <ListFilter size={14} strokeWidth={1.75} className="shrink-0" />
                <span className="truncate">{filterLabel}</span>
                <ChevronDown size={12} strokeWidth={2} className="shrink-0 text-fg-3" />
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner side="top" align="end" sideOffset={6} className="z-40">
                  <Popover.Popup className={clsx(MENU, "w-52")}>
                    <p className="px-2 pt-1 pb-0.5 text-[12px] text-fg-3">Level</p>
                    {LEVELS.map((l) => (
                      <button key={l.value} type="button" onClick={() => setLevel(l.value)} className={clsx(MENU_ITEM, "w-full hover:bg-raised hover:text-fg")}>
                        {l.label}
                        {level === l.value && <Check size={12} strokeWidth={2.25} />}
                      </button>
                    ))}
                    <div className="mx-1 my-1 h-px bg-line" />
                    <p className="px-2 pt-1 pb-0.5 text-[12px] text-fg-3">Client</p>
                    <button type="button" onClick={() => setClient(null)} className={clsx(MENU_ITEM, "w-full hover:bg-raised hover:text-fg")}>
                      All clients
                      {client === null && <Check size={12} strokeWidth={2.25} />}
                    </button>
                    {clients.map((c) => (
                      <button key={c.pid} type="button" onClick={() => setClient(c.pid)} className={clsx(MENU_ITEM, "w-full hover:bg-raised hover:text-fg")}>
                        <span className="truncate">@{c.username}</span>
                        {client === c.pid && <Check size={12} strokeWidth={2.25} />}
                      </button>
                    ))}
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>

            <IconButton
              label={searching ? "Close search" : "Search output"}
              onClick={() => {
                setQuery("");
                setSearching(!searching);
              }}
              className={clsx(searching && "bg-raised text-fg")}
            >
              <Search size={14} strokeWidth={1.75} />
            </IconButton>
            <IconButton
              label={follow ? "Stop following new output" : "Follow new output"}
              onClick={() => setFollow(!follow)}
              className={clsx(follow && "text-fg")}
            >
              <ArrowDownToLine size={14} strokeWidth={1.75} />
            </IconButton>
            <IconButton
              label="Copy output"
              disabled={shown.length === 0}
              onClick={() => copy(shown.map((l) => `${l.time}  ${l.text}`).join("\n"), "Output copied")}
            >
              <Copy size={14} strokeWidth={1.75} />
            </IconButton>
            <IconButton label="Clear console" onClick={clearLogs}>
              <Trash2 size={14} strokeWidth={1.75} />
            </IconButton>
            <IconButton label={open ? "Collapse console" : "Expand console"} onClick={() => setLayout({ consoleOpen: !open })}>
              <ChevronDown
                size={14}
                strokeWidth={1.75}
                className={clsx("transition-transform duration-150 ease-out", !open && "rotate-180")}
              />
            </IconButton>
          </div>
        </div>

        {open && (
          <div className="selectable min-h-0 flex-1">
            {shown.length === 0 ? (
              <p className="px-3 py-0.5 text-[13px] text-fg-3">
                {logs.length === 0 ? "Output from your scripts appears here" : "Nothing matches"}
              </p>
            ) : (
              // Only the visible lines are in the DOM, however long the history.
              <Virtuoso
                style={{ height: "100%" }}
                data={shown}
                computeItemKey={(_, l) => l.id}
                initialTopMostItemIndex={shown.length - 1}
                followOutput={follow ? "auto" : false}
                itemContent={(_, l) => (
                  <Line line={l} who={client === null && l.pid ? names.get(l.pid) : undefined} />
                )}
                components={{ Footer: () => <div className="h-2" /> }}
              />
            )}
          </div>
        )}
      </section>
    </>
  );
}
