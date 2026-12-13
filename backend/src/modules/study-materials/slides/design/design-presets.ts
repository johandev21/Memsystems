import {
  FALLBACK_FONT,
  SUPPORTED_FONTS,
  type SlideDesign,
  type SlideDesignPreset,
  type SupportedFont,
} from '../slides-design.types';
import { isRecord } from './design-values';

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

export const DESIGN_PRESETS: Record<SlideDesignPreset, SlideDesign> = {
  dark: {
    preset: 'dark',
    background: '#141619',
    surface: '#1D2025',
    primary: '#D4A359',
    secondary: '#8B95A5',
    text: '#F2EFEA',
    muted: '#A3A8B2',
    fontHeading: 'Inter',
    fontBody: 'Inter',
    radius: 'small',
    density: 'airy',
    decoration: 'minimal',
  },
  light: {
    preset: 'light',
    background: '#F6F7F9',
    surface: '#EBEEF2',
    primary: '#1E40AF',
    secondary: '#475569',
    text: '#111316',
    muted: '#525866',
    fontHeading: 'Inter',
    fontBody: 'Inter',
    radius: 'small',
    density: 'airy',
    decoration: 'minimal',
  },
  editorial: {
    preset: 'editorial',
    background: '#F8F6F1',
    surface: '#EFECE4',
    primary: '#B54624',
    secondary: '#57534E',
    text: '#1B1A18',
    muted: '#615C55',
    fontHeading: 'Georgia',
    fontBody: 'Inter',
    radius: 'none',
    density: 'airy',
    decoration: 'editorial',
  },
  academic: {
    preset: 'academic',
    background: '#FCFBF7',
    surface: '#F2EFE8',
    primary: '#1E5641',
    secondary: '#4B5563',
    text: '#1E242B',
    muted: '#59616B',
    fontHeading: 'Georgia',
    fontBody: 'Inter',
    radius: 'none',
    density: 'balanced',
    decoration: 'minimal',
  },
  technical: {
    preset: 'technical',
    background: '#FFFFFF',
    surface: '#F3F5F8',
    primary: '#1B365D',
    secondary: '#475569',
    text: '#111827',
    muted: '#525B6A',
    fontHeading: 'Inter',
    fontBody: 'Inter',
    radius: 'small',
    density: 'balanced',
    decoration: 'minimal',
  },
  warm: {
    preset: 'warm',
    background: '#F5EFE7',
    surface: '#EBE2D6',
    primary: '#9E4A24',
    secondary: '#6B5B4E',
    text: '#231B16',
    muted: '#66584D',
    fontHeading: 'Georgia',
    fontBody: 'Inter',
    radius: 'small',
    density: 'airy',
    decoration: 'editorial',
  },
};

export function presetForThemeName(
  theme: string | undefined,
): SlideDesignPreset {
  switch (theme) {
    case 'light':
      return 'light';
    case 'accent':
      return 'warm';
    case 'editorial':
      return 'editorial';
    case 'academic':
      return 'academic';
    case 'technical':
      return 'technical';
    case 'warm':
      return 'warm';
    case 'dark':
    default:
      return 'dark';
  }
}

export function designForPreset(preset: SlideDesignPreset): SlideDesign {
  return { ...DESIGN_PRESETS[preset] };
}

function cleanHex(value: unknown): string | undefined {
  return typeof value === 'string' && HEX_RE.test(value) ? value : undefined;
}

function cleanFont(value: unknown): SupportedFont {
  if (
    typeof value === 'string' &&
    (SUPPORTED_FONTS as readonly string[]).includes(value)
  ) {
    return value as SupportedFont;
  }
  return FALLBACK_FONT;
}

function luminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const channel = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string): number {
  const l1 = luminance(a);
  const l2 = luminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function bestTextOn(background: string): string {
  const black = contrastRatio('#111827', background);
  const white = contrastRatio('#F8FAFC', background);
  return white >= black ? '#F8FAFC' : '#111827';
}

export function resolveDesign(input: unknown): SlideDesign {
  const record = isRecord(input) ? input : {};
  const presetName =
    typeof record.preset === 'string' && record.preset in DESIGN_PRESETS
      ? (record.preset as SlideDesignPreset)
      : undefined;
  const legacyTheme =
    typeof record.theme === 'string'
      ? presetForThemeName(record.theme)
      : undefined;
  const base = designForPreset(presetName ?? legacyTheme ?? 'dark');

  const pick = (key: keyof SlideDesign): string | undefined => {
    const v = record[key];
    if (key === 'primary' && !cleanHex(v) && cleanHex(record.accent)) {
      return cleanHex(record.accent);
    }
    return cleanHex(v);
  };

  const design: SlideDesign = {
    preset: presetName ?? legacyTheme ?? base.preset,
    background: pick('background') ?? base.background,
    surface: pick('surface') ?? base.surface,
    primary: pick('primary') ?? base.primary,
    secondary: pick('secondary') ?? base.secondary,
    text: pick('text') ?? base.text,
    muted: pick('muted') ?? base.muted,
    fontHeading: cleanFont(record.fontHeading),
    fontBody: cleanFont(record.fontBody),
    radius:
      record.radius === 'none' ||
      record.radius === 'small' ||
      record.radius === 'large' ||
      record.radius === 'pill'
        ? record.radius
        : base.radius,
    density:
      record.density === 'airy' ||
      record.density === 'balanced' ||
      record.density === 'dense'
        ? record.density
        : base.density,
    decoration:
      record.decoration === 'minimal' ||
      record.decoration === 'geometric' ||
      record.decoration === 'editorial' ||
      record.decoration === 'diagrammatic'
        ? record.decoration
        : base.decoration,
  };

  if (!isRecord(input) || input.fontHeading === undefined) {
    design.fontHeading = base.fontHeading;
  }
  if (!isRecord(input) || input.fontBody === undefined) {
    design.fontBody = base.fontBody;
  }

  if (contrastRatio(design.text, design.background) < 4.5) {
    design.text = bestTextOn(design.background);
  }
  if (contrastRatio(design.muted, design.background) < 3.0) {
    design.muted = design.text === '#F8FAFC' ? '#CBD5E1' : '#525866';
    if (contrastRatio(design.muted, design.background) < 3.0) {
      design.muted = bestTextOn(design.background);
    }
  }
  return design;
}
