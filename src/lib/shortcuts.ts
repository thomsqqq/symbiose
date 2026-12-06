// Keyboard shortcuts the user can rebind in Settings.

export type ActionId =
  | "execute"
  | "stop"
  | "save"
  | "newScript"
  | "closeTab"
  | "format"
  | "split"
  | "toggleExplorer"
  | "toggleConsole";

export const ACTIONS: { id: ActionId; label: string; keys: string }[] = [
  { id: "execute", label: "Execute", keys: "Ctrl+Enter" },
  { id: "stop", label: "Stop all scripts", keys: "Ctrl+Shift+X" },
  { id: "save", label: "Save", keys: "Ctrl+S" },
  { id: "newScript", label: "New script", keys: "Ctrl+N" },
  { id: "closeTab", label: "Close tab", keys: "Ctrl+W" },
  { id: "format", label: "Format script", keys: "Alt+Shift+F" },
  { id: "split", label: "Split editor", keys: "Ctrl+\\" },
  { id: "toggleExplorer", label: "Show or hide Explorer", keys: "Ctrl+B" },
  { id: "toggleConsole", label: "Show or hide Console", keys: "Ctrl+J" },
];

export const DEFAULT_KEYS = Object.fromEntries(ACTIONS.map((a) => [a.id, a.keys])) as Record<ActionId, string>;

const MODIFIERS = new Set(["Control", "Shift", "Alt", "Meta"]);

/** "Ctrl+Shift+X" for a key press, or null while only modifiers are held. */
export function comboOf(e: KeyboardEvent): string | null {
  if (MODIFIERS.has(e.key)) return null;
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  // Use the physical key for letters and digits so Shift does not change the name.
  const code = e.code;
  let key = e.key;
  if (/^Key[A-Z]$/.test(code)) key = code.slice(3);
  else if (/^Digit\d$/.test(code)) key = code.slice(5);
  else if (key === " ") key = "Space";
  else if (key.length === 1) key = key.toUpperCase();
  parts.push(key);
  return parts.join("+");
}
