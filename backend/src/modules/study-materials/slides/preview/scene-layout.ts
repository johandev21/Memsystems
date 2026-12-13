import { CONTENT_BOTTOM } from './preview.types';
import { designTokens, fitLines, textBlock } from './text-layout';
import type { ElementContext } from './element-context';
import { renderSceneElement } from './element-renderer';
import type { SlideDesign, SlideScene } from '../slides-design.types';

const CENTERED_ROLES: ReadonlySet<string> = new Set([
  'title',
  'section',
  'closing',
]);

export function renderSceneSlide(
  scene: SlideScene,
  index: number,
  total: number,
  design: SlideDesign,
): string {
  void total;
  const tokens = designTokens(design);
  const ctx: ElementContext = { tokens, design, maxY: CONTENT_BOTTOM };
  const center = CENTERED_ROLES.has(scene.role);

  const titleLines = fitLines(
    scene.title || `Slide ${index + 1}`,
    center ? 28 : 42,
    2,
  );
  const subtitleLines = scene.subtitle
    ? fitLines(scene.subtitle, center ? 56 : 68, 2)
    : [];

  let cursor: number;
  let svg = '';

  if (center) {
    cursor = scene.role === 'title' ? 270 : 240;
    const titleSize = scene.role === 'title' ? 60 : tokens.titleSize + 4;
    const titleLine = scene.role === 'title' ? 72 : tokens.titleSize + 14;
    svg += textBlock({
      x: 640,
      y: cursor,
      lines: titleLines,
      fontSize: titleSize,
      lineHeight: titleLine,
      fill: design.text,
      fontFamily: tokens.headingFont,
      bold: true,
      anchor: 'middle',
    });
    cursor += titleLines.length * titleLine + 16;
    if (subtitleLines.length > 0) {
      svg += textBlock({
        x: 640,
        y: cursor,
        lines: subtitleLines,
        fontSize: 26,
        lineHeight: 36,
        fill: design.muted,
        fontFamily: tokens.bodyFont,
        anchor: 'middle',
      });
      cursor += subtitleLines.length * 36 + 24;
    } else {
      cursor += 12;
    }
    const contentWidth = scene.role === 'title' ? 880 : 960;
    const contentX = Math.round(640 - contentWidth / 2);
    for (const element of scene.elements) {
      if (cursor >= CONTENT_BOTTOM) break;
      const rendered = renderSceneElement(
        element,
        ctx,
        contentX,
        cursor,
        contentWidth,
        true,
      );
      svg += rendered.svg;
      if (rendered.nextY === cursor && rendered.svg === '') break;
      cursor = rendered.nextY;
    }
    return svg;
  }

  // Open editorial layout: generous top margin, zero eyebrow collision, zero accent underline bar
  cursor = 128;
  svg += textBlock({
    x: 88,
    y: cursor,
    lines: titleLines,
    fontSize: tokens.titleSize,
    lineHeight: tokens.titleLine,
    fill: design.text,
    fontFamily: tokens.headingFont,
    bold: true,
  });
  cursor += titleLines.length * tokens.titleLine + 12;
  if (subtitleLines.length > 0) {
    svg += textBlock({
      x: 88,
      y: cursor,
      lines: subtitleLines,
      fontSize: 24,
      lineHeight: 32,
      fill: design.muted,
      fontFamily: tokens.bodyFont,
    });
    cursor += subtitleLines.length * 32 + 24;
  } else {
    cursor += 18;
  }

  const contentWidth = 1040;
  for (const element of scene.elements) {
    if (cursor >= CONTENT_BOTTOM) break;
    const rendered = renderSceneElement(
      element,
      ctx,
      88,
      cursor,
      contentWidth,
      false,
    );
    svg += rendered.svg;
    if (rendered.nextY === cursor && rendered.svg === '') break;
    cursor = rendered.nextY;
  }
  return svg;
}
