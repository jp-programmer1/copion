"use client";
// Patio UI · hojas, confirmaciones y avisos. Usan <dialog>: el foco, Escape y el fondo inerte los resuelve el navegador.
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button, Icon, IconButton, cx } from "./base";

let locks = 0;
function lock() {
  if (locks++ === 0) document.documentElement.style.overflow = "hidden";
  return () => { if (--locks === 0) document.documentElement.style.overflow = ""; };
}

type SheetProps = {
  open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode;
  /** modal: hoja en celular y caja en escritorio. panel: costado en escritorio, pantalla completa en celular. */
  kind?: "modal" | "panel"; size?: "sm" | "md" | "lg" | "xl";
  /** Pantalla completa en celular, para formularios largos. */
  full?: boolean;
  /** No se cierra tocando afuera (hay cambios sin guardar). Escape sí llama a onClose. */
  stay?: boolean; hideTitle?: boolean; className?: string;
};

/** Al abrir enfoca lo que tenga data-autofocus; si no hay, la hoja misma, así el teclado del celular no salta. */
export function Sheet({ open, onClose, title, children, footer, kind = "modal", size = "md", full, stay, hideTitle, className }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [mounted, setMounted] = useState(open);
  const outside = useRef(false);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    const d = ref.current;
    if (!d || !mounted) return;
    if (open) {
      d.removeAttribute("data-closing");
      if (!d.open) { d.showModal(); (d.querySelector<HTMLElement>("[data-autofocus]") ?? d).focus({ preventScroll: true }); }
      return lock();
    }
    let done = false;
    const end = () => { if (done) return; done = true; d.removeAttribute("data-closing"); d.close(); setMounted(false); };
    const onEnd = (e: AnimationEvent) => { if (e.target === d) end(); };
    d.setAttribute("data-closing", "");
    d.addEventListener("animationend", onEnd);
    const t = setTimeout(end, 400);
    return () => { clearTimeout(t); d.removeEventListener("animationend", onEnd); };
  }, [open, mounted]);

  if (!mounted) return null;
  const isOut = (e: { clientX: number; clientY: number; target: EventTarget }) => {
    if (e.target !== ref.current) return false;
    const r = ref.current!.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  return (
    <dialog
      ref={ref} tabIndex={-1} aria-labelledby={id}
      className={cx(kind === "panel" ? "pui-panel" : "pui-modal", kind === "modal" && size !== "md" && `pui-modal--${size}`, full && "pui-modal--full", className)}
      onCancel={(e) => { if (e.target !== ref.current) return; e.preventDefault(); close.current(); }}
      onClose={(e) => { if (e.target === ref.current && open) close.current(); }}
      onPointerDown={(e) => { outside.current = isOut(e); }}
      onClick={(e) => { if (!stay && outside.current && isOut(e)) close.current(); outside.current = false; }}
    >
      {kind === "modal" && <div className="pui-modal__grip" aria-hidden />}
      <header className="pui-modal__head">
        <h2 className={cx("pui-modal__title", hideTitle && "pui-sr")} id={id}>{title}</h2>
        <IconButton label="Cerrar" variant="neutral" onClick={() => close.current()} style={{ marginInlineStart: "auto" }}><Icon d="M18 6 6 18M6 6l12 12" /></IconButton>
      </header>
      <div className="pui-modal__body">{children}</div>
      {footer && <footer className="pui-modal__foot">{footer}</footer>}
    </dialog>
  );
}

/** Pregunta corta antes de algo que no se puede deshacer. Si se puede deshacer, no preguntes: hacelo y usá toast. */
export function Confirm({ open, onClose, onConfirm, title, children, confirmLabel, cancelLabel = "Cancelar", danger, busy }: { open: boolean; onClose: () => void; onConfirm: () => void; title: ReactNode; children?: ReactNode; confirmLabel: string; cancelLabel?: string; danger?: boolean; busy?: boolean }) {
  return (
    <Sheet open={open} onClose={onClose} title={title} size="sm" stay={busy} footer={<><Button variant="outline" onClick={onClose} data-autofocus>{cancelLabel}</Button><Button variant={danger ? "danger" : "primary"} busy={busy} onClick={onConfirm}>{confirmLabel}</Button></>}>
      <div className="pui-muted">{children}</div>
    </Sheet>
  );
}

/* ---------- Avisos ---------- */
export type ToastOptions = { tone?: "ok" | "danger"; action?: string; onAction?: () => void; ms?: number };
type Item = ToastOptions & { id: number; text: string; closing?: boolean };
let items: Item[] = [];
let seq = 0;
const subs = new Set<() => void>();
const NONE: Item[] = [];
const set = (next: Item[]) => { items = next; subs.forEach((f) => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function dismissToast(id: number) {
  if (!items.some((t) => t.id === id && !t.closing)) return;
  set(items.map((t) => (t.id === id ? { ...t, closing: true } : t)));
  setTimeout(() => set(items.filter((t) => t.id !== id)), 200);
}
/** toast("Tarea borrada", { action: "Deshacer", onAction: restaurar }) */
export function toast(text: string, o: ToastOptions = {}) {
  const id = ++seq;
  set([...items.filter((t) => !t.closing).slice(-2), { ...o, id, text }]);
  return id;
}

function ToastItem({ t }: { t: Item }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ms = t.ms ?? (t.action ? 7000 : 4000);
  const stop = useCallback(() => clearTimeout(timer.current), []);
  const start = useCallback(() => { clearTimeout(timer.current); timer.current = setTimeout(() => dismissToast(t.id), ms); }, [t.id, ms]);
  useEffect(() => { start(); return stop; }, [start, stop]);
  return (
    <li role={t.tone === "danger" ? "alert" : "status"} data-closing={t.closing || undefined} className={cx("pui-toast", t.tone === "danger" && "pui-toast--danger")} onPointerEnter={stop} onPointerLeave={start} onFocus={stop} onBlur={start}>
      {t.tone && <Icon circle d={t.tone === "ok" ? "m8 12.5 2.7 2.7L16 9.5" : "M12 8v5M12 16h.01"} />}
      <span className="pui-toast__text">{t.text}</span>
      {t.action && <button type="button" className="pui-toast__action" onClick={() => { dismissToast(t.id); t.onAction?.(); }}>{t.action}</button>}
    </li>
  );
}
/** Uno solo, en el layout. Es un popover manual: se ve aun con una hoja abierta. */
export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => items, () => NONE);
  const ref = useRef<HTMLOListElement>(null);
  const last = list.at(-1)?.id;
  useEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return;
    if (el.matches(":popover-open")) el.hidePopover();
    if (last) el.showPopover();
  }, [last]);
  return <ol ref={ref} popover="manual" className="pui-toaster" aria-label="Avisos">{list.map((t) => <ToastItem key={t.id} t={t} />)}</ol>;
}
