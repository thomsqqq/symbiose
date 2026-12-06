import { clsx } from "clsx";
import { Minus, Square, X } from "lucide-react";
import { useStore, type View } from "../lib/store";
import { segment } from "./ui";

const NAV: { id: View; label: string }[] = [
  { id: "editor", label: "Editor" },
  { id: "hub", label: "Script Hub" },
  { id: "settings", label: "Settings" },
];

// Window controls go through Tauri; in a plain browser they do nothing.
async function win(action: "minimize" | "toggleMaximize" | "close") {
  if (!("__TAURI_INTERNALS__" in window)) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  await getCurrentWindow()[action]();
}

function Mark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <circle cx="6.75" cy="9" r="4.75" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="11.25" cy="9" r="4.75" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function Titlebar() {
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);

  return (
    <header
      data-tauri-drag-region
      className="box-content grid h-12 shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b border-line bg-bar px-3"
    >
      <div data-tauri-drag-region className="flex items-center gap-2">
        <span className="pointer-events-none text-fg">
          <Mark />
        </span>
        <span className="pointer-events-none text-[14px] font-semibold text-fg">Symbiose</span>
      </div>

      <nav className="flex gap-0.5 rounded-lg border border-line bg-panel p-0.5">
        {NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={view === item.id ? "page" : undefined}
            onClick={() => setView(item.id)}
            className={clsx(segment(view === item.id), "w-[88px]")}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div data-tauri-drag-region className="flex items-center justify-end">
        <button
          type="button"
          aria-label="Minimize"
          onClick={() => win("minimize")}
          className="grid h-7 w-9 place-items-center rounded-md text-fg-3 transition-colors duration-100 hover:bg-raised hover:text-fg"
        >
          <Minus size={14} strokeWidth={1.5} />
        </button>
        <button
          type="button"
          aria-label="Maximize"
          onClick={() => win("toggleMaximize")}
          className="grid h-7 w-9 place-items-center rounded-md text-fg-3 transition-colors duration-100 hover:bg-raised hover:text-fg"
        >
          <Square size={11} strokeWidth={1.5} />
        </button>
        <button
          type="button"
          aria-label="Close"
          onClick={() => win("close")}
          className="grid h-7 w-9 place-items-center rounded-md text-fg-3 transition-colors duration-100 hover:bg-err/15 hover:text-err"
        >
          <X size={14} strokeWidth={1.5} />
        </button>
      </div>
    </header>
  );
}
