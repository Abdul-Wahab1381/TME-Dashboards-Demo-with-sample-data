"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { School, Lightbulb } from "lucide-react";
import { decodeHtmlEntities } from "@/lib/format";
import type { Bar3D } from "./Hero3D";

const Hero3D = dynamic(() => import("./Hero3D"), { ssr: false, loading: () => null });

export type HeroItem = Bar3D & { detail: string; insight: string };

/*
  Story stage: every 2.5 seconds the next bar rises.
  The left card adds that bar's analytics under the previous ones,
  the right card adds its concise insight. After the last bar it holds, then replays.
*/
export default function HeroVisual({
  title,
  items,
  sub = "Share of benefit children",
}: {
  title: string;
  items: HeroItem[];
  sub?: string;
}) {
  const safeItems = Array.isArray(items) ? items : [];
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (safeItems.length === 0) return;
    const first = setTimeout(() => setShown(1), 650);
    const id = setInterval(() => {
      setShown((s) => (s >= safeItems.length + 2 ? 0 : s + 1));
    }, 2500);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [safeItems.length]);

  if (safeItems.length === 0) {
    return (
      <div
        className="hv-stage"
        style={{ gridTemplateColumns: "1fr", placeItems: "center" }}
      >
        <div className="empty">No Data</div>
      </div>
    );
  }

  const visible = safeItems.slice(0, Math.min(shown, safeItems.length));

  return (
    <div className="hv-stage">
      <div className="hv-card hv-left">
        <div className="hv-card-title">{title}</div>
        <div className="hv-card-sub">{sub}</div>
        <div className="hv-list">
          <AnimatePresence>
            {visible.map((it) => (
              <motion.div
                key={it.label}
                className="hv-row"
                layout
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4 }}
              >
                <span className="hv-ic" style={{ background: it.color }}>
                  <School size={13} />
                </span>
                <span className="hv-row-main">
                  <b>{decodeHtmlEntities(it.label)}</b>
                  <small>{decodeHtmlEntities(it.detail)}</small>
                </span>
                <span className="hv-row-val num">
                  {it.pct.toFixed(it.pct < 10 ? 1 : 0)}%
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      <div className="hv-canvas">
        <Hero3D bars={safeItems} shownCount={shown} />
      </div>

      <div className="hv-card hv-right">
        <div className="hv-card-title">Key insights</div>
        <div className="hv-list">
          <AnimatePresence>
            {visible.map((it) => {
              const showInsight =
                Boolean(it.insight) &&
                it.insight.trim().toLowerCase() !==
                it.label.trim().toLowerCase();
              return (
                <motion.div
                  key={it.label}
                  className="hv-ins"
                  layout
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4, delay: 0.12 }}
                >
                  <span className="hv-dot" style={{ background: it.color }}>
                    <Lightbulb size={11.5} />
                  </span>
                  <span className="hv-ins-text">
                    <b>{decodeHtmlEntities(it.label)}</b>
                    {showInsight ? ` · ${decodeHtmlEntities(it.insight)}` : ""}
                  </span>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
