import { useRef, useState } from "react";
import { clsx } from "clsx";
import { ContextMenu } from "@base-ui/react/context-menu";
import { Check, ChevronRight, FileText, Folder, FolderOpen, FolderPlus, Plus, Search } from "lucide-react";
import { deleteScript, executeFile } from "../lib/actions";
import { useStore } from "../lib/store";
import { IconButton, MENU, MENU_ITEM } from "./ui";

const MIN_WIDTH = 176;
const MAX_WIDTH = 360;
/** Marks a drag as one of our own script rows, as opposed to a file from the desktop. */
const DRAG_TYPE = "application/x-symbiose-script";

/** Inline text field used to rename a script or a folder in place. */
function RenameField({ initial, onDone }: { initial: string; onDone(next: string | null): void }) {
  return (
    <input
      autoFocus
      defaultValue={initial}
      spellCheck={false}
      onFocus={(e) => {
        // Select the name without its extension.
        const dot = initial.lastIndexOf(".");
        e.target.setSelectionRange(0, dot > 0 ? dot : initial.length);
      }}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") onDone(e.currentTarget.value);
        if (e.key === "Escape") onDone(null);
      }}
      onBlur={(e) => onDone(e.currentTarget.value)}
      className="h-6 min-w-0 flex-1 rounded-sm bg-ground px-1 text-[13px] text-fg shadow-[inset_0_0_0_1px_var(--color-line-strong)]"
    />
  );
}

function Menu({ children, items }: { children: React.ReactNode; items: React.ReactNode }) {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner className="z-50">
          <ContextMenu.Popup className={MENU}>{items}</ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

const Divider = () => <ContextMenu.Separator className="mx-1 my-1 h-px bg-line" />;

/** The gap between the Explorer and the editor doubles as its resize handle. */
export function ExplorerHandle() {
  const width = useStore((s) => s.layout.explorerWidth);
  const setLayout = useStore((s) => s.setLayout);
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ x: 0, width: 0 });

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize Explorer"
      title="Drag to resize, double-click to reset"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
        drag.current = { x: e.clientX, width };
        setDragging(true);
      }}
      onPointerMove={(e) => {
        if (!dragging) return;
        const next = drag.current.width + (e.clientX - drag.current.x);
        setLayout({ explorerWidth: Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, next))) });
      }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      onDoubleClick={() => setLayout({ explorerWidth: 224 })}
      className="group relative z-10 -mx-2 flex w-2 shrink-0 cursor-col-resize touch-none items-center justify-center"
    >
      <span
        className={clsx(
          "h-10 w-0.5 rounded-full transition-colors duration-100",
          dragging ? "bg-fg-3" : "bg-transparent group-hover:bg-line-strong",
        )}
      />
    </div>
  );
}

export function Explorer() {
  const folders = useStore((s) => s.folders);
  const files = useStore((s) => s.files);
  const activeId = useStore((s) => s.activeId);
  const queue = useStore((s) => s.queue);
  const width = useStore((s) => s.layout.explorerWidth);
  const s = useStore.getState;
  const [query, setQuery] = useState("");
  const [closed, setClosed] = useState<Record<string, boolean>>({ universal: true, autoexec: true });
  const [renaming, setRenaming] = useState<string | null>(null);
  const [dropOn, setDropOn] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const visible = q ? files.filter((f) => f.name.toLowerCase().includes(q)) : files;

  function addFolder() {
    setRenaming(s().newFolder());
  }

  function addFile(folder: string) {
    setClosed((c) => ({ ...c, [folder]: false }));
    setRenaming(s().newFile(folder));
  }

  return (
    <aside style={{ width }} className="flex shrink-0 flex-col rounded-xl border border-line bg-panel">
      <div className="flex h-11 shrink-0 items-center justify-between pr-2 pl-3">
        <span className="text-[13px] font-semibold">Explorer</span>
        <div className="flex">
          <IconButton label="New folder" onClick={addFolder}>
            <FolderPlus size={14} strokeWidth={1.75} />
          </IconButton>
          <IconButton label="New script" onClick={() => addFile("workspace")}>
            <Plus size={14} strokeWidth={1.75} />
          </IconButton>
        </div>
      </div>

      <label className="mx-2 flex h-8 shrink-0 items-center gap-2 rounded-lg bg-raised px-2.5 text-fg-3 focus-within:shadow-[inset_0_0_0_1px_var(--color-line-strong)]">
        <Search size={14} strokeWidth={1.75} className="shrink-0" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search scripts"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-fg placeholder:text-fg-3"
        />
      </label>

      <div className="mt-2 flex-1 overflow-y-auto px-2 pb-2">
        {folders.map((folder) => {
          const items = visible.filter((f) => f.folder === folder.id);
          if (q && items.length === 0) return null;
          const open = q ? true : !closed[folder.id];
          const FolderIcon = open ? FolderOpen : Folder;
          const empty = !files.some((f) => f.folder === folder.id);
          const toggle = () => setClosed((c) => ({ ...c, [folder.id]: open }));
          return (
            <div
              key={folder.id}
              className="mb-0.5"
              // A script row dragged over a folder, or over its scripts, moves into it.
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setDropOn(folder.id);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropOn(null);
              }}
              onDrop={(e) => {
                const id = e.dataTransfer.getData(DRAG_TYPE);
                setDropOn(null);
                if (!id) return;
                e.preventDefault();
                s().moveFile(id, folder.id);
                setClosed((c) => ({ ...c, [folder.id]: false }));
              }}
            >
              <Menu
                items={
                  <>
                    <ContextMenu.Item className={MENU_ITEM} onClick={() => addFile(folder.id)}>
                      New script
                    </ContextMenu.Item>
                    <ContextMenu.Item className={MENU_ITEM} onClick={() => setRenaming(folder.id)}>
                      Rename
                    </ContextMenu.Item>
                    <Divider />
                    <ContextMenu.Item className={MENU_ITEM} disabled={!empty} onClick={() => s().deleteFolder(folder.id)}>
                      {empty ? "Delete" : "Delete (not empty)"}
                    </ContextMenu.Item>
                  </>
                }
              >
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={open}
                  onClick={toggle}
                  onKeyDown={(e) => e.key === "Enter" && toggle()}
                  className={clsx(
                    "flex h-8 w-full items-center gap-2 rounded-lg pr-2.5 pl-1.5 transition-colors duration-100 hover:bg-raised hover:text-fg",
                    dropOn === folder.id ? "bg-raised text-fg shadow-[inset_0_0_0_1px_var(--color-line-strong)]" : "text-fg-2",
                  )}
                >
                  <ChevronRight
                    size={12}
                    strokeWidth={2}
                    className={clsx("shrink-0 text-fg-3 transition-transform duration-150 ease-out", open && "rotate-90")}
                  />
                  <FolderIcon size={14} strokeWidth={1.75} className="shrink-0" />
                  {renaming === folder.id ? (
                    <RenameField
                      initial={folder.name}
                      onDone={(next) => {
                        if (next) s().renameFolder(folder.id, next);
                        setRenaming(null);
                      }}
                    />
                  ) : (
                    <>
                      <span className="flex-1 truncate text-left text-[13px] font-medium">{folder.name}</span>
                      <span className="text-[12px] text-fg-3 tabular-nums">{items.length}</span>
                    </>
                  )}
                </div>
              </Menu>

              {open &&
                items.map((f) => {
                  const active = f.id === activeId;
                  const queued = queue.includes(f.id);
                  return (
                    <Menu
                      key={f.id}
                      items={
                        <>
                          <ContextMenu.Item className={MENU_ITEM} onClick={() => s().openFile(f.id)}>
                            Open
                          </ContextMenu.Item>
                          <ContextMenu.Item className={MENU_ITEM} onClick={() => s().setSplit(f.id)}>
                            Open to the side
                          </ContextMenu.Item>
                          <ContextMenu.Item className={MENU_ITEM} onClick={() => executeFile(f.id)}>
                            Execute
                          </ContextMenu.Item>
                          <Divider />
                          <ContextMenu.Item className={MENU_ITEM} onClick={() => s().toggleAutoexec(f.id)}>
                            Run on attach
                            {f.autoexec && <Check size={12} strokeWidth={2.25} />}
                          </ContextMenu.Item>
                          <ContextMenu.Item
                            className={MENU_ITEM}
                            onClick={() => s().setQueue(queued ? queue.filter((x) => x !== f.id) : [...queue, f.id])}
                          >
                            In the queue
                            {queued && <Check size={12} strokeWidth={2.25} />}
                          </ContextMenu.Item>
                          <Divider />
                          <ContextMenu.Item className={MENU_ITEM} onClick={() => setRenaming(f.id)}>
                            Rename
                          </ContextMenu.Item>
                          <ContextMenu.SubmenuRoot>
                            <ContextMenu.SubmenuTrigger className={MENU_ITEM}>
                              Move to
                              <ChevronRight size={12} strokeWidth={2} className="text-fg-3" />
                            </ContextMenu.SubmenuTrigger>
                            <ContextMenu.Portal>
                              <ContextMenu.Positioner className="z-50" sideOffset={4}>
                                <ContextMenu.Popup className={MENU}>
                                  {folders
                                    .filter((x) => x.id !== f.folder)
                                    .map((x) => (
                                      <ContextMenu.Item
                                        key={x.id}
                                        className={MENU_ITEM}
                                        onClick={() => {
                                          s().moveFile(f.id, x.id);
                                          setClosed((c) => ({ ...c, [x.id]: false }));
                                        }}
                                      >
                                        {x.name}
                                      </ContextMenu.Item>
                                    ))}
                                </ContextMenu.Popup>
                              </ContextMenu.Positioner>
                            </ContextMenu.Portal>
                          </ContextMenu.SubmenuRoot>
                          <Divider />
                          <ContextMenu.Item
                            className={clsx(MENU_ITEM, "data-[highlighted]:text-err")}
                            onClick={() => deleteScript(f.id)}
                          >
                            Delete
                          </ContextMenu.Item>
                        </>
                      }
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        draggable={renaming !== f.id}
                        onDragStart={(e) => {
                          e.dataTransfer.setData(DRAG_TYPE, f.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onClick={() => s().openFile(f.id)}
                        onKeyDown={(e) => e.key === "Enter" && s().openFile(f.id)}
                        className={clsx(
                          "mt-0.5 flex h-8 w-full items-center gap-2 rounded-lg pr-2.5 pl-[26px] transition-colors duration-100",
                          active ? "bg-raised text-fg" : "text-fg-2 hover:bg-raised/60 hover:text-fg",
                        )}
                      >
                        <FileText
                          size={14}
                          strokeWidth={1.75}
                          className={clsx("shrink-0", active ? "text-accent" : "text-fg-3")}
                        />
                        {renaming === f.id ? (
                          <RenameField
                            initial={f.name}
                            onDone={(next) => {
                              if (next) s().renameFile(f.id, next);
                              setRenaming(null);
                            }}
                          />
                        ) : (
                          <>
                            <span className="min-w-0 flex-1 truncate text-[13px]">{f.name}</span>
                            {f.autoexec && (
                              <span title="Runs on attach" className="shrink-0 text-[12px] text-fg-3">
                                auto
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </Menu>
                  );
                })}
            </div>
          );
        })}
        {q && visible.length === 0 && <p className="px-2 py-1.5 text-[13px] text-fg-3">No scripts match</p>}
      </div>
    </aside>
  );
}
