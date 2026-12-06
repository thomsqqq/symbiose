import { create } from "zustand";
import * as seed from "./data";
import type { Client, Folder, Level, LogLine, ScriptFile } from "./data";
import { DEFAULT_KEYS, type ActionId } from "./shortcuts";

export type View = "editor" | "hub" | "settings";
export type Pane = "main" | "split";

export type Theme = "default" | "glass" | "purple" | "midnight" | "emerald" | "rose" | "amber" | "light";

/** swatch: ground, raised surface, accent */
export const THEMES: { id: Theme; name: string; swatch: [string, string, string] }[] = [
  { id: "default", name: "Default", swatch: ["#08080a", "#212126", "#4c8dff"] },
  { id: "glass", name: "Glass", swatch: ["#1c2b44", "#3a4a63", "#4c8dff"] },
  { id: "purple", name: "Purple", swatch: ["#09070f", "#262036", "#9a7bff"] },
  { id: "midnight", name: "Midnight", swatch: ["#060914", "#1d2740", "#5b8cff"] },
  { id: "emerald", name: "Emerald", swatch: ["#060b09", "#1c2a23", "#2fb87c"] },
  { id: "rose", name: "Rose", swatch: ["#0d0709", "#2e1c23", "#e8557f"] },
  { id: "amber", name: "Amber", swatch: ["#0b0906", "#2a2217", "#d9902a"] },
  { id: "light", name: "Light", swatch: ["#f1f1f4", "#e3e3e8", "#2f6fed"] },
];

export interface Settings {
  theme: Theme;
  /** Overrides the theme's accent when set */
  accent: string | null;
  glassBlur: boolean;
  glassSeeThrough: boolean;
  glassImageBlur: number;
  glassImageDim: number;
  autoAttach: boolean;
  runAutoexec: boolean;
  confirmKill: boolean;
  notifications: boolean;
  /** Built-in MCP server that lets an AI client drive the executor */
  mcpEnabled: boolean;
  mcpPort: number;
  wordWrap: boolean;
  minimap: boolean;
  fontSize: number;
  keys: Record<ActionId, string>;
}

const DEFAULTS: Settings = {
  theme: "default",
  accent: null,
  glassBlur: false,
  glassSeeThrough: false,
  glassImageBlur: 12,
  glassImageDim: 45,
  autoAttach: true,
  runAutoexec: true,
  confirmKill: true,
  notifications: true,
  mcpEnabled: true,
  mcpPort: 38741,
  wordWrap: false,
  minimap: true,
  fontSize: 13,
  keys: DEFAULT_KEYS,
};

export interface Layout {
  explorerOpen: boolean;
  explorerWidth: number;
  consoleOpen: boolean;
}

const SETTINGS_KEY = "symbiose.settings";
const IMAGE_KEY = "symbiose.glassImage";
const WORKSPACE_KEY = "symbiose.workspace";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function loadSettings(): Settings {
  let saved: Partial<Settings> = {};
  try {
    saved = JSON.parse(read(SETTINGS_KEY) ?? "{}");
  } catch {}
  const merged = { ...DEFAULTS, ...saved, keys: { ...DEFAULT_KEYS, ...saved.keys } };
  if (!THEMES.some((t) => t.id === merged.theme)) merged.theme = "default";
  return merged;
}

/** What survives a restart: scripts, folders, open tabs and the panel layout. */
interface Workspace {
  folders: Folder[];
  files: ScriptFile[];
  openIds: string[];
  activeId: string | null;
  splitId: string | null;
  queue: string[];
  layout: Layout;
}

function loadWorkspace(): Workspace {
  const fresh: Workspace = {
    folders: seed.folders,
    files: seed.files,
    openIds: ["panel", "fly", "dump"],
    activeId: "panel",
    splitId: null,
    queue: [],
    layout: { explorerOpen: true, explorerWidth: 224, consoleOpen: true },
  };
  try {
    const saved = JSON.parse(read(WORKSPACE_KEY) ?? "null") as Partial<Workspace> | null;
    if (!saved || !Array.isArray(saved.files) || !Array.isArray(saved.folders)) return fresh;
    const ids = new Set(saved.files.map((f) => f.id));
    const openIds = (saved.openIds ?? []).filter((id) => ids.has(id));
    return {
      folders: saved.folders,
      files: saved.files,
      openIds,
      activeId: saved.activeId && openIds.includes(saved.activeId) ? saved.activeId : (openIds[0] ?? null),
      splitId: saved.splitId && ids.has(saved.splitId) ? saved.splitId : null,
      queue: (saved.queue ?? []).filter((id) => ids.has(id)),
      layout: { ...fresh.layout, ...saved.layout },
    };
  } catch {
    return fresh;
  }
}

export interface Ask {
  title: string;
  body: string;
  actions: { label: string; tone?: "primary" | "danger"; run?(): void }[];
}

/** Values a script exposes with `--@arg`, asked for before it runs. */
export interface ArgsAsk {
  name: string;
  source: string;
  args: { name: string; value: string }[];
  pids?: number[];
}

interface State extends Workspace {
  view: View;
  cursor: { line: number; col: number };
  /** Which editor pane last had the keyboard */
  focusPane: Pane;
  /** Asks the editor to move to a line; `n` makes repeated jumps distinct */
  jump: { id: string; line: number; n: number } | null;
  /** One-shot command for the focused editor */
  editorCmd: { name: "format"; n: number } | null;
  clients: Client[];
  logs: LogLine[];
  settings: Settings;
  glassImage: string | null;
  previewTheme: Theme | null;
  ask: Ask | null;
  argsAsk: ArgsAsk | null;

  setView(view: View): void;
  openFile(id: string): void;
  closeFile(id: string): void;
  setOpenIds(ids: string[]): void;
  newFile(folder?: string): string;
  importFile(name: string, content: string): void;
  setContent(id: string, content: string): void;
  saveFile(id: string): void;
  renameFile(id: string, name: string): void;
  moveFile(id: string, folder: string): void;
  deleteFile(id: string): ScriptFile | undefined;
  restoreFile(file: ScriptFile): void;
  toggleAutoexec(id: string): void;
  newFolder(): string;
  renameFolder(id: string, name: string): void;
  deleteFolder(id: string): void;
  setCursor(line: number, col: number): void;
  setFocusPane(pane: Pane): void;
  setSplit(id: string | null): void;
  jumpTo(file: string, line: number): void;
  runEditorCmd(name: "format"): void;
  setLayout(patch: Partial<Layout>): void;
  setQueue(ids: string[]): void;

  toggleClient(pid: number): void;
  selectAllClients(): void;
  attachClient(pid: number): void;
  detachClient(pid: number): void;
  removeClient(pid: number): void;
  killAllClients(): void;

  log(level: Level, text: string, pid?: number): void;
  clearLogs(): void;
  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void;
  setGlassImage(dataUrl: string | null): boolean;
  setPreviewTheme(theme: Theme | null): void;
  setAsk(ask: Ask | null): void;
  setArgsAsk(ask: ArgsAsk | null): void;
}

/** The console keeps the most recent lines only, so a chatty script cannot grow it without bound. */
const MAX_LOGS = 5000;
const MAX_VERSIONS = 20;

let logId = seed.logs.length;
let nonce = 0;

function now() {
  return new Date().toLocaleTimeString("en-GB", { hour12: false });
}

function unique(wanted: string, taken: Set<string>) {
  if (!taken.has(wanted)) return wanted;
  let n = 2;
  while (taken.has(`${wanted} ${n}`)) n++;
  return `${wanted} ${n}`;
}

export const useStore = create<State>((set, get) => ({
  ...loadWorkspace(),
  view: "editor",
  cursor: { line: 1, col: 1 },
  focusPane: "main",
  jump: null,
  editorCmd: null,
  clients: seed.clients,
  logs: seed.logs,
  settings: loadSettings(),
  glassImage: read(IMAGE_KEY),
  previewTheme: null,
  ask: null,
  argsAsk: null,

  setView: (view) => set({ view }),

  openFile: (id) =>
    set((s) => ({
      view: "editor",
      activeId: id,
      focusPane: "main",
      openIds: s.openIds.includes(id) ? s.openIds : [...s.openIds, id],
    })),

  closeFile: (id) =>
    set((s) => {
      const index = s.openIds.indexOf(id);
      const openIds = s.openIds.filter((x) => x !== id);
      const activeId = s.activeId === id ? (openIds[Math.min(index, openIds.length - 1)] ?? null) : s.activeId;
      return { openIds, activeId };
    }),

  setOpenIds: (openIds) => set({ openIds }),

  newFile: (folder = "workspace") => {
    const taken = new Set(get().files.map((f) => f.name));
    let n = 1;
    while (taken.has(`untitled-${n}.luau`)) n++;
    const name = `untitled-${n}.luau`;
    const id = `${name}-${Date.now()}`;
    const file: ScriptFile = { id, name, folder, content: "", saved: "", modified: "Just now" };
    set((s) => ({
      files: [...s.files, file],
      openIds: [...s.openIds, id],
      activeId: id,
      focusPane: "main",
      view: "editor",
    }));
    return id;
  },

  importFile: (name, content) =>
    set((s) => {
      const id = `${name}-${Date.now()}-${++nonce}`;
      const file: ScriptFile = { id, name, folder: "workspace", content, saved: content, modified: "Just now" };
      return {
        files: [...s.files, file],
        openIds: [...s.openIds, id],
        activeId: id,
        focusPane: "main",
        view: "editor",
      };
    }),

  setContent: (id, content) =>
    set((s) => ({ files: s.files.map((f) => (f.id === id ? { ...f, content } : f)) })),

  saveFile: (id) =>
    set((s) => ({
      files: s.files.map((f) => {
        if (f.id !== id) return f;
        // Each save that changes the script keeps the previous text as a version.
        const versions =
          f.saved !== f.content && f.saved !== ""
            ? [{ at: Date.now(), content: f.saved }, ...(f.versions ?? [])].slice(0, MAX_VERSIONS)
            : f.versions;
        return { ...f, saved: f.content, modified: "Just now", versions };
      }),
    })),

  renameFile: (id, name) => {
    const clean = name.trim();
    if (!clean) return;
    set((s) => ({ files: s.files.map((f) => (f.id === id ? { ...f, name: clean } : f)) }));
  },

  moveFile: (id, folder) => set((s) => ({ files: s.files.map((f) => (f.id === id ? { ...f, folder } : f)) })),

  deleteFile: (id) => {
    const file = get().files.find((f) => f.id === id);
    if (!file) return undefined;
    get().closeFile(id);
    set((s) => ({
      files: s.files.filter((f) => f.id !== id),
      queue: s.queue.filter((x) => x !== id),
      splitId: s.splitId === id ? null : s.splitId,
    }));
    return file;
  },

  restoreFile: (file) => set((s) => ({ files: [...s.files, file] })),

  toggleAutoexec: (id) =>
    set((s) => ({ files: s.files.map((f) => (f.id === id ? { ...f, autoexec: !f.autoexec } : f)) })),

  newFolder: () => {
    const name = unique("New folder", new Set(get().folders.map((f) => f.name)));
    const id = `folder-${Date.now()}`;
    set((s) => ({ folders: [...s.folders, { id, name }] }));
    return id;
  },

  renameFolder: (id, name) => {
    const clean = name.trim();
    if (!clean) return;
    set((s) => ({ folders: s.folders.map((f) => (f.id === id ? { ...f, name: clean } : f)) }));
  },

  deleteFolder: (id) => {
    if (get().files.some((f) => f.folder === id)) return;
    set((s) => ({ folders: s.folders.filter((f) => f.id !== id) }));
  },

  setCursor: (line, col) => set({ cursor: { line, col } }),
  setFocusPane: (focusPane) => set({ focusPane }),
  setSplit: (splitId) => set((s) => ({ splitId, focusPane: splitId ? s.focusPane : "main" })),

  jumpTo: (file, line) => {
    const target = get().files.find((f) => f.id === file || f.name === file || f.name === `${file}.luau`);
    if (!target) return;
    get().openFile(target.id);
    set({ jump: { id: target.id, line, n: ++nonce } });
  },

  runEditorCmd: (name) => set({ editorCmd: { name, n: ++nonce } }),
  setLayout: (patch) => set((s) => ({ layout: { ...s.layout, ...patch } })),
  setQueue: (queue) => set({ queue }),

  toggleClient: (pid) =>
    set((s) => ({ clients: s.clients.map((c) => (c.pid === pid ? { ...c, selected: !c.selected } : c)) })),

  selectAllClients: () =>
    set((s) => {
      const attached = s.clients.filter((c) => c.attached);
      const all = attached.every((c) => c.selected);
      return { clients: s.clients.map((c) => (c.attached ? { ...c, selected: !all } : c)) };
    }),

  attachClient: (pid) => {
    set((s) => ({
      clients: s.clients.map((c) => (c.pid === pid ? { ...c, attached: true, selected: true } : c)),
    }));
    get().log("info", `Attached to Sober (PID ${pid})`, pid);
  },

  detachClient: (pid) => {
    set((s) => ({
      clients: s.clients.map((c) => (c.pid === pid ? { ...c, attached: false, selected: false } : c)),
    }));
    get().log("info", `Detached from Sober (PID ${pid})`, pid);
  },

  removeClient: (pid) => set((s) => ({ clients: s.clients.filter((c) => c.pid !== pid) })),

  killAllClients: () => {
    const count = get().clients.length;
    set({ clients: [] });
    get().log("info", `Closed ${count} Sober ${count === 1 ? "instance" : "instances"}`);
  },

  log: (level, text, pid) =>
    set((s) => {
      const hit = /^([\w-]+):(\d+):/.exec(text);
      const line: LogLine = { id: ++logId, time: now(), level, text, pid };
      if (hit && level !== "info") line.source = { file: hit[1], line: Number(hit[2]) };
      const logs = s.logs.length >= MAX_LOGS ? s.logs.slice(s.logs.length - MAX_LOGS + 1) : s.logs.slice();
      logs.push(line);
      return { logs };
    }),

  clearLogs: () => set({ logs: [] }),

  setSetting: (key, value) => {
    set((s) => ({ settings: { ...s.settings, [key]: value } }));
    write(SETTINGS_KEY, JSON.stringify(get().settings));
  },

  setGlassImage: (dataUrl) => {
    if (!write(IMAGE_KEY, dataUrl)) return false;
    set({ glassImage: dataUrl });
    return true;
  },

  setPreviewTheme: (previewTheme) => set({ previewTheme }),
  setAsk: (ask) => set({ ask }),
  setArgsAsk: (argsAsk) => set({ argsAsk }),
}));

// Save the workspace a moment after it last changed.
let saveTimer: ReturnType<typeof setTimeout> | undefined;
useStore.subscribe((s, prev) => {
  if (
    s.files === prev.files &&
    s.folders === prev.folders &&
    s.openIds === prev.openIds &&
    s.activeId === prev.activeId &&
    s.splitId === prev.splitId &&
    s.queue === prev.queue &&
    s.layout === prev.layout
  ) {
    return;
  }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const { folders, files, openIds, activeId, splitId, queue, layout } = useStore.getState();
    const workspace: Workspace = { folders, files, openIds, activeId, splitId, queue, layout };
    write(WORKSPACE_KEY, JSON.stringify(workspace));
  }, 400);
});

export const isDirty = (f: ScriptFile) => f.content !== f.saved;

/** The script the keyboard is in: the split pane's when it has focus, otherwise the active tab. */
export function currentId(s: Pick<State, "focusPane" | "splitId" | "activeId"> = useStore.getState()) {
  return s.focusPane === "split" && s.splitId ? s.splitId : s.activeId;
}
