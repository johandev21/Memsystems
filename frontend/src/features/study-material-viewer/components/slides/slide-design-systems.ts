import type { SlideDesignPresetType, SlideDesignType } from "../../shapes/slides";

export interface ResolvedSlideDesign {
  preset: SlideDesignPresetType;
  isDark: boolean;
  background: string;
  surface: string;
  primary: string;
  secondary: string;
  text: string;
  muted: string;
  headingFont: string;
  bodyFont: string;
  headingTracking: string;
  headingWeight: number;
}

const SERIF_EDITORIAL =
  '"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, Cambria, serif';
const GROTESK_DISPLAY =
  '"Geist Variable", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const HUMANIST_BODY =
  'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

export const SLIDE_DESIGN_SYSTEMS: Record<SlideDesignPresetType, ResolvedSlideDesign> = {
  editorial: {
    preset: "editorial",
    isDark: false,
    background: "#F8F6F1",
    surface: "#EFECE4",
    primary: "#B54624",
    secondary: "#57534E",
    text: "#1B1A18",
    muted: "#615C55",
    headingFont: SERIF_EDITORIAL,
    bodyFont: HUMANIST_BODY,
    headingTracking: "-0.025em",
    headingWeight: 600,
  },
  academic: {
    preset: "academic",
    isDark: false,
    background: "#FCFBF7",
    surface: "#F2EFE8",
    primary: "#1E5641",
    secondary: "#4B5563",
    text: "#1E242B",
    muted: "#59616B",
    headingFont: SERIF_EDITORIAL,
    bodyFont: HUMANIST_BODY,
    headingTracking: "-0.02em",
    headingWeight: 600,
  },
  light: {
    preset: "light",
    isDark: false,
    background: "#F6F7F9",
    surface: "#EBEEF2",
    primary: "#1E40AF",
    secondary: "#475569",
    text: "#111316",
    muted: "#525866",
    headingFont: GROTESK_DISPLAY,
    bodyFont: HUMANIST_BODY,
    headingTracking: "-0.035em",
    headingWeight: 600,
  },
  technical: {
    preset: "technical",
    isDark: false,
    background: "#FFFFFF",
    surface: "#F3F5F8",
    primary: "#1B365D",
    secondary: "#475569",
    text: "#111827",
    muted: "#525B6A",
    headingFont: GROTESK_DISPLAY,
    bodyFont: HUMANIST_BODY,
    headingTracking: "-0.03em",
    headingWeight: 600,
  },
  warm: {
    preset: "warm",
    isDark: false,
    background: "#F5EFE7",
    surface: "#EBE2D6",
    primary: "#9E4A24",
    secondary: "#6B5B4E",
    text: "#231B16",
    muted: "#66584D",
    headingFont: SERIF_EDITORIAL,
    bodyFont: HUMANIST_BODY,
    headingTracking: "-0.02em",
    headingWeight: 600,
  },
  dark: {
    preset: "dark",
    isDark: true,
    background: "#141619",
    surface: "#1D2025",
    primary: "#D4A359",
    secondary: "#8B95A5",
    text: "#F2EFEA",
    muted: "#A3A8B2",
    headingFont: GROTESK_DISPLAY,
    bodyFont: HUMANIST_BODY,
    headingTracking: "-0.035em",
    headingWeight: 600,
  },
};

export const SLIDE_DESIGN_PRESET_ORDER: readonly SlideDesignPresetType[] = [
  "editorial",
  "academic",
  "light",
  "technical",
  "warm",
  "dark",
] as const;

export function resolveSlideDesign(
  design?: SlideDesignType,
  presetOverride?: SlideDesignPresetType,
): ResolvedSlideDesign {
  const preset: SlideDesignPresetType =
    presetOverride ??
    (design?.preset && design.preset in SLIDE_DESIGN_SYSTEMS ? design.preset : "editorial");
  return SLIDE_DESIGN_SYSTEMS[preset];
}

// Client-side anti-slop cleanup so legacy decks stored in DB also render cleanly.
const LEADING_ZERO_STEP_RE = /^0([1-9])(?=\s*[.):\-–—]|\s+\S)/;

export function cleanSlideCopy(text: string): string {
  return text
    .replace(/\s*·\s*/g, ", ")
    .replace(/,\s*,/g, ",")
    .replace(LEADING_ZERO_STEP_RE, "$1")
    .trim();
}

export function cleanSlideHeading(text: string): string {
  const cleaned = cleanSlideCopy(text);
  const letters = cleaned.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, "");
  if (letters.length >= 6 && letters === letters.toUpperCase()) {
    const words = cleaned.split(/\s+/);
    if (words.length > 1) {
      return words
        .map((w, i) =>
          i === 0 ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase(),
        )
        .join(" ");
    }
  }
  return cleaned;
}
