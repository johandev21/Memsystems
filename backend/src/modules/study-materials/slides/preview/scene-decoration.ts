import type { SlideDesign } from '../slides-design.types';

export function decorationSvg(design: SlideDesign): string {
  void design;
  // Anti-AI-slop: rely on open whitespace and typography instead of
  // decorative floating pills, circles, or hairlines stamped on every slide.
  return '';
}
