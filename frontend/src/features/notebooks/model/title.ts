export const MAX_NOTEBOOK_TITLE_LENGTH = 50;

export function clampNotebookTitle(value: string): string {
  return Array.from(value).slice(0, MAX_NOTEBOOK_TITLE_LENGTH).join("");
}
