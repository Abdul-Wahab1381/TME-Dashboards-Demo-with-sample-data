"use client";

import { useCallback, useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { THEME_MODE_STORAGE_KEY, type ThemeMode } from "@/lib/themes";

const SYNC_EVENT = "mmt-theme-sync";

/* Single clean Day / Night toggle. */
export default function ThemeToggle({ id }: { id?: string; compact?: boolean; showLogout?: boolean }) {
  const [mode, setMode] = useState<ThemeMode>("light");
  const [mounted, setMounted] = useState(false);

  const read = useCallback(() => {
    if (typeof window === "undefined") return;
    const root = document.documentElement;
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(THEME_MODE_STORAGE_KEY);
    } catch {
      stored = null;
    }
    const resolved: ThemeMode = stored === "dark" ? "dark" : "light";
    root.dataset.theme = resolved;
    root.dataset.accent = "mmt";
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute("content", resolved);
    setMode(resolved);
  }, []);

  useEffect(() => {
    setMounted(true);
    read();
    window.addEventListener(SYNC_EVENT, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(SYNC_EVENT, read);
      window.removeEventListener("storage", read);
    };
  }, [read]);

  const toggle = () => {
    const next: ThemeMode = mode === "dark" ? "light" : "dark";
    setMode(next);
    document.documentElement.dataset.theme = next;
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute("content", next);
    try {
      localStorage.setItem(THEME_MODE_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  };

  const isDark = mounted && mode === "dark";

  return (
    <div className="mmt-header-actions" id={id}>
      <div className="mmt-theme-ctrl">
        <button
          type="button"
          className="mmt-mode-btn"
          onClick={toggle}
          aria-label={isDark ? "Switch to Day mode" : "Switch to Night mode"}
          title={isDark ? "Switch to Day mode" : "Switch to Night mode"}
        >
          <span className="mmt-mode-icon">
            {isDark ? <Moon size={13} strokeWidth={2.4} /> : <Sun size={13} strokeWidth={2.4} />}
          </span>
          <span className="mmt-mode-label">{isDark ? "Night" : "Day"}</span>
        </button>
      </div>
    </div>
  );
}
