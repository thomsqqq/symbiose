import { toast } from "sonner";
import type { ActionId } from "./shortcuts";
import { currentId, isDirty, useStore } from "./store";

// The single seam between the UI and the executor. Everything here is a stub
// that only updates local state; replace the bodies with Tauri `invoke` calls.

const store = () => useStore.getState();
const plural = (n: number, word: string) => `${n} ${n === 1 ? word : `${word}s`}`;

/** Tells the user something happened while the window was in the background. */
export async function notify(title: string, body: string) {
  if (!store().settings.notifications || document.hasFocus() || !("__TAURI_INTERNALS__" in window)) return;
  try {
    const api = await import("@tauri-apps/plugin-notification");
    let allowed = await api.isPermissionGranted();
    if (!allowed) allowed = (await api.requestPermission()) === "granted";
    if (allowed) api.sendNotification({ title, body });
  } catch {
    // Notifications are a nicety; never let them break an action.
  }
}

// ------------------------------------------------------------ arguments
// A line such as `local speed = 60 --@arg` exposes `speed` as an argument:
// the value is asked for before the script runs, and the file is not changed.

const ARG = /^(\s*local\s+([A-Za-z_]\w*)\s*=\s*)(.+?)(\s*--\s*@arg\b.*)$/;

export function parseArgs(source: string) {
  const args: { name: string; value: string }[] = [];
  for (const line of source.split("\n")) {
    const hit = ARG.exec(line);
    if (hit) args.push({ name: hit[2], value: hit[3].trim() });
  }
  return args;
}

export function applyArgs(source: string, values: Record<string, string>) {
  return source
    .split("\n")
    .map((line) => {
      const hit = ARG.exec(line);
      return hit && values[hit[2]] !== undefined ? `${hit[1]}${values[hit[2]]}${hit[4]}` : line;
    })
    .join("\n");
}

// ------------------------------------------------------------- execution

/** Runs `source` on the given clients, or on every checked client. */
export function runSource(name: string, _source: string, pids?: number[], note = "") {
  const s = store();
  const targets = s.clients.filter((c) => c.attached && (pids ? pids.includes(c.pid) : c.selected));
  if (targets.length === 0) {
    s.log("warn", "No client selected. Attach to a Sober instance first");
    return 0;
  }
  for (const c of targets) s.log("info", `Executed ${name}${note}`, c.pid);
  return targets.length;
}

/** Runs a saved script, asking for its arguments first when it declares any. */
export function executeFile(id: string, pids?: number[], ask = true) {
  const file = store().files.find((f) => f.id === id);
  if (!file) return;
  const args = parseArgs(file.content);
  if (ask && args.length > 0) store().setArgsAsk({ name: file.name, source: file.content, args, pids });
  else runSource(file.name, file.content, pids);
}

export function execute(pids?: number[]) {
  const id = currentId();
  if (id) executeFile(id, pids);
}

/** Runs the queue top to bottom, with each script's default arguments. */
export function runQueue() {
  const { queue, files } = store();
  const scripts = queue.map((id) => files.find((f) => f.id === id)).filter((f) => f !== undefined);
  if (scripts.length === 0) return;
  for (const f of scripts) runSource(f.name, f.content);
  toast(`Ran ${plural(scripts.length, "script")} from the queue`);
}

/** Emergency stop: ends everything running on the checked clients. */
export function stopAll() {
  const s = store();
  const targets = s.clients.filter((c) => c.attached && c.selected);
  if (targets.length === 0) return toast("No client selected");
  for (const c of targets) s.log("warn", "Stopped all scripts", c.pid);
  toast(`Stopped scripts on ${plural(targets.length, "client")}`);
}

/** Attaches to a client and runs every script marked "Run on attach". */
export function attach(pid: number) {
  const s = store();
  s.attachClient(pid);
  const client = store().clients.find((c) => c.pid === pid);
  if (s.settings.runAutoexec) {
    for (const f of s.files.filter((x) => x.autoexec)) runSource(f.name, f.content, [pid], " on attach");
  }
  if (client) notify("Client attached", `${client.displayName} is ready in ${client.game}`);
}

/** For the backend to call when a Sober instance dies. */
export function clientCrashed(pid: number) {
  const client = store().clients.find((c) => c.pid === pid);
  store().removeClient(pid);
  store().log("error", `Sober (PID ${pid}) stopped unexpectedly`, pid);
  notify("Client crashed", client ? `${client.displayName} in ${client.game}` : `PID ${pid}`);
}

// ----------------------------------------------------------------- files

export function save(id?: string) {
  const file = store().files.find((f) => f.id === (id ?? currentId()));
  if (!file) return;
  store().saveFile(file.id);
  toast(`Saved ${file.name}`);
}

export function clearEditor() {
  const id = currentId();
  if (id) store().setContent(id, "");
}

/** Closes a tab, asking first when it has unsaved changes. */
export function requestClose(id: string) {
  const s = store();
  const file = s.files.find((f) => f.id === id);
  if (!file || !isDirty(file)) return s.closeFile(id);
  s.setAsk({
    title: `Save changes to ${file.name}?`,
    body: "Your changes are lost if you close the tab without saving",
    actions: [
      { label: "Cancel" },
      {
        label: "Don't save",
        run: () => {
          // Drop the edits so the script reopens as it was last saved.
          store().setContent(id, file.saved);
          store().closeFile(id);
        },
      },
      {
        label: "Save",
        tone: "primary",
        run: () => {
          save(id);
          store().closeFile(id);
        },
      },
    ],
  });
}

export function deleteScript(id: string) {
  const removed = store().deleteFile(id);
  if (!removed) return;
  toast(`Deleted ${removed.name}`, {
    action: { label: "Undo", onClick: () => store().restoreFile(removed) },
  });
}

export function toggleSplit() {
  const s = store();
  if (s.splitId) return s.setSplit(null);
  // Open the next tab beside the current one, or the same script twice.
  const other = s.openIds.find((id) => id !== s.activeId) ?? s.activeId;
  if (other) s.setSplit(other);
}

export async function copy(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(label);
  } catch {
    toast("Clipboard is not available");
  }
}

const SCRIPT_FILE = /\.(lua|luau|txt)$/i;

/** Opens script files handed over by a file picker or dropped on the window. */
export async function importFiles(files: Iterable<File>) {
  let skipped = 0;
  for (const f of files) {
    if (SCRIPT_FILE.test(f.name)) store().importFile(f.name, await f.text());
    else skipped++;
  }
  if (skipped > 0) toast(`${plural(skipped, "file")} skipped: only .lua, .luau and .txt open here`);
}

export function openFromDisk() {
  const input = document.createElement("input");
  input.type = "file";
  input.multiple = true;
  input.accept = ".lua,.luau,.txt";
  input.onchange = () => input.files && importFiles(input.files);
  input.click();
}

/** Reads an image file and shrinks it so it fits in local storage. */
export function pickGlassImage() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/png,image/jpeg,image/webp";
  input.onchange = () => {
    const picked = input.files?.[0];
    if (!picked) return;
    const url = URL.createObjectURL(picked);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      if (!store().setGlassImage(canvas.toDataURL("image/jpeg", 0.82))) {
        toast("This image is too large to keep");
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast("Could not read this image");
    };
    img.src = url;
  };
  input.click();
}

/** Where an AI client reaches the built-in MCP server. Local only. */
export const mcpUrl = (port: number) => `http://127.0.0.1:${port}/mcp`;

/** The entry most MCP clients accept in their configuration file. */
export const mcpConfig = (port: number) =>
  JSON.stringify({ mcpServers: { symbiose: { type: "http", url: mcpUrl(port) } } }, null, 2);

// -------------------------------------------------------------- shortcuts

export const RUN: Record<ActionId, () => void> = {
  execute: () => execute(),
  stop: stopAll,
  save: () => save(),
  newScript: () => void store().newFile(),
  closeTab: () => {
    const id = store().activeId;
    if (id) requestClose(id);
  },
  format: () => store().runEditorCmd("format"),
  split: toggleSplit,
  toggleExplorer: () => store().setLayout({ explorerOpen: !store().layout.explorerOpen }),
  toggleConsole: () => store().setLayout({ consoleOpen: !store().layout.consoleOpen }),
};
