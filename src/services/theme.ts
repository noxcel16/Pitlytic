import { AccentColor } from "../types";

export interface AccentTheme {
  id: AccentColor;
  label: string;
  name: string;
  primary: string;      // Primary solid button & indicator
  hover: string;        // Button hover state
  light: string;        // Text highlight color
  subtle: string;       // Subtle badge / container tint
  border: string;       // Border highlight
  glow: string;         // Light glow / shadow
}

export const ACCENT_THEMES: Record<AccentColor, AccentTheme> = {
  red: {
    id: "red",
    label: "Pitlane Red",
    name: "Red",
    primary: "#dc2626",
    hover: "#b91c1c",
    light: "#f87171",
    subtle: "rgba(220, 38, 38, 0.12)",
    border: "rgba(239, 68, 68, 0.3)",
    glow: "rgba(239, 68, 68, 0.4)",
  },
  amber: {
    id: "amber",
    label: "Telemetry Amber",
    name: "Amber",
    primary: "#d97706",
    hover: "#b45309",
    light: "#fbbf24",
    subtle: "rgba(217, 119, 6, 0.12)",
    border: "rgba(245, 158, 11, 0.3)",
    glow: "rgba(245, 158, 11, 0.4)",
  },
  cyan: {
    id: "cyan",
    label: "Signal Cyan",
    name: "Cyan",
    primary: "#0891b2",
    hover: "#0e7490",
    light: "#38bdf8",
    subtle: "rgba(8, 145, 178, 0.12)",
    border: "rgba(56, 189, 248, 0.3)",
    glow: "rgba(56, 189, 248, 0.4)",
  },
  emerald: {
    id: "emerald",
    label: "Racing Emerald",
    name: "Emerald",
    primary: "#059669",
    hover: "#047857",
    light: "#34d399",
    subtle: "rgba(5, 150, 105, 0.12)",
    border: "rgba(52, 211, 153, 0.3)",
    glow: "rgba(52, 211, 153, 0.4)",
  },
};

export function getAccentTheme(accent?: AccentColor | string): AccentTheme {
  if (accent && accent in ACCENT_THEMES) {
    return ACCENT_THEMES[accent as AccentColor];
  }
  return ACCENT_THEMES.red;
}

export function getAccentColorHex(accent?: AccentColor | string): string {
  return getAccentTheme(accent).primary;
}
