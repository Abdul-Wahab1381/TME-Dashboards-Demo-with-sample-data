"use client";

/* Renders section/card blocks immediately with full opacity so mobile scroll never traps content at opacity: 0. */
export default function Reveal({ children }: { children: React.ReactNode; delay?: number }) {
  return <div>{children}</div>;
}
