export type SlidesThemeOption =
  | "dark"
  | "light"
  | "accent"
  | "editorial"
  | "academic"
  | "technical"
  | "warm";

export type DetailLevel = "basic" | "detailed";
export type SlidesDetailLevel = DetailLevel;

export const SLIDE_PRESETS = [5, 8, 10];
export const MAX_SLIDE_COUNT = 20;

export function normalizeTheme(
  theme: SlidesThemeOption | "auto" | undefined,
): Exclude<SlidesThemeOption, "accent"> | "warm" {
  if (theme === "accent") return "warm";
  if (theme === "auto" || theme === undefined) return "light";
  return theme;
}

export const THEME_OPTIONS = [
  {
    id: "dark" as const,
    titleKey: "slides.themes.dark.title",
    descKey: "slides.themes.dark.desc",
    swatch: { bg: "#141619", surface: "#1D2025", accent: "#D4A359", text: "#F2EFEA" },
  },
  {
    id: "light" as const,
    titleKey: "slides.themes.light.title",
    descKey: "slides.themes.light.desc",
    swatch: { bg: "#F6F7F9", surface: "#EBEEF2", accent: "#1E40AF", text: "#111316" },
  },
  {
    id: "editorial" as const,
    titleKey: "slides.themes.editorial.title",
    descKey: "slides.themes.editorial.desc",
    swatch: { bg: "#F8F6F1", surface: "#EFECE4", accent: "#B54624", text: "#1B1A18" },
  },
  {
    id: "academic" as const,
    titleKey: "slides.themes.academic.title",
    descKey: "slides.themes.academic.desc",
    swatch: { bg: "#FCFBF7", surface: "#F2EFE8", accent: "#1E5641", text: "#1E242B" },
  },
  {
    id: "technical" as const,
    titleKey: "slides.themes.technical.title",
    descKey: "slides.themes.technical.desc",
    swatch: { bg: "#FFFFFF", surface: "#F3F5F8", accent: "#1B365D", text: "#111827" },
  },
  {
    id: "warm" as const,
    titleKey: "slides.themes.warm.title",
    descKey: "slides.themes.warm.desc",
    swatch: { bg: "#F5EFE7", surface: "#EBE2D6", accent: "#9E4A24", text: "#231B16" },
  },
] as const;

export const DETAIL_OPTIONS = [
  {
    id: "basic" as DetailLevel,
    titleKey: "slides.detail.basic.title",
    descKey: "slides.detail.basic.desc",
  },
  {
    id: "detailed" as DetailLevel,
    titleKey: "slides.detail.detailed.title",
    descKey: "slides.detail.detailed.desc",
  },
] as const;

export const DEFAULT_SLIDES_OPTIONS: {
  slideCount: number;
  theme: Exclude<SlidesThemeOption, "accent"> | "auto";
  detailLevel: SlidesDetailLevel;
} = {
  slideCount: 8,
  theme: "auto",
  detailLevel: "basic",
};
