import { useRef, useState } from "react";
import { clsx } from "clsx";
import { Popover } from "@base-ui/react/popover";
import { ChevronDown, Play, Power, Unplug, UserRound } from "lucide-react";
import { attach, execute } from "../lib/actions";
import { useHeadshots } from "../lib/avatars";
import { useStore } from "../lib/store";
import { Checkbox, IconButton, SnapButton, segment, useSnap } from "./ui";

type Tab = "attach" | "execute";

function Avatar({ src }: { src?: string }) {
  return (
    <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-md bg-raised-2 text-fg-3">
      {src ? (
        <img src={src} alt="" draggable={false} className="size-full object-cover" />
      ) : (
        <UserRound size={16} strokeWidth={1.75} />
      )}
    </span>
  );
}

const Bar = () => <span className="mx-1.5 text-fg-3/50">|</span>;

export function Clients() {
  const clients = useStore((s) => s.clients);
  const toggle = useStore((s) => s.toggleClient);
  const selectAll = useStore((s) => s.selectAllClients);
  const detach = useStore((s) => s.detachClient);
  const killAll = useStore((s) => s.killAllClients);
  const confirmKill = useStore((s) => s.settings.confirmKill);
  const hasScript = useStore((s) => s.activeId !== null);
  const [tab, setTab] = useState<Tab>("execute");
  const [armed, setArmed] = useState(false);
  const popup = useRef<HTMLDivElement>(null);

  const attached = clients.filter((c) => c.attached);
  const waiting = clients.filter((c) => !c.attached);
  const targets = attached.filter((c) => c.selected);
  const list = tab === "execute" ? attached : waiting;
  const heads = useHeadshots(clients.map((c) => c.userId));
  const trigger = useSnap<HTMLButtonElement>(attached.length);

  return (
    <Popover.Root onOpenChange={() => setArmed(false)}>
      <Popover.Trigger
        ref={trigger}
        className="press flex h-8 shrink-0 items-center justify-between gap-2 rounded-lg border border-line bg-panel pr-2 pl-2.5 text-[13px] font-medium text-fg hover:bg-raised data-[popup-open]:bg-raised"
      >
        <span className={clsx("size-1.5 rounded-full", attached.length ? "bg-ok" : "bg-fg-3")} />
        <span className="tabular-nums">{attached.length} attached</span>
        <ChevronDown size={12} strokeWidth={2} className="text-fg-3" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-40">
          <Popover.Popup
            ref={popup}
            initialFocus={popup}
            className="pop w-[420px] rounded-xl border border-line-strong bg-pop p-2 shadow-pop outline-none"
          >
            <div className="flex h-9 items-center justify-between pr-1 pl-2">
              <div className="flex items-baseline gap-2">
                <Popover.Title className="text-[13px] font-semibold">Clients</Popover.Title>
                <span className="text-[12px] text-fg-3 tabular-nums">{clients.length} running</span>
              </div>
              <SnapButton
                snap={armed}
                disabled={clients.length === 0}
                onClick={() => {
                  if (confirmKill && !armed) return setArmed(true);
                  setArmed(false);
                  killAll();
                }}
                className={clsx(
                  "press flex h-7 items-center justify-center gap-1.5 rounded-md px-2 text-[13px] font-medium disabled:pointer-events-none disabled:opacity-40",
                  armed ? "bg-err/15 text-err" : "text-fg-2 hover:bg-raised hover:text-fg",
                )}
              >
                <Power size={14} strokeWidth={1.75} />
                {armed ? "Confirm kill" : "Kill all"}
              </SnapButton>
            </div>

            <div className="mt-1 rounded-lg bg-raised p-2">
              <p className="text-[13px] font-semibold">
                Scripts run on {targets.length} {targets.length === 1 ? "client" : "clients"}
              </p>
              <p className="text-[12px] text-fg-3 tabular-nums">
                {attached.length} attached, {clients.length} running
              </p>
              <div className="mt-2 grid grid-cols-2 gap-0.5 rounded-lg bg-panel p-0.5">
                {(
                  [
                    ["attach", "Attach", waiting.length],
                    ["execute", "Execute on", attached.length],
                  ] as const
                ).map(([id, label, count]) => (
                  <button key={id} type="button" onClick={() => setTab(id)} className={segment(tab === id)}>
                    {label}
                    <span className="ml-1.5 text-fg-3 tabular-nums">{count}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-2 flex flex-col gap-1">
              {list.map((c) => (
                <div
                  key={c.pid}
                  className={clsx(
                    "flex h-14 items-center gap-3 rounded-lg pr-3 pl-2",
                    c.selected ? "bg-accent/10" : "bg-raised/50",
                  )}
                >
                  <Avatar src={heads.get(c.userId)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{c.displayName}</p>
                    <p className="truncate text-[12px] text-fg-3">
                      @{c.username}
                      <Bar />
                      <span className="tabular-nums">PID {c.pid}</span>
                      <Bar />
                      {c.game}
                    </p>
                  </div>
                  {c.attached ? (
                    <div className="flex shrink-0 items-center gap-0.5">
                      <IconButton
                        label={`Execute on ${c.displayName} only`}
                        disabled={!hasScript}
                        onClick={() => execute([c.pid])}
                        className="hover:bg-tint/5"
                      >
                        <Play size={14} strokeWidth={1.75} />
                      </IconButton>
                      <IconButton label="Detach" onClick={() => detach(c.pid)} className="mr-2 hover:bg-tint/5">
                        <Unplug size={14} strokeWidth={1.75} />
                      </IconButton>
                      <Checkbox
                        checked={c.selected}
                        onChange={() => toggle(c.pid)}
                        label={`Run scripts on ${c.displayName}`}
                      />
                    </div>
                  ) : (
                    <SnapButton
                      onClick={() => attach(c.pid)}
                      className="press h-7 shrink-0 rounded-md bg-fg px-2.5 text-[13px] font-medium text-ground hover:opacity-90"
                    >
                      Attach
                    </SnapButton>
                  )}
                </div>
              ))}
              {list.length === 0 && (
                <p className="px-2 py-4 text-center text-[13px] text-fg-3">
                  {clients.length === 0
                    ? "No Sober instance is running"
                    : tab === "execute"
                      ? "No client attached yet"
                      : "Every running client is attached"}
                </p>
              )}
            </div>

            <div className="mt-1 flex h-9 items-center justify-between pr-1 pl-2">
              <span className="text-[12px] text-fg-3">Scripts run on the checked clients</span>
              <SnapButton
                snap={attached.length > 0 && attached.every((c) => c.selected)}
                disabled={attached.length === 0}
                onClick={selectAll}
                className="h-7 rounded-md px-2 text-[13px] font-medium text-fg transition-colors duration-100 hover:bg-raised disabled:pointer-events-none disabled:opacity-40"
              >
                {attached.length > 0 && attached.every((c) => c.selected) ? "Select none" : "Select all"}
              </SnapButton>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
