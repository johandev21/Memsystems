import { Injectable } from '@nestjs/common';
import PptxGenJS from 'pptxgenjs';
import { DESIGN_PRESETS, resolveDesign } from './design/design-presets';
import { resolveSlideDeck } from './slides-design-resolver';
import type {
  SlideDeck,
  SlideDesign,
  SlideDesignPreset,
  SlideElement,
  SlideScene,
} from './slides-design.types';

const DEFAULT_THEME = {
  background: 'F8F6F1',
  accent: 'B54624',
  text: '1B1A18',
  muted: '615C55',
};

const MARGIN_X = 0.85;
const CONTENT_W = 13.33 - MARGIN_X * 2; // 11.63"

function hex(input: string | undefined, fallback: string): string {
  if (typeof input === 'string' && /^#[0-9A-Fa-f]{6}$/.test(input)) {
    return input.replace('#', '');
  }
  return fallback;
}

function pptxFont(supported: string | undefined): string {
  switch (supported) {
    case 'Georgia':
      return 'Georgia';
    case 'Times New Roman':
      return 'Times New Roman';
    case 'Helvetica':
      return 'Helvetica';
    case 'Verdana':
      return 'Verdana';
    case 'Inter':
      return 'Calibri';
    case 'Arial':
    default:
      return 'Calibri';
  }
}

type DeckTheme = {
  background: string;
  primary: string;
  secondary: string;
  surface: string;
  text: string;
  muted: string;
  fontHeading: string;
  fontBody: string;
};

function themeFromDesign(design: SlideDesign): DeckTheme {
  return {
    background: hex(design.background, DEFAULT_THEME.background),
    primary: hex(design.primary, DEFAULT_THEME.accent),
    secondary: hex(design.secondary, DEFAULT_THEME.accent),
    surface: hex(design.surface, DEFAULT_THEME.background),
    text: hex(design.text, DEFAULT_THEME.text),
    muted: hex(design.muted, DEFAULT_THEME.muted),
    fontHeading: pptxFont(design.fontHeading),
    fontBody: pptxFont(design.fontBody),
  };
}

type PptxSlide = ReturnType<InstanceType<typeof PptxGenJS>['addSlide']>;

function applyCanvasBase(
  pptSlide: PptxSlide,
  theme: DeckTheme,
  scene: SlideScene,
  index: number,
): void {
  pptSlide.bkgd = theme.background;
  const showNumber =
    scene.role !== 'title' &&
    scene.role !== 'section' &&
    scene.role !== 'closing';
  if (showNumber) {
    pptSlide.addText(String(index + 1), {
      x: 11.7,
      y: 6.9,
      w: 0.8,
      h: 0.3,
      align: 'right',
      fontSize: 10,
      color: theme.muted,
      fontFace: theme.fontBody,
    });
  }
}

function addCoverOrDivider(
  pptSlide: PptxSlide,
  theme: DeckTheme,
  scene: SlideScene,
  sectionNumber?: number,
): number {
  let cursor = scene.role === 'title' ? 2.25 : 2.35;

  if (scene.role === 'title') {
    pptSlide.addShape('rect', {
      x: MARGIN_X,
      y: cursor - 0.35,
      w: 0.5,
      h: 0.04,
      fill: { color: theme.primary },
      line: { color: theme.primary },
    });
  } else if (scene.role === 'section' && sectionNumber !== undefined) {
    pptSlide.addText(String(sectionNumber), {
      x: MARGIN_X,
      y: cursor - 0.5,
      w: 1.5,
      h: 0.4,
      fontSize: 20,
      bold: true,
      color: theme.primary,
      fontFace: theme.fontHeading,
    });
  }

  const titleSize = scene.role === 'title' ? 40 : 34;
  pptSlide.addText(scene.title || 'Slide', {
    x: MARGIN_X,
    y: cursor,
    w: 10.2,
    h: 1.4,
    align: 'left',
    valign: 'top',
    fontSize: titleSize,
    bold: true,
    charSpacing: -1,
    color: theme.text,
    fontFace: theme.fontHeading,
  });
  cursor += 1.45;

  if (scene.subtitle) {
    pptSlide.addText(scene.subtitle, {
      x: MARGIN_X,
      y: cursor,
      w: 9.2,
      h: 0.9,
      align: 'left',
      valign: 'top',
      fontSize: 18,
      color: theme.muted,
      fontFace: theme.fontBody,
    });
    cursor += 1.0;
  }
  return cursor;
}

function addContentHeader(
  pptSlide: PptxSlide,
  theme: DeckTheme,
  scene: SlideScene,
): number {
  const titleSize = (scene.title?.length ?? 0) > 64 ? 24 : 28;
  pptSlide.addText(scene.title || 'Slide', {
    x: MARGIN_X,
    y: 0.65,
    w: CONTENT_W,
    h: 0.95,
    align: 'left',
    valign: 'top',
    fontSize: titleSize,
    bold: true,
    charSpacing: -0.75,
    color: theme.text,
    fontFace: theme.fontHeading,
  });
  let cursor = 1.68;
  if (scene.subtitle) {
    pptSlide.addText(scene.subtitle, {
      x: MARGIN_X,
      y: cursor,
      w: 10.5,
      h: 0.55,
      align: 'left',
      valign: 'top',
      fontSize: 15,
      color: theme.muted,
      fontFace: theme.fontBody,
    });
    cursor += 0.72;
  } else {
    cursor += 0.25;
  }
  return cursor;
}

function bulletParagraphs(items: string[], numbered: boolean) {
  return items.map((item, idx) => ({
    text: numbered ? `${idx + 1}.  ${item}` : item,
    options: numbered
      ? { paraSpaceAfter: 10 }
      : { bullet: true, paraSpaceAfter: 10 },
  }));
}

function addElement(
  pptSlide: PptxSlide,
  theme: DeckTheme,
  element: SlideElement,
  role: SlideScene['role'],
  cursor: { y: number },
): void {
  switch (element.type) {
    case 'text': {
      const variant = element.style?.variant ?? 'body';
      pptSlide.addText(element.text, {
        x: MARGIN_X,
        y: cursor.y,
        w: 10.2,
        h: 0.9,
        align: element.style?.align === 'center' ? 'center' : 'left',
        fontSize: variant === 'heading' ? 20 : variant === 'caption' ? 13 : 16,
        bold: variant === 'heading',
        color: variant === 'caption' ? theme.muted : theme.text,
        fontFace: variant === 'heading' ? theme.fontHeading : theme.fontBody,
      });
      cursor.y += 1.0;
      break;
    }

    case 'bullet-list': {
      const items = element.items.slice(0, 6);
      const numbered = role === 'takeaways';
      const twoCols = element.style?.columns === 2 || items.length >= 5;
      if (twoCols) {
        const mid = Math.ceil(items.length / 2);
        const colW = (CONTENT_W - 0.7) / 2;
        pptSlide.addText(bulletParagraphs(items.slice(0, mid), numbered), {
          x: MARGIN_X,
          y: cursor.y,
          w: colW,
          h: 3.6,
          valign: 'top',
          fontSize: 15,
          color: theme.text,
          fontFace: theme.fontBody,
        });
        pptSlide.addText(bulletParagraphs(items.slice(mid), numbered), {
          x: MARGIN_X + colW + 0.7,
          y: cursor.y,
          w: colW,
          h: 3.6,
          valign: 'top',
          fontSize: 15,
          color: theme.text,
          fontFace: theme.fontBody,
        });
        cursor.y += 3.2;
      } else {
        pptSlide.addText(bulletParagraphs(items, numbered), {
          x: MARGIN_X,
          y: cursor.y,
          w: 10.2,
          h: 3.6,
          valign: 'top',
          fontSize: 16,
          color: theme.text,
          fontFace: theme.fontBody,
        });
        cursor.y += Math.min(3.5, 0.55 * items.length + 0.6);
      }
      break;
    }

    case 'card-group': {
      // Anti-Cardocalypse: open editorial columns directly on the canvas
      const cards = element.cards.slice(0, 6);
      const cols =
        element.columns === 2 || cards.length === 2 || cards.length === 4
          ? 2
          : 3;
      const gap = cols === 2 ? 0.75 : 0.5;
      const colW = (CONTENT_W - gap * (cols - 1)) / cols;
      const rowH = cards.length > 3 ? 2.0 : 2.6;

      cards.forEach((card, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = MARGIN_X + col * (colW + gap);
        const cy = cursor.y + row * rowH;

        pptSlide.addText(String(i + 1), {
          x: cx,
          y: cy,
          w: 0.6,
          h: 0.3,
          fontSize: 12,
          bold: true,
          color: theme.primary,
          fontFace: theme.fontBody,
        });
        pptSlide.addText(card.title, {
          x: cx,
          y: cy + 0.3,
          w: colW,
          h: 0.6,
          valign: 'top',
          fontSize: cards.length > 3 ? 15 : 17,
          bold: true,
          color: theme.text,
          fontFace: theme.fontHeading,
        });
        if (card.body) {
          pptSlide.addText(card.body, {
            x: cx,
            y: cy + 0.92,
            w: colW,
            h: rowH - 1.0,
            valign: 'top',
            fontSize: cards.length > 3 ? 12.5 : 13.5,
            color: theme.muted,
            fontFace: theme.fontBody,
          });
        }
      });
      cursor.y += Math.ceil(cards.length / cols) * rowH + 0.2;
      break;
    }

    case 'comparison': {
      const gap = 0.8;
      const colW = (CONTENT_W - gap) / 2;
      const renderColumn = (
        heading: string,
        points: string[],
        cx: number,
        headingColor: string,
      ) => {
        pptSlide.addText(heading, {
          x: cx,
          y: cursor.y,
          w: colW,
          h: 0.55,
          valign: 'top',
          fontSize: 18,
          bold: true,
          color: headingColor,
          fontFace: theme.fontHeading,
        });
        pptSlide.addText(bulletParagraphs(points.slice(0, 5), false), {
          x: cx,
          y: cursor.y + 0.65,
          w: colW,
          h: 3.2,
          valign: 'top',
          fontSize: 14,
          color: theme.text,
          fontFace: theme.fontBody,
        });
      };
      renderColumn(
        element.left.heading,
        element.left.points,
        MARGIN_X,
        theme.primary,
      );
      renderColumn(
        element.right.heading,
        element.right.points,
        MARGIN_X + colW + gap,
        theme.text,
      );
      cursor.y += 3.6;
      break;
    }

    case 'timeline': {
      const steps = element.steps.slice(0, 5);
      const count = steps.length;
      if (count === 0) break;
      const gap = 0.35;
      const colW = (CONTENT_W - gap * (count - 1)) / count;
      const trackY = cursor.y + 0.2;

      pptSlide.addShape('line', {
        x: MARGIN_X,
        y: trackY,
        w: CONTENT_W,
        h: 0,
        line: { color: theme.muted, width: 1, transparency: 65 },
      });

      steps.forEach((step, i) => {
        const cx = MARGIN_X + i * (colW + gap);
        pptSlide.addShape('ellipse', {
          x: cx,
          y: trackY - 0.08,
          w: 0.16,
          h: 0.16,
          fill: { color: theme.primary },
          line: { color: theme.background, width: 2 },
        });
        pptSlide.addText(step.title, {
          x: cx,
          y: trackY + 0.25,
          w: colW,
          h: 0.65,
          valign: 'top',
          fontSize: count >= 5 ? 14 : 15,
          bold: true,
          color: theme.text,
          fontFace: theme.fontHeading,
        });
        if (step.body) {
          pptSlide.addText(step.body, {
            x: cx,
            y: trackY + 0.95,
            w: colW,
            h: 2.0,
            valign: 'top',
            fontSize: count >= 5 ? 12 : 13,
            color: theme.muted,
            fontFace: theme.fontBody,
          });
        }
      });
      cursor.y += 3.2;
      break;
    }

    case 'process': {
      const steps = element.steps.slice(0, 5);
      const count = steps.length;
      if (count === 0) break;
      const gap = 0.4;
      const colW = (CONTENT_W - gap * (count - 1)) / count;

      steps.forEach((step, i) => {
        const cx = MARGIN_X + i * (colW + gap);
        pptSlide.addText(String(i + 1), {
          x: cx,
          y: cursor.y,
          w: 0.8,
          h: 0.5,
          fontSize: 24,
          bold: true,
          color: theme.primary,
          fontFace: theme.fontHeading,
        });
        pptSlide.addText(step.title, {
          x: cx,
          y: cursor.y + 0.55,
          w: colW,
          h: 0.65,
          valign: 'top',
          fontSize: count >= 5 ? 14 : 15,
          bold: true,
          color: theme.text,
          fontFace: theme.fontHeading,
        });
        if (step.body) {
          pptSlide.addText(step.body, {
            x: cx,
            y: cursor.y + 1.25,
            w: colW,
            h: 2.0,
            valign: 'top',
            fontSize: count >= 5 ? 12 : 13,
            color: theme.muted,
            fontFace: theme.fontBody,
          });
        }
      });
      cursor.y += 3.4;
      break;
    }

    case 'statistic': {
      pptSlide.addText(element.value, {
        x: MARGIN_X,
        y: cursor.y + 0.2,
        w: CONTENT_W,
        h: 1.3,
        align: 'left',
        fontSize: element.value.length > 8 ? 48 : 64,
        bold: true,
        charSpacing: -1.5,
        color: theme.primary,
        fontFace: theme.fontHeading,
      });
      cursor.y += 1.55;
      pptSlide.addText(element.label, {
        x: MARGIN_X,
        y: cursor.y,
        w: 9.5,
        h: 0.6,
        align: 'left',
        fontSize: 20,
        bold: true,
        color: theme.text,
        fontFace: theme.fontHeading,
      });
      cursor.y += 0.65;
      if (element.context) {
        pptSlide.addText(element.context, {
          x: MARGIN_X,
          y: cursor.y,
          w: 9.0,
          h: 0.9,
          align: 'left',
          fontSize: 15,
          color: theme.muted,
          fontFace: theme.fontBody,
        });
        cursor.y += 0.95;
      }
      break;
    }

    case 'quote': {
      pptSlide.addShape('rect', {
        x: MARGIN_X,
        y: cursor.y + 0.1,
        w: 0.05,
        h: 2.4,
        fill: { color: theme.primary },
        line: { color: theme.primary },
      });
      const cleanQuote = element.quote.replace(/^[“"«]+|[”"»]+$/g, '');
      pptSlide.addText(`“${cleanQuote}”`, {
        x: MARGIN_X + 0.45,
        y: cursor.y + 0.1,
        w: 9.6,
        h: 1.9,
        valign: 'top',
        fontSize: cleanQuote.length > 180 ? 20 : 24,
        italic: true,
        color: theme.text,
        fontFace: 'Georgia',
      });
      cursor.y += 2.05;
      if (element.attribution) {
        pptSlide.addText(`— ${element.attribution}`, {
          x: MARGIN_X + 0.45,
          y: cursor.y,
          w: 9.6,
          h: 0.45,
          fontSize: 14,
          color: theme.muted,
          fontFace: theme.fontBody,
        });
        cursor.y += 0.55;
      }
      break;
    }

    case 'shape':
    default:
      // Anti-AI-slop: ignore decorative shape elements.
      break;
  }
}

const REF_CITATION_RE = /\s*\[ref:[^\]]+\]/gi;
const MD_REF_LINK_RE = /\s*\[[^\]]*\]\(#reference-[^)]+\)/gi;
const NUMERIC_CITATION_RE = /\s*\[\d+(?:\s*,\s*\d+)*\]/g;
const SPACE_BEFORE_PUNCT_RE = / +([.,;:!?])/g;
const MULTI_SPACE_RE = / {2,}/g;

/**
 * Strips inline grounding citation markers (`[ref:R1]`, `[1](#reference-...)`,
 * `[1]`) from text before exporting to PowerPoint so exported decks stay clean.
 */
export function stripCitationsForExport(input: string): string {
  return input
    .replace(MD_REF_LINK_RE, '')
    .replace(REF_CITATION_RE, '')
    .replace(NUMERIC_CITATION_RE, '')
    .replace(SPACE_BEFORE_PUNCT_RE, '$1')
    .replace(MULTI_SPACE_RE, ' ')
    .trim();
}

function cleanSceneForExport(scene: SlideScene): SlideScene {
  const cleanElement = (element: SlideElement): SlideElement => {
    switch (element.type) {
      case 'text':
        return { ...element, text: stripCitationsForExport(element.text) };
      case 'bullet-list':
        return {
          ...element,
          items: element.items.map(stripCitationsForExport).filter(Boolean),
        };
      case 'card-group':
        return {
          ...element,
          cards: element.cards.map((card) => ({
            title: stripCitationsForExport(card.title),
            ...(card.body ? { body: stripCitationsForExport(card.body) } : {}),
          })),
        };
      case 'comparison':
        return {
          ...element,
          left: {
            heading: stripCitationsForExport(element.left.heading),
            points: element.left.points
              .map(stripCitationsForExport)
              .filter(Boolean),
          },
          right: {
            heading: stripCitationsForExport(element.right.heading),
            points: element.right.points
              .map(stripCitationsForExport)
              .filter(Boolean),
          },
        };
      case 'timeline':
      case 'process':
        return {
          ...element,
          steps: element.steps.map((step) => ({
            title: stripCitationsForExport(step.title),
            ...(step.body ? { body: stripCitationsForExport(step.body) } : {}),
          })),
        };
      case 'statistic':
        return {
          ...element,
          value: stripCitationsForExport(element.value),
          label: stripCitationsForExport(element.label),
          ...(element.context
            ? { context: stripCitationsForExport(element.context) }
            : {}),
        };
      case 'quote':
        return {
          ...element,
          quote: stripCitationsForExport(element.quote),
          ...(element.attribution
            ? { attribution: stripCitationsForExport(element.attribution) }
            : {}),
        };
      case 'shape':
      default:
        return element;
    }
  };

  const cleanedNotes = scene.speakerNotes ?? scene.notes;
  return {
    ...scene,
    title: stripCitationsForExport(scene.title),
    ...(scene.subtitle
      ? { subtitle: stripCitationsForExport(scene.subtitle) }
      : {}),
    ...(cleanedNotes
      ? { speakerNotes: stripCitationsForExport(cleanedNotes) }
      : {}),
    notes: undefined,
    elements: scene.elements.map(cleanElement),
  };
}

@Injectable()
export class SlidesBuilderService {
  async buildPptxBuffer(
    content: unknown,
    presetOverride?: string,
  ): Promise<Buffer> {
    const deck: SlideDeck = resolveSlideDeck(content);
    const activeDesign =
      presetOverride && presetOverride in DESIGN_PRESETS
        ? resolveDesign({ preset: presetOverride as SlideDesignPreset })
        : deck.design;

    const pptx = new PptxGenJS();
    pptx.layout = 'LAYOUT_WIDE';
    pptx.author = 'memsystems';
    pptx.title = stripCitationsForExport(deck.title || 'Slides') || 'Slides';

    const theme = themeFromDesign(activeDesign);
    let sectionCount = 0;

    deck.slides.forEach((rawScene, index) => {
      const scene = cleanSceneForExport(rawScene);
      const pptSlide = pptx.addSlide();
      applyCanvasBase(pptSlide, theme, scene, index);

      let cursorY: number;
      if (
        scene.role === 'title' ||
        scene.role === 'section' ||
        scene.role === 'closing'
      ) {
        if (scene.role === 'section') sectionCount += 1;
        cursorY = addCoverOrDivider(
          pptSlide,
          theme,
          scene,
          scene.role === 'section' ? sectionCount : undefined,
        );
      } else {
        cursorY = addContentHeader(pptSlide, theme, scene);
      }

      const cursor = { y: Math.min(cursorY, 5.6) };
      for (const element of scene.elements) {
        if (cursor.y > 6.3) break;
        addElement(pptSlide, theme, element, scene.role, cursor);
      }

      if (scene.speakerNotes) {
        pptSlide.addNotes(scene.speakerNotes);
      }
    });

    const output = (await pptx.write({
      outputType: 'nodebuffer',
    })) as unknown;
    if (Buffer.isBuffer(output)) return output;
    if (output instanceof Uint8Array) return Buffer.from(output);
    if (typeof output === 'string') return Buffer.from(output, 'base64');
    return Buffer.from(output as ArrayBuffer);
  }
}
