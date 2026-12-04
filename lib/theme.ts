// Shared CSS-variable-driven Chart & Status Palette (reactive to Day/Night + Accent Picker)
// Backed by :root, [data-theme], and [data-accent] tokens in app/globals.css

export const CHART = [
  "var(--c1)", // 0: Primary Brand Accent (MMT Cobalt #0c54cd by default)
  "var(--c2)", // 1: Secondary Brand Accent (MMT Emerald Teal #02bf8f by default)
  "var(--c3)", // 2: Tertiary Brand Accent (MMT Azure / Mint #1e7bf2 / #10b981)
  "var(--c4)", // 3: Quaternary Accent (Deep Jade / Mint #12a36b)
  "var(--c5)", // 4: Executive Amber (#d97706 / #f59e0b)
  "var(--c6)", // 5: Alert Coral / Rose (#e11d48 / #f43f5e)
] as const;

// Lighter partner of each chart color, used for SVG gradient tops.
export const CHART_LIGHT = [
  "var(--c1-light)",
  "var(--c2-light)",
  "var(--c3-light)",
  "var(--c4-light)",
  "var(--c5-light)",
  "var(--c6-light)",
] as const;

// Status palette harmonized with MMT Consulting
export const STATUS = {
  Active: "var(--c2)",
  SOS: "var(--warn)",
  Suspended: "var(--bad)",
} as const;

// Theme ramp for ranked/stepped visuals like the 3D hero bars
export const RAMP = [
  "var(--ramp-1)",
  "var(--ramp-2)",
  "var(--ramp-3)",
  "var(--ramp-4)",
  "var(--ramp-5)",
  "var(--ramp-6)",
] as const;

export const INK = {
  main: "var(--text)",
  soft: "var(--text)",
  muted: "var(--muted)",
  grid: "var(--stroke)",
  surface: "var(--surface-solid)",
  tooltipBg: "var(--tooltip-bg)",
  tooltipBorder: "var(--tooltip-border)",
  tooltipText: "var(--tooltip-text)",
} as const;
