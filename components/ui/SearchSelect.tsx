"use client";

import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, Search } from "lucide-react";

/*
  Drop-in replacement for <select> with a search box.
  Same props as a native select (value / defaultValue, onChange with e.target.value, <option> children,
  className, aria-label, disabled), so a dashboard only swaps the tag name.
  Keyboard: type to search, ↑/↓ to move, Enter to pick, Esc to close.
*/

type Opt = { value: string; label: string; disabled?: boolean };

type Props = {
  value?: string | number | readonly string[];
  defaultValue?: string | number | readonly string[];
  clearValue?: string;
  onChange?: (e: ChangeEvent<HTMLSelectElement>) => void;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  disabled?: boolean;
  id?: string;
  name?: string;
  title?: string;
  "aria-label"?: string;
};

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

function collectOptions(children: ReactNode, out: Opt[] = []): Opt[] {
  Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: unknown; children?: ReactNode; disabled?: boolean }>(child)) return;
    if (child.type === "option") {
      const label = textOf(child.props.children);
      const value = child.props.value !== undefined ? String(child.props.value) : label;
      out.push({ value, label, disabled: child.props.disabled });
    } else if (child.props.children) {
      collectOptions(child.props.children, out); // <optgroup> or fragments
    }
  });
  return out;
}

export default function SearchSelect({
  value, defaultValue, clearValue, onChange, children, className = "select", style, disabled, id, name, title,
  "aria-label": ariaLabel,
}: Props) {
  const options = useMemo(() => collectOptions(children), [children]);
  const controlled = value !== undefined;
  const [inner, setInner] = useState(String(defaultValue ?? options[0]?.value ?? ""));
  const current = controlled ? String(value) : inner;

  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();

  const selected = options.find((o) => o.value === current) ?? options[0];
  const effectiveCurrent = selected?.value ?? current;
  const clearVal =
    clearValue !== undefined
      ? clearValue
      : options[0] &&
          !options[0].disabled &&
          (options[0].value === "" || options[0].value === "all")
        ? options[0].value
        : undefined;
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? options.filter((o) => o.label.toLowerCase().includes(t)) : options;
  }, [options, q]);

  // close on outside click (the list lives in a portal, so check both)
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!wrap.current?.contains(t) && !pop.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // The list is rendered in document.body (portal) with fixed position, so cards, charts and
  // overflow:hidden containers can never cover it. Re-measure on scroll / resize.
  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const r = btn.current?.getBoundingClientRect();
      if (!r) return;
      const up = window.innerHeight - r.bottom < 340 && r.top > 340;
      const width = Math.min(Math.max(r.width, 260), 360, window.innerWidth - 32);
      const left = Math.max(16, Math.min(r.left, window.innerWidth - width - 16));
      setPos({ top: up ? r.top - 6 : r.bottom + 6, left, width, up });
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open]);

  // focus search and highlight the current option when opening
  useEffect(() => {
    if (!open) return;
    setQ("");
    setHi(Math.max(0, options.findIndex((o) => o.value === effectiveCurrent)));
    requestAnimationFrame(() => input.current?.focus());
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // keep the highlighted row visible
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${hi}"]`)?.scrollIntoView({ block: "nearest" });
  }, [hi, open]);

  function pick(o: Opt) {
    if (o.disabled) return;
    const isAlreadySelected = o.value === effectiveCurrent;
    const nextVal =
      isAlreadySelected && clearVal !== undefined && o.value !== clearVal
        ? clearVal
        : o.value;
    if (!controlled) setInner(nextVal);
    setOpen(false);
    if (nextVal !== current) {
      const target = { value: nextVal, name: name ?? "" } as unknown as HTMLSelectElement;
      onChange?.({ target, currentTarget: target } as unknown as ChangeEvent<HTMLSelectElement>);
    }
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(shown.length - 1, h + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); if (shown[hi]) pick(shown[hi]); }
    else if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
  }

  return (
    <div className="ss" ref={wrap}>
      <button
        ref={btn}
        type="button"
        id={id}
        title={title ?? selected?.label}
        className={`${className} ss-trigger`}
        style={style}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) { e.preventDefault(); setOpen(true); }
        }}
      >
        <span className="ss-value">{selected?.label ?? ""}</span>
      </button>
      {name && <input type="hidden" name={name} value={current} />}

      {open && pos && createPortal(
        <div
          ref={pop}
          className="ss-pop"
          onKeyDown={onKey}
          style={{ top: pos.top, left: pos.left, width: pos.width, transform: pos.up ? "translateY(-100%)" : undefined }}
        >
          <div className="ss-search">
            <Search size={14} aria-hidden />
            <input
              ref={input}
              autoFocus
              value={q}
              onChange={(e) => { setQ(e.target.value); setHi(0); }}
              placeholder="Search…"
              aria-label={`Search ${ariaLabel ?? "options"}`}
              aria-controls={listId}
              aria-activedescendant={shown[hi] ? `${listId}-${hi}` : undefined}
            />
          </div>
          <ul className="ss-list" role="listbox" id={listId} ref={list} aria-label={ariaLabel}>
            {shown.length === 0 && <li className="ss-empty">No match</li>}
            {shown.map((o, i) => (
              <li
                key={`${o.value}-${i}`}
                id={`${listId}-${i}`}
                data-i={i}
                role="option"
                aria-selected={o.value === effectiveCurrent}
                aria-disabled={o.disabled}
                className={`ss-opt${i === hi ? " hi" : ""}${o.value === effectiveCurrent ? " sel" : ""}${o.disabled ? " dis" : ""}`}
                onMouseEnter={() => setHi(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o)}
              >
                <span>{o.label}</span>
                {o.value === effectiveCurrent && <Check size={14} aria-hidden />}
              </li>
            ))}
          </ul>
        </div>,
        document.body,
      )}
    </div>
  );
}
