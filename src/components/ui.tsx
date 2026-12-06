import { useLayoutEffect, useRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { clsx } from "clsx";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { Slider as BaseSlider } from "@base-ui/react/slider";
import { Switch as BaseSwitch } from "@base-ui/react/switch";
import { Check } from "lucide-react";
import { useStore } from "../lib/store";

/**
 * Text gives elements fractional widths, which puts the next edge on a half
 * pixel and blurs its border. This snaps an element to a whole, even width
 * (even so that centring it also lands on a whole pixel).
 */
export function useSnap<T extends HTMLElement>(dep?: unknown) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let alive = true;
    const fit = () => {
      if (!alive) return;
      el.style.width = "";
      // Computed width, not the bounding box: popovers scale while they open.
      const width = parseFloat(getComputedStyle(el).width);
      if (width > 0) el.style.width = `${Math.ceil(width / 2) * 2}px`;
    };
    fit();
    document.fonts.ready.then(fit);
    // Mounted while hidden (inactive view): measure once it becomes visible.
    const seen = new ResizeObserver(() => {
      if (!el.style.width) fit();
    });
    seen.observe(el);
    return () => {
      alive = false;
      seen.disconnect();
    };
  }, [dep]);
  return ref;
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  children: ReactNode;
}

/** 28px square icon button; `label` is both tooltip and accessible name. */
export function IconButton({ label, className, children, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={clsx(
        "press grid size-7 shrink-0 place-items-center rounded-md text-fg-3 hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-40",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

interface ToolButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: ReactNode;
  children: ReactNode;
}

/** Toolbar button: icon and label, no fill until hovered. */
export function ToolButton({ icon, className, children, ...rest }: ToolButtonProps) {
  const ref = useSnap<HTMLButtonElement>();
  return (
    <button
      ref={ref}
      type="button"
      className={clsx(
        "press flex h-7 items-center justify-center gap-1.5 rounded-md px-2 text-[13px] font-medium whitespace-nowrap text-fg-2 hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-40",
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

/** A plain button whose width is snapped to whole pixels; see useSnap. */
export function SnapButton({ snap, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { snap?: unknown }) {
  const ref = useSnap<HTMLButtonElement>(snap);
  return <button ref={ref} type="button" {...rest} className={clsx("whitespace-nowrap", rest.className)} />;
}

/** Shared look of a segment inside a segmented control. */
export function segment(active: boolean) {
  return clsx(
    "h-7 rounded-md text-[13px] font-medium transition-colors duration-100",
    active ? "bg-raised-2 text-fg shadow-seg" : "text-fg-3 hover:text-fg-2",
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange(next: boolean): void;
  label: string;
}) {
  return (
    <BaseCheckbox.Root
      checked={checked}
      onCheckedChange={onChange}
      aria-label={label}
      className="grid size-4 shrink-0 place-items-center rounded-sm border border-line-strong bg-raised transition-colors duration-100 data-[checked]:border-accent data-[checked]:bg-accent"
    >
      <BaseCheckbox.Indicator className="text-white">
        <Check size={11} strokeWidth={3} />
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange(next: boolean): void;
  label: string;
}) {
  return (
    <BaseSwitch.Root
      checked={checked}
      onCheckedChange={onChange}
      aria-label={label}
      className="relative h-5 w-9 shrink-0 rounded-full bg-raised-2 transition-colors duration-150 data-[checked]:bg-accent"
    >
      <BaseSwitch.Thumb className="absolute top-0.5 left-0.5 size-4 rounded-full bg-fg-2 transition-transform duration-150 ease-out data-[checked]:translate-x-4 data-[checked]:bg-white" />
    </BaseSwitch.Root>
  );
}

export function Slider({
  value,
  onChange,
  min,
  max,
  label,
}: {
  value: number;
  onChange(next: number): void;
  min: number;
  max: number;
  label: string;
}) {
  return (
    <BaseSlider.Root
      value={value}
      min={min}
      max={max}
      onValueChange={(v) => onChange(Array.isArray(v) ? v[0] : v)}
      aria-label={label}
      className="w-40"
    >
      <BaseSlider.Control className="flex h-5 w-full items-center">
        <BaseSlider.Track className="h-1 w-full rounded-full bg-raised-2">
          <BaseSlider.Indicator className="rounded-full bg-accent" />
          <BaseSlider.Thumb className="size-3.5 rounded-full bg-fg outline-offset-2" />
        </BaseSlider.Track>
      </BaseSlider.Control>
    </BaseSlider.Root>
  );
}

/** The one confirmation dialog of the app, driven by `store.ask`. */
export function ConfirmHost() {
  const ask = useStore((s) => s.ask);
  const setAsk = useStore((s) => s.setAsk);
  // Keep the last question on screen while the dialog animates out.
  const last = useRef(ask);
  if (ask) last.current = ask;
  const shown = ask ?? last.current;

  return (
    <AlertDialog.Root open={ask !== null} onOpenChange={(open) => !open && setAsk(null)}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="backdrop fixed inset-0 z-50 bg-black/50" />
        <AlertDialog.Popup className="dialog fixed top-1/2 left-1/2 z-50 w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-line-strong bg-pop p-4 shadow-pop outline-none">
          <AlertDialog.Title className="text-[13px] font-semibold">{shown?.title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-1 text-[13px] text-fg-2">{shown?.body}</AlertDialog.Description>
          <div className="mt-4 flex justify-end gap-2">
            {shown?.actions.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => {
                  setAsk(null);
                  a.run?.();
                }}
                className={clsx(
                  "press h-8 rounded-lg px-3 text-[13px] font-medium",
                  a.tone === "primary" && "bg-fg text-ground hover:opacity-90",
                  a.tone === "danger" && "bg-err/15 text-err hover:bg-err/25",
                  !a.tone && "bg-raised text-fg hover:bg-raised-2",
                )}
              >
                {a.label}
              </button>
            ))}
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

/** Shared classes for menus and their items. */
export const MENU = "pop min-w-40 rounded-xl border border-line-strong bg-pop p-1 shadow-pop outline-none";
export const MENU_ITEM =
  "flex h-8 items-center justify-between gap-4 rounded-lg px-2 text-[13px] text-fg-2 outline-none data-[highlighted]:bg-raised data-[highlighted]:text-fg data-[disabled]:opacity-40";
