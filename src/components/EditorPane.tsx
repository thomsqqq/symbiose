import { Suspense, lazy } from "react";
import { clsx } from "clsx";
import { Select } from "@base-ui/react/select";
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, horizontalListSortingStrategy, useSortable } from "@dnd-kit/sortable";
import {
  AlignLeft,
  Check,
  ChevronDown,
  Columns2,
  Copy,
  Eraser,
  FileText,
  FolderOpen,
  OctagonX,
  PanelLeft,
  Play,
  Plus,
  Save,
  X,
} from "lucide-react";
import { clearEditor, copy, execute, openFromDisk, requestClose, save, stopAll, toggleSplit } from "../lib/actions";
import { currentId, isDirty, useStore } from "../lib/store";
import { Clients } from "./Clients";
import { Queue, VersionHistory } from "./EditorTools";
import { IconButton, MENU, MENU_ITEM, SnapButton, ToolButton, useSnap } from "./ui";

// CodeMirror is the heaviest part of the app, so it loads after the shell.
const CodeEditor = lazy(() => import("./CodeEditor"));

function Tab({ id }: { id: string }) {
  const f = useStore((s) => s.files.find((x) => x.id === id));
  const active = useStore((s) => s.activeId === id);
  const openFile = useStore((s) => s.openFile);
  const snap = useSnap<HTMLDivElement>(f?.name);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  if (!f) return null;

  return (
    <div
      ref={(el) => {
        setNodeRef(el);
        snap.current = el;
      }}
      {...attributes}
      {...listeners}
      role="tab"
      aria-selected={active}
      onClick={() => openFile(id)}
      onKeyDown={(e) => e.key === "Enter" && openFile(id)}
      onAuxClick={(e) => e.button === 1 && requestClose(id)}
      // Tabs only slide sideways, on whole pixels.
      style={{
        transform: transform ? `translate3d(${Math.round(transform.x)}px, 0, 0)` : undefined,
        transition,
        zIndex: isDragging ? 1 : undefined,
      }}
      className={clsx(
        "group flex h-8 min-w-0 items-center justify-between gap-2 rounded-lg pr-1.5 pl-2.5 text-[13px] font-medium transition-colors duration-100",
        active ? "bg-raised text-fg" : "text-fg-3 hover:bg-raised/60 hover:text-fg-2",
        isDragging && "bg-raised-2",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <FileText size={14} strokeWidth={1.75} className={clsx("shrink-0", active && "text-accent")} />
        <span className="truncate">{f.name}</span>
      </span>
      <button
        type="button"
        aria-label={`Close ${f.name}`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          requestClose(id);
        }}
        className="relative grid size-5 shrink-0 place-items-center rounded-sm text-fg-3 hover:bg-tint/8 hover:text-fg"
      >
        {isDirty(f) && <span className="absolute size-1.5 rounded-full bg-fg-2 group-hover:hidden" />}
        <X
          size={12}
          strokeWidth={2}
          className={clsx(isDirty(f) ? "hidden group-hover:block" : active ? "" : "opacity-0 group-hover:opacity-100")}
        />
      </button>
    </div>
  );
}

function Tabs() {
  const openIds = useStore((s) => s.openIds);
  const setOpenIds = useStore((s) => s.setOpenIds);
  const newFile = useStore((s) => s.newFile);
  const explorerOpen = useStore((s) => s.layout.explorerOpen);
  const setLayout = useStore((s) => s.setLayout);
  // A few pixels of travel before a drag starts, so plain clicks still select.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    setOpenIds(arrayMove(openIds, openIds.indexOf(String(active.id)), openIds.indexOf(String(over.id))));
  }

  return (
    <div className="flex min-w-0 items-center gap-1">
      <IconButton
        label={explorerOpen ? "Hide Explorer" : "Show Explorer"}
        onClick={() => setLayout({ explorerOpen: !explorerOpen })}
        className={clsx(!explorerOpen && "text-fg")}
      >
        <PanelLeft size={14} strokeWidth={1.75} />
      </IconButton>
      <div className="flex min-w-0 gap-0.5 overflow-hidden" role="tablist">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={openIds} strategy={horizontalListSortingStrategy}>
            {openIds.map((id) => (
              <Tab key={id} id={id} />
            ))}
          </SortableContext>
        </DndContext>
      </div>
      <IconButton label="New script" onClick={() => newFile()}>
        <Plus size={14} strokeWidth={1.75} />
      </IconButton>
    </div>
  );
}

/** Header of the second editor: which script it shows, and a way to close it. */
function SplitHeader({ id }: { id: string }) {
  const files = useStore((s) => s.files);
  const setSplit = useStore((s) => s.setSplit);
  const trigger = useSnap<HTMLButtonElement>(id);
  const items = files.map((f) => ({ value: f.id, label: f.name }));

  return (
    <div className="flex h-[33px] shrink-0 items-center justify-between border-b border-line pr-1 pl-1">
      <Select.Root value={id} onValueChange={(v) => v && setSplit(v as string)} items={items}>
        <Select.Trigger
          ref={trigger}
          className="flex h-6 max-w-full items-center justify-between gap-1.5 rounded-sm px-2 text-[12px] font-medium text-fg-2 transition-colors duration-100 hover:bg-raised hover:text-fg data-[popup-open]:bg-raised data-[popup-open]:text-fg"
        >
          <Select.Value />
          <ChevronDown size={12} strokeWidth={2} className="shrink-0 text-fg-3" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner side="bottom" align="start" sideOffset={6} alignItemWithTrigger={false} className="z-40">
            <Select.Popup className={clsx(MENU, "max-h-64 overflow-y-auto")}>
              {items.map((o) => (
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
      <button
        type="button"
        aria-label="Close split"
        onClick={() => setSplit(null)}
        className="grid size-5 shrink-0 place-items-center rounded-sm text-fg-3 hover:bg-tint/8 hover:text-fg"
      >
        <X size={12} strokeWidth={2} />
      </button>
    </div>
  );
}

export function EditorPane() {
  const activeId = useStore((s) => s.activeId);
  const splitId = useStore((s) => s.splitId);
  const cursor = useStore((s) => s.cursor);
  const content = useStore((s) => s.files.find((f) => f.id === currentId(s))?.content ?? "");
  const newFile = useStore((s) => s.newFile);
  const runEditorCmd = useStore((s) => s.runEditorCmd);
  const none = activeId === null;

  return (
    <>
      <div className="flex h-8 shrink-0 items-center justify-between gap-3">
        <Tabs />
        <div className="flex shrink-0 items-center gap-3">
          {!none && (
            <span className="text-[12px] text-fg-3 tabular-nums">
              Ln {cursor.line}, Col {cursor.col}
            </span>
          )}
          <Clients />
        </div>
      </div>

      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-panel">
        <div className="flex h-[41px] shrink-0 items-center gap-0.5 border-b border-line px-1">
          <ToolButton
            icon={<Play size={14} strokeWidth={1.75} fill="currentColor" />}
            onClick={() => execute()}
            disabled={none}
            className="text-fg"
          >
            Execute
          </ToolButton>
          <ToolButton icon={<Eraser size={14} strokeWidth={1.75} />} onClick={clearEditor} disabled={none}>
            Clear
          </ToolButton>
          <ToolButton icon={<FolderOpen size={14} strokeWidth={1.75} />} onClick={openFromDisk}>
            Open
          </ToolButton>
          <ToolButton icon={<Save size={14} strokeWidth={1.75} />} onClick={() => save()} disabled={none}>
            Save
          </ToolButton>
          <ToolButton
            icon={<Copy size={14} strokeWidth={1.75} />}
            onClick={() => copy(content, "Script copied")}
            disabled={none}
          >
            Copy
          </ToolButton>

          <span className="mx-1 h-4 w-px shrink-0 bg-line-strong" />
          <IconButton label="Format script" onClick={() => runEditorCmd("format")} disabled={none}>
            <AlignLeft size={14} strokeWidth={1.75} />
          </IconButton>
          <IconButton
            label={splitId ? "Close split" : "Split editor"}
            onClick={toggleSplit}
            disabled={none}
            className={clsx(splitId && "bg-raised text-fg")}
          >
            <Columns2 size={14} strokeWidth={1.75} />
          </IconButton>
          <VersionHistory />
          <Queue />

          <ToolButton
            icon={<OctagonX size={14} strokeWidth={1.75} />}
            onClick={stopAll}
            title="Stop every script on the checked clients"
            className="ml-auto hover:bg-err/15 hover:text-err"
          >
            Stop
          </ToolButton>
        </div>

        {none ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3">
            <p className="text-[13px] text-fg-3">No script open</p>
            <SnapButton
              onClick={() => newFile()}
              className="press h-8 rounded-lg bg-raised px-3 text-[13px] font-medium text-fg hover:bg-raised-2"
            >
              New script
            </SnapButton>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1">
            <Suspense fallback={null}>
              <div className="flex min-w-0 flex-1 flex-col">
                <CodeEditor fileId={activeId} pane="main" />
              </div>
              {splitId && (
                <div className="flex min-w-0 flex-1 flex-col border-l border-line">
                  <SplitHeader id={splitId} />
                  <CodeEditor fileId={splitId} pane="split" />
                </div>
              )}
            </Suspense>
          </div>
        )}
      </section>
    </>
  );
}
