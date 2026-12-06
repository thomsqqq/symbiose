import { useEffect, useRef, useState } from "react";
import { clsx } from "clsx";
import { Dialog } from "@base-ui/react/dialog";
import { Popover } from "@base-ui/react/popover";
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { GripVertical, History, ListOrdered, X } from "lucide-react";
import { applyArgs, runQueue, runSource } from "../lib/actions";
import { currentId, useStore } from "../lib/store";
import { MENU } from "./ui";

const TRIGGER =
  "press grid size-7 shrink-0 place-items-center rounded-md text-fg-3 hover:bg-raised hover:text-fg data-[popup-open]:bg-raised data-[popup-open]:text-fg disabled:pointer-events-none disabled:opacity-40";

const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Earlier saves of the current script; picking one puts it back in the editor, unsaved. */
export function VersionHistory() {
  const file = useStore((s) => s.files.find((f) => f.id === currentId(s)));
  const setContent = useStore((s) => s.setContent);
  const versions = file?.versions ?? [];

  return (
    <Popover.Root>
      <Popover.Trigger className={TRIGGER} title="Version history" aria-label="Version history" disabled={!file}>
        <History size={14} strokeWidth={1.75} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} className="z-40">
          <Popover.Popup className={clsx(MENU, "w-64")}>
            <p className="px-2 pt-1 pb-0.5 text-[12px] text-fg-3">
              {versions.length ? `Earlier saves of ${file?.name}` : "Each save keeps the previous version here"}
            </p>
            <div className="max-h-64 overflow-y-auto">
              {versions.map((v) => (
                <Popover.Close
                  key={v.at}
                  onClick={() => file && setContent(file.id, v.content)}
                  className="flex h-8 w-full items-center justify-between gap-4 rounded-lg px-2 text-[13px] text-fg-2 transition-colors duration-100 hover:bg-raised hover:text-fg"
                >
                  <span className="tabular-nums">{when.format(v.at)}</span>
                  <span className="text-[12px] text-fg-3 tabular-nums">{v.content.split("\n").length} lines</span>
                </Popover.Close>
              ))}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function QueueRow({ id }: { id: string }) {
  const name = useStore((s) => s.files.find((f) => f.id === id)?.name ?? "Missing script");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: transform ? `translate3d(0, ${Math.round(transform.y)}px, 0)` : undefined,
        transition,
        zIndex: isDragging ? 1 : undefined,
      }}
      className={clsx("flex h-8 items-center gap-1 rounded-lg pr-1 pl-1 text-[13px] text-fg-2", isDragging && "bg-raised-2")}
    >
      <span {...attributes} {...listeners} aria-label={`Reorder ${name}`} className="grid size-6 shrink-0 cursor-grab place-items-center text-fg-3">
        <GripVertical size={14} strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <button
        type="button"
        aria-label={`Remove ${name} from the queue`}
        onClick={() => useStore.getState().setQueue(useStore.getState().queue.filter((x) => x !== id))}
        className="grid size-5 shrink-0 place-items-center rounded-sm text-fg-3 hover:bg-tint/8 hover:text-fg"
      >
        <X size={12} strokeWidth={2} />
      </button>
    </div>
  );
}

/** Scripts to run one after another, in the order shown. */
export function Queue() {
  const queue = useStore((s) => s.queue);
  const setQueue = useStore((s) => s.setQueue);
  const current = useStore((s) => currentId(s));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    setQueue(arrayMove(queue, queue.indexOf(String(active.id)), queue.indexOf(String(over.id))));
  }

  return (
    <Popover.Root>
      <Popover.Trigger className={clsx(TRIGGER, "relative")} title="Execution queue" aria-label="Execution queue">
        <ListOrdered size={14} strokeWidth={1.75} />
        {queue.length > 0 && <span className="absolute top-1 right-1 size-1.5 rounded-full bg-accent" />}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} className="z-40">
          <Popover.Popup className={clsx(MENU, "w-72")}>
            <p className="px-2 pt-1 pb-0.5 text-[12px] text-fg-3">
              {queue.length ? "Runs top to bottom on the checked clients" : "Add scripts to run them one after another"}
            </p>
            <div className="max-h-64 overflow-y-auto">
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={queue} strategy={verticalListSortingStrategy}>
                  {queue.map((id) => (
                    <QueueRow key={id} id={id} />
                  ))}
                </SortableContext>
              </DndContext>
            </div>
            <div className="mt-1 flex gap-1 border-t border-line pt-1">
              <button
                type="button"
                disabled={!current || queue.includes(current)}
                onClick={() => current && setQueue([...queue, current])}
                className="press h-8 flex-1 rounded-lg text-[13px] font-medium text-fg-2 hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-40"
              >
                Add current script
              </button>
              <button
                type="button"
                disabled={queue.length === 0}
                onClick={runQueue}
                className="press h-8 flex-1 rounded-lg bg-fg text-[13px] font-medium text-ground hover:opacity-90 disabled:pointer-events-none disabled:opacity-40"
              >
                Run queue
              </button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Asks for a script's `--@arg` values, then runs it with them. */
export function ArgsDialog() {
  const ask = useStore((s) => s.argsAsk);
  const setArgsAsk = useStore((s) => s.setArgsAsk);
  const last = useRef(ask);
  if (ask) last.current = ask;
  const shown = ask ?? last.current;
  const [values, setValues] = useState<Record<string, string>>({});

  useEffect(() => {
    if (ask) setValues(Object.fromEntries(ask.args.map((a) => [a.name, a.value])));
  }, [ask]);

  function run() {
    if (!ask) return;
    const changed = ask.args.filter((a) => values[a.name] !== a.value).map((a) => `${a.name} = ${values[a.name]}`);
    runSource(ask.name, applyArgs(ask.source, values), ask.pids, changed.length ? ` (${changed.join(", ")})` : "");
    setArgsAsk(null);
  }

  return (
    <Dialog.Root open={ask !== null} onOpenChange={(open) => !open && setArgsAsk(null)}>
      <Dialog.Portal>
        <Dialog.Backdrop className="backdrop fixed inset-0 z-50 bg-black/50" />
        <Dialog.Popup className="dialog fixed top-1/2 left-1/2 z-50 w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-line-strong bg-pop p-4 shadow-pop outline-none">
          <Dialog.Title className="text-[13px] font-semibold">Run {shown?.name}</Dialog.Title>
          <Dialog.Description className="mt-1 text-[13px] text-fg-2">
            Values for this run only. The script itself is not changed
          </Dialog.Description>
          <form
            className="mt-3 flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              run();
            }}
          >
            {shown?.args.map((a, i) => (
              <label key={a.name} className="flex h-8 items-center gap-3">
                <span className="w-28 shrink-0 truncate font-mono text-[12px] text-fg-2">{a.name}</span>
                <input
                  autoFocus={i === 0}
                  value={values[a.name] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [a.name]: e.target.value }))}
                  spellCheck={false}
                  className="h-8 min-w-0 flex-1 rounded-lg bg-raised px-2.5 font-mono text-[12px] text-fg focus:shadow-[inset_0_0_0_1px_var(--color-line-strong)]"
                />
              </label>
            ))}
            <div className="mt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setArgsAsk(null)}
                className="press h-8 rounded-lg bg-raised px-3 text-[13px] font-medium text-fg hover:bg-raised-2"
              >
                Cancel
              </button>
              <button type="submit" className="press h-8 rounded-lg bg-fg px-3 text-[13px] font-medium text-ground hover:opacity-90">
                Execute
              </button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
