"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Calculator, Eye, Info } from "lucide-react";

export interface InfoTooltipProps {
  /** Optional title shown at top of tooltip */
  title?: string;
  /** Plain-English explanation of what this metric/chart/table tracks */
  whatItShows: string;
  /** Exact formula, SQL aggregation, or calculation logic */
  howCalculated: string;
  /** Visual variant for dark/colored card backgrounds vs standard surfaces */
  variant?: "default" | "on-dark";
}

export default function InfoTooltip({
  title,
  whatItShows,
  howCalculated,
  variant = "default",
}: InfoTooltipProps) {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    placement: "top" | "bottom";
  }>({ top: 0, left: 0, placement: "top" });

  useEffect(() => {
    setMounted(true);
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn || typeof window === "undefined") return;

    const rect = btn.getBoundingClientRect();
    const tooltipWidth = Math.min(340, window.innerWidth - 24);
    const estimatedHeight = 165;
    const margin = 10;

    let left = rect.left + rect.width / 2 - tooltipWidth / 2;
    if (left < 12) left = 12;
    if (left + tooltipWidth > window.innerWidth - 12) {
      left = window.innerWidth - tooltipWidth - 12;
    }

    const spaceAbove = rect.top;
    const placement: "top" | "bottom" =
      spaceAbove >= estimatedHeight + margin ? "top" : "bottom";

    const top =
      placement === "top" ? rect.top - margin : rect.bottom + margin;

    setCoords({ top, left, placement });
  }, []);

  const openTooltip = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    updatePosition();
    setOpen(true);
  }, [updatePosition]);

  const scheduleClose = useCallback(() => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
    }, 120);
  }, []);

  useEffect(() => {
    if (!open) return;

    updatePosition();

    function handleOutsideClick(e: MouseEvent | TouchEvent) {
      const target = e.target as Node | null;
      if (
        target &&
        !triggerRef.current?.contains(target) &&
        !popupRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, updatePosition]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`info-tip-btn ${variant === "on-dark" ? "on-dark" : ""}`}
        aria-label={title ? `Metric info: ${title}` : "Metric & calculation details"}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onPointerDown={(e) => {
          e.stopPropagation();
        }}
        onTouchStart={(e) => {
          e.stopPropagation();
        }}
        onMouseEnter={() => {
          if (
            typeof window !== "undefined" &&
            window.matchMedia("(hover: hover) and (pointer: fine)").matches
          ) {
            openTooltip();
          }
        }}
        onMouseLeave={() => {
          if (
            typeof window !== "undefined" &&
            window.matchMedia("(hover: hover) and (pointer: fine)").matches
          ) {
            scheduleClose();
          }
        }}
        onFocus={openTooltip}
        onBlur={scheduleClose}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (open) {
            setOpen(false);
          } else {
            openTooltip();
          }
        }}
      >
        <Info size={14} strokeWidth={2.1} />
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            ref={popupRef}
            id={tooltipId}
            role="tooltip"
            className={`info-tip-popover ${coords.placement}`}
            style={{
              top: coords.top,
              left: coords.left,
              transform:
                coords.placement === "top"
                  ? "translateY(-100%)"
                  : "translateY(0)",
            }}
            onMouseEnter={openTooltip}
            onMouseLeave={scheduleClose}
          >
            {title && <div className="info-tip-title">{title}</div>}

            <div className="info-tip-section">
              <div className="info-tip-heading">
                <Eye size={12.5} /> What it shows
              </div>
              <p className="info-tip-body">{whatItShows}</p>
            </div>

            <div className="info-tip-section">
              <div className="info-tip-heading">
                <Calculator size={12.5} /> How it&apos;s calculated
              </div>
              <div className="info-tip-formula">{howCalculated}</div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

