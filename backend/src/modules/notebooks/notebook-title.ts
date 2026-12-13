export const MAX_NOTEBOOK_TITLE_LENGTH = 50;
export const MAX_NOTEBOOK_FOLDER_NAME_LENGTH = 50;

export function clampNotebookTitle(value: string): string {
  return Array.from(value.trim()).slice(0, MAX_NOTEBOOK_TITLE_LENGTH).join('');
}

export function clampNotebookFolderName(value: string): string {
  return Array.from(value.trim())
    .slice(0, MAX_NOTEBOOK_FOLDER_NAME_LENGTH)
    .join('');
}
