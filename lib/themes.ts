/* =====================================================================
   MMT Consulting Official Brand Theme & Executive Accent Presets
   Source palette extracted from https://www.mmt-consulting.com/
   - Day (Light) Mode Default: #ffffff / #f3f7ff surfaces, #dfe8f8 borders, #0a1b3d ink
   - Brand Signature Accents: #0c54cd (Cobalt), #02bf8f (Emerald Teal), #37de68 (Mint)
   - Night (Dark) Mode: #0b1120 / #1e293b surfaces, #334155 borders, #f8fafc ink
   ===================================================================== */

export type ThemeMode = "light" | "dark";
export type AccentId = "mmt" | "ocean" | "emerald" | "royal" | "amber";

export const DEFAULT_THEME_MODE: ThemeMode = "light";
export const DEFAULT_ACCENT_ID: AccentId = "mmt";

export const THEME_MODE_STORAGE_KEY = "mmt-theme-mode";
export const THEME_ACCENT_STORAGE_KEY = "mmt-theme-accent";
export const SIDEBAR_COLLAPSED_STORAGE_KEY = "mmt-sidebar-collapsed";

export interface AccentPreset {
  id: AccentId;
  name: string;
  subtitle: string;
  swatch: string;
  primary: string;
  secondary: string;
  tertiary: string;
}

export const ACCENT_PRESETS: readonly AccentPreset[] = [
  {
    id: "mmt",
    name: "MMT Signature",
    subtitle: "Official Cobalt · Teal · Mint",
    swatch: "linear-gradient(135deg, #0c54cd 0%, #02bf8f 58%, #37de68 100%)",
    primary: "#0c54cd",
    secondary: "#02bf8f",
    tertiary: "#37de68",
  },
  {
    id: "ocean",
    name: "Executive Sapphire",
    subtitle: "Deep Navy · Azure · Sky Cyan",
    swatch: "linear-gradient(135deg, #0a3f9e 0%, #1e7bf2 55%, #06b6d4 100%)",
    primary: "#0a3f9e",
    secondary: "#1e7bf2",
    tertiary: "#06b6d4",
  },
  {
    id: "emerald",
    name: "Jade Intelligence",
    subtitle: "Forest Jade · Emerald · Mint",
    swatch: "linear-gradient(135deg, #047857 0%, #02bf8f 55%, #37de68 100%)",
    primary: "#047857",
    secondary: "#02bf8f",
    tertiary: "#37de68",
  },
  {
    id: "royal",
    name: "Cloud AI Indigo",
    subtitle: "Royal Indigo · Cobalt · Teal",
    swatch: "linear-gradient(135deg, #4338ca 0%, #0c54cd 55%, #02bf8f 100%)",
    primary: "#4338ca",
    secondary: "#0c54cd",
    tertiary: "#02bf8f",
  },
  {
    id: "amber",
    name: "Boardroom Gold",
    subtitle: "Executive Navy · Amber · Teal",
    swatch: "linear-gradient(135deg, #0c54cd 0%, #d97706 55%, #02bf8f 100%)",
    primary: "#0c54cd",
    secondary: "#d97706",
    tertiary: "#02bf8f",
  },
] as const;

export function isValidThemeMode(val: unknown): val is ThemeMode {
  return val === "light" || val === "dark";
}

export function isValidAccentId(val: unknown): val is AccentId {
  return ACCENT_PRESETS.some((p) => p.id === val);
}

