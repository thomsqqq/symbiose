import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { clsx } from "clsx";
import { Popover } from "@base-ui/react/popover";
import { Check, ChevronDown } from "lucide-react";
import { copy, mcpConfig, mcpUrl, pickGlassImage } from "../lib/actions";
import { ACTIONS, DEFAULT_KEYS, comboOf, type ActionId } from "../lib/shortcuts";
import { THEMES, useStore } from "../lib/store";
import { MENU, Slider, SnapButton, Switch, segment, useSnap } from "./ui";

const SIZES = [12, 13, 14, 15];
const ACCENTS = ["#4c8dff", "#9a7bff", "#e8557f", "#e5595e", "#d9902a", "#2fb87c", "#22b8cf"];

function Row({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-6 border-b border-line py-2 last:border-b-0">
      <div className="min-w-0">
        <p className="text-[13px] font-medium">{title}</p>
        <p className="text-[12px] text-fg-3">{hint}</p>
      </div>
      {children}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-1 text-[12px] font-medium text-fg-3">{title}</h2>
      {children}
    </div>
  );
}

function ThemePicker() {
  const theme = useStore((s) => s.settings.theme);
  const set = useStore((s) => s.setSetting);
  const preview = useStore((s) => s.setPreviewTheme);
  const trigger = useSnap<HTMLButtonElement>();

  return (
    <Popover.Root onOpenChange={(open) => !open && preview(null)}>
      <Popover.Trigger
        ref={trigger}
        className="press flex h-8 shrink-0 items-center justify-between gap-2 rounded-lg bg-raised pr-2 pl-3 text-[13px] font-medium text-fg hover:bg-raised-2 data-[popup-open]:bg-raised-2"
      >
        Themes
        <ChevronDown size={12} strokeWidth={2} className="text-fg-3" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={6} className="z-40">
          {/* Hovering a theme applies it for as long as the pointer stays on it. */}
          <Popover.Popup className={clsx(MENU, "w-52")} onMouseLeave={() => preview(null)}>
            {THEMES.map((t) => (
              <Popover.Close
                key={t.id}
                onMouseEnter={() => preview(t.id)}
                onFocus={() => preview(t.id)}
                onClick={() => set("theme", t.id)}
                className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[13px] font-medium text-fg-2 transition-colors duration-100 hover:bg-raised hover:text-fg"
              >
                <span
                  className="flex h-5 w-8 shrink-0 items-end overflow-hidden rounded-sm border border-line-strong p-0.5"
                  style={{ background: t.swatch[0] }}
                >
                  <span className="mr-auto h-full w-3 rounded-[2px]" style={{ background: t.swatch[1] }} />
                  <span className="size-1.5 rounded-full" style={{ background: t.swatch[2] }} />
                </span>
                <span className="flex-1">{t.name}</span>
                {theme === t.id && <Check size={12} strokeWidth={2.25} className="text-fg" />}
              </Popover.Close>
            ))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function AccentPicker() {
  const accent = useStore((s) => s.settings.accent);
  const set = useStore((s) => s.setSetting);
  const custom = accent !== null && !ACCENTS.includes(accent);

  return (
    <div className="flex shrink-0 items-center gap-2">
      <SnapButton
        onClick={() => set("accent", null)}
        aria-pressed={accent === null}
        className={clsx(
          "h-7 rounded-md px-2 text-[13px] font-medium transition-colors duration-100",
          accent === null ? "bg-raised-2 text-fg" : "text-fg-3 hover:bg-raised hover:text-fg-2",
        )}
      >
        Theme
      </SnapButton>
      {ACCENTS.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={`Accent ${color}`}
          aria-pressed={accent === color}
          onClick={() => set("accent", color)}
          className="grid size-5 place-items-center rounded-full"
          style={{ background: color }}
        >
          {accent === color && <Check size={12} strokeWidth={3} className="text-white" />}
        </button>
      ))}
      {/* A native colour well: opens the system picker on every platform. */}
      <label
        title="Custom colour"
        className={clsx(
          "relative grid size-5 place-items-center overflow-hidden rounded-full border border-line-strong",
          !custom && "bg-raised-2",
        )}
        style={custom ? { background: accent! } : undefined}
      >
        {custom ? <Check size={12} strokeWidth={3} className="text-white" /> : <span className="text-[12px] leading-none text-fg-2">+</span>}
        <input
          type="color"
          value={accent ?? "#4c8dff"}
          onChange={(e) => set("accent", e.target.value)}
          className="absolute inset-0 cursor-default opacity-0"
        />
      </label>
    </div>
  );
}

/** The address is text-sized, so it is snapped to whole pixels like the buttons. */
function Address({ url }: { url: string }) {
  const ref = useSnap<HTMLSpanElement>(url);
  return (
    <span ref={ref} className="selectable inline-block font-mono text-[12px] whitespace-nowrap text-fg-2">
      {url}
    </span>
  );
}

function Key({ name }: { name: string }) {
  const ref = useSnap<HTMLElement>(name);
  return (
    <kbd ref={ref} className="rounded-sm bg-raised-2 px-1.5 text-center font-mono text-[12px] leading-5 text-fg-2">
      {name}
    </kbd>
  );
}

/** Shows a shortcut as keycaps; click it, then press the new keys. */
function KeyRecorder({ action }: { action: ActionId }) {
  const keys = useStore((s) => s.settings.keys);
  const set = useStore((s) => s.setSetting);
  const [recording, setRecording] = useState(false);
  const combo = keys[action];

  useEffect(() => {
    if (!recording) return;
    function onKey(e: KeyboardEvent) {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") return setRecording(false);
      const next = comboOf(e);
      if (!next) return;
      // A combination belongs to one action: taking it frees it from the other.
      const updated = { ...keys, [action]: next };
      for (const a of ACTIONS) if (a.id !== action && updated[a.id] === next) updated[a.id] = "";
      set("keys", updated);
      setRecording(false);
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [recording, keys, action, set]);

  return (
    <button
      type="button"
      data-recording={recording || undefined}
      onClick={() => setRecording(!recording)}
      onBlur={() => setRecording(false)}
      className={clsx(
        "flex h-8 min-w-24 shrink-0 items-center justify-end gap-1 rounded-lg px-2 transition-colors duration-100",
        recording ? "bg-raised shadow-[inset_0_0_0_1px_var(--color-line-strong)]" : "hover:bg-raised",
      )}
    >
      {recording ? (
        <span className="text-[12px] text-fg-2">Press keys</span>
      ) : combo ? (
        combo.split("+").map((k) => <Key key={k} name={k} />)
      ) : (
        <span className="text-[12px] text-fg-3">Not set</span>
      )}
    </button>
  );
}

export default function SettingsView() {
  const settings = useStore((s) => s.settings);
  const set = useStore((s) => s.setSetting);
  const glassImage = useStore((s) => s.glassImage);
  const setGlassImage = useStore((s) => s.setGlassImage);
  const glass = settings.theme === "glass";

  return (
    <section className="min-w-0 flex-1 overflow-y-auto rounded-xl border border-line bg-panel">
      <div className="mx-auto flex max-w-[560px] flex-col gap-8 px-4 py-6">
        <Group title="Appearance">
          <Row title="Theme" hint={THEMES.find((t) => t.id === settings.theme)?.name ?? "Default"}>
            <ThemePicker />
          </Row>
          <Row title="Accent colour" hint="Selection, checkboxes, active file">
            <AccentPicker />
          </Row>
        </Group>

        {glass && (
          <Group title="Glass">
            <Row title="Blur behind panels" hint="Softer look, but the costliest effect in the app">
              <Switch checked={settings.glassBlur} onChange={(v) => set("glassBlur", v)} label="Blur behind panels" />
            </Row>
            <Row title="See-through window" hint="Shows the desktop behind the app; needs a compositor on Linux">
              <Switch
                checked={settings.glassSeeThrough}
                onChange={(v) => set("glassSeeThrough", v)}
                label="See-through window"
              />
            </Row>
            <Row title="Background image" hint={glassImage ? "Your image is shown behind the panels" : "Use a picture of your own as the backdrop"}>
              <div className="flex shrink-0 gap-2">
                {glassImage && (
                  <SnapButton
                    onClick={() => setGlassImage(null)}
                    className="press h-8 rounded-lg px-3 text-[13px] font-medium text-fg-2 hover:bg-raised hover:text-fg"
                  >
                    Remove
                  </SnapButton>
                )}
                <SnapButton
                  snap={glassImage !== null}
                  onClick={pickGlassImage}
                  className="press h-8 rounded-lg bg-raised px-3 text-[13px] font-medium text-fg hover:bg-raised-2"
                >
                  {glassImage ? "Change" : "Choose image"}
                </SnapButton>
              </div>
            </Row>
            {glassImage && (
              <>
                <Row title="Image blur" hint={`${settings.glassImageBlur} px`}>
                  <Slider value={settings.glassImageBlur} min={0} max={40} onChange={(v) => set("glassImageBlur", v)} label="Image blur" />
                </Row>
                <Row title="Image dimming" hint={`${settings.glassImageDim}%`}>
                  <Slider value={settings.glassImageDim} min={0} max={90} onChange={(v) => set("glassImageDim", v)} label="Image dimming" />
                </Row>
              </>
            )}
          </Group>
        )}

        <Group title="Execution">
          <Row title="Attach automatically" hint="Attach as soon as a Sober instance starts">
            <Switch checked={settings.autoAttach} onChange={(v) => set("autoAttach", v)} label="Attach automatically" />
          </Row>
          <Row title="Run scripts on attach" hint="Scripts marked Run on attach start on every new client">
            <Switch checked={settings.runAutoexec} onChange={(v) => set("runAutoexec", v)} label="Run scripts on attach" />
          </Row>
          <Row title="Confirm Kill all" hint="Ask before closing every running Sober instance">
            <Switch checked={settings.confirmKill} onChange={(v) => set("confirmKill", v)} label="Confirm Kill all" />
          </Row>
          <Row title="Notifications" hint="When a client attaches or crashes while the window is in the background">
            <Switch checked={settings.notifications} onChange={(v) => set("notifications", v)} label="Notifications" />
          </Row>
        </Group>

        <Group title="AI connector">
          <Row title="MCP server" hint="Lets your AI client read the console and run scripts through Symbiose">
            <Switch checked={settings.mcpEnabled} onChange={(v) => set("mcpEnabled", v)} label="MCP server" />
          </Row>
          {settings.mcpEnabled && (
            <>
              <Row title="Address" hint="Local only, not reachable from the network">
                <div className="flex shrink-0 items-center gap-1 rounded-lg bg-raised py-0.5 pr-0.5 pl-2.5">
                  <Address url={mcpUrl(settings.mcpPort)} />
                  <SnapButton
                    onClick={() => copy(mcpUrl(settings.mcpPort), "Address copied")}
                    className="press h-7 rounded-md px-2 text-[13px] font-medium text-fg hover:bg-raised-2"
                  >
                    Copy
                  </SnapButton>
                </div>
              </Row>
              <Row title="Port" hint="Change it if another program already uses this one">
                <input
                  type="number"
                  min={1024}
                  max={65535}
                  value={settings.mcpPort}
                  onChange={(e) => {
                    const port = Math.round(Number(e.target.value));
                    if (port >= 1024 && port <= 65535) set("mcpPort", port);
                  }}
                  aria-label="MCP port"
                  className="h-8 w-24 shrink-0 rounded-lg bg-raised px-2.5 text-right font-mono text-[12px] text-fg tabular-nums focus:shadow-[inset_0_0_0_1px_var(--color-line-strong)]"
                />
              </Row>
              <Row title="Client setup" hint="For the MCP settings of your AI client">
                <SnapButton
                  onClick={() => copy(mcpConfig(settings.mcpPort), "Configuration copied")}
                  className="press h-8 shrink-0 rounded-lg bg-raised px-3 text-[13px] font-medium text-fg hover:bg-raised-2"
                >
                  Copy configuration
                </SnapButton>
              </Row>
              <Row title="Status" hint="Starts with the executor backend, not connected yet">
                <span className="flex shrink-0 items-center gap-2 text-[13px] text-fg-2">
                  <span className="size-1.5 rounded-full bg-fg-3" />
                  <span className="w-12">Offline</span>
                </span>
              </Row>
            </>
          )}
        </Group>

        <Group title="Editor">
          <Row title="Font size" hint="Applies to the code editor only">
            <div className="flex shrink-0 gap-0.5 rounded-lg bg-raised p-0.5">
              {SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={settings.fontSize === size}
                  onClick={() => set("fontSize", size)}
                  className={clsx(segment(settings.fontSize === size), "w-9 tabular-nums")}
                >
                  {size}
                </button>
              ))}
            </div>
          </Row>
          <Row title="Word wrap" hint="Wrap long lines instead of scrolling sideways">
            <Switch checked={settings.wordWrap} onChange={(v) => set("wordWrap", v)} label="Word wrap" />
          </Row>
          <Row title="Minimap" hint="A small overview of the script beside the editor">
            <Switch checked={settings.minimap} onChange={(v) => set("minimap", v)} label="Minimap" />
          </Row>
        </Group>

        <Group title="Shortcuts">
          {ACTIONS.map((a) => (
            <div key={a.id} className="flex h-[41px] items-center justify-between gap-6 border-b border-line">
              <span className="text-[13px] font-medium">{a.label}</span>
              <KeyRecorder action={a.id} />
            </div>
          ))}
          <div className="flex h-10 items-center justify-between gap-6">
            <span className="text-[12px] text-fg-3">Click a shortcut, then press the new keys</span>
            <SnapButton
              onClick={() => set("keys", DEFAULT_KEYS)}
              className="press h-7 rounded-md px-2 text-[13px] font-medium text-fg-2 hover:bg-raised hover:text-fg"
            >
              Reset all
            </SnapButton>
          </div>
        </Group>
      </div>
    </section>
  );
}
