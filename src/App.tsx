import { Suspense, lazy, useEffect, useLayoutEffect, useState } from "react";
import { Toaster } from "sonner";
import { Console } from "./components/Console";
import { EditorPane } from "./components/EditorPane";
import { ArgsDialog } from "./components/EditorTools";
import { Explorer, ExplorerHandle } from "./components/Explorer";
import { Titlebar } from "./components/Titlebar";
import { ConfirmHost } from "./components/ui";
import { RUN, importFiles } from "./lib/actions";
import { ACTIONS, comboOf } from "./lib/shortcuts";
import { useStore } from "./lib/store";

// Loaded the first time their tab is opened.
const ScriptHubView = lazy(() => import("./components/ScriptHubView"));
const SettingsView = lazy(() => import("./components/SettingsView"));

/** Mirrors the appearance settings onto <html>, where the theme CSS reads them. */
function useAppearance() {
  const settings = useStore((s) => s.settings);
  const preview = useStore((s) => s.previewTheme);
  const image = useStore((s) => s.glassImage);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = preview ?? settings.theme;
    root.dataset.glassBlur = settings.glassBlur ? "on" : "off";
    root.dataset.glassSee = settings.glassSeeThrough ? "on" : "off";
    root.dataset.glassImage = image ? "on" : "off";
    root.style.setProperty("--glass-image", image ? `url("${image}")` : "none");
    root.style.setProperty("--glass-image-blur", `${settings.glassImageBlur}px`);
    root.style.setProperty("--glass-image-dim", String(settings.glassImageDim / 100));
    if (settings.accent) root.style.setProperty("--color-accent", settings.accent);
    else root.style.removeProperty("--color-accent");
  }, [settings, preview, image]);
}

/** The user's shortcuts, caught before the editor or the webview sees the key. */
function useShortcuts() {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      // The shortcut recorder in Settings reads keys itself.
      if (document.querySelector("[data-recording]")) return;
      const combo = comboOf(e);
      if (!combo) return;
      const keys = useStore.getState().settings.keys;
      const action = ACTIONS.find((a) => keys[a.id] === combo);
      if (!action) return;
      e.preventDefault();
      e.stopPropagation();
      RUN[action.id]();
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
}

/** Script files dropped on the window from the desktop open as tabs. */
function useFileDrop() {
  useEffect(() => {
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files") ?? false;
    function over(e: DragEvent) {
      if (hasFiles(e)) e.preventDefault();
    }
    function drop(e: DragEvent) {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer?.files.length) importFiles(e.dataTransfer.files);
    }
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
  }, []);
}

const SIZE_KEY = "symbiose.window";

/** Reopens the window at the size it was closed at. */
function useWindowSize() {
  useEffect(() => {
    if (!("__TAURI_INTERNALS__" in window)) return;
    let timer: ReturnType<typeof setTimeout>;
    let restored = false;

    (async () => {
      try {
        const saved = JSON.parse(localStorage.getItem(SIZE_KEY) ?? "null") as { w: number; h: number } | null;
        if (saved && saved.w >= 900 && saved.h >= 560 && (saved.w !== innerWidth || saved.h !== innerHeight)) {
          const { getCurrentWindow, LogicalSize } = await import("@tauri-apps/api/window");
          await getCurrentWindow().setSize(new LogicalSize(saved.w, saved.h));
        }
      } catch {}
      restored = true;
    })();

    function onResize() {
      if (!restored) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          localStorage.setItem(SIZE_KEY, JSON.stringify({ w: innerWidth, h: innerHeight }));
        } catch {}
      }, 400);
    }
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, []);
}

export function App() {
  const view = useStore((s) => s.view);
  const explorerOpen = useStore((s) => s.layout.explorerOpen);
  // The hub stays mounted once opened, so its list, scroll and selection survive tab switches.
  const [hubOpened, setHubOpened] = useState(false);
  if (view === "hub" && !hubOpened) setHubOpened(true);
  useAppearance();
  useShortcuts();
  useFileDrop();
  useWindowSize();

  return (
    <div className="flex h-full flex-col" onContextMenu={(e) => e.preventDefault()}>
      <Titlebar />
      <main className="flex min-h-0 flex-1 gap-2 p-3">
        {/* The editor view stays mounted so open tabs keep their state. */}
        <div className={view === "editor" ? "flex min-w-0 flex-1 gap-2" : "hidden"}>
          {explorerOpen && (
            <>
              <Explorer />
              <ExplorerHandle />
            </>
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <EditorPane />
            <Console />
          </div>
        </div>
        <Suspense fallback={null}>
          {hubOpened && (
            <div className={view === "hub" ? "flex min-w-0 flex-1" : "hidden"}>
              <ScriptHubView />
            </div>
          )}
          {view === "settings" && <SettingsView />}
        </Suspense>
      </main>
      <ConfirmHost />
      <ArgsDialog />
      <Toaster
        theme="dark"
        position="bottom-right"
        duration={2600}
        offset={16}
        toastOptions={{
          style: {
            background: "var(--color-pop)",
            border: "1px solid var(--color-line-strong)",
            color: "var(--color-fg)",
            borderRadius: "12px",
            padding: "12px",
            fontSize: "13px",
            fontFamily: "var(--font-sans)",
            boxShadow: "var(--shadow-pop)",
            width: "auto",
            minWidth: "160px",
          },
        }}
      />
    </div>
  );
}
