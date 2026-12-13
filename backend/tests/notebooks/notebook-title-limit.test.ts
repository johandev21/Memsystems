import { describe, expect, it } from 'vitest';
import { createNotebookSchema } from '../../src/modules/notebooks/dto/create-notebook.dto';
import { updateNotebookSchema } from '../../src/modules/notebooks/dto/update-notebook.dto';
import { createLibraryFolderSchema } from '../../src/modules/notebooks/dto/create-library-folder.dto';
import { updateLibraryFolderSchema } from '../../src/modules/notebooks/dto/update-library-folder.dto';
import { MAX_FOLDER_NAME_LENGTH } from '../../src/modules/notebooks/notebook-folder.service';
import {
  clampNotebookFolderName,
  clampNotebookTitle,
  MAX_NOTEBOOK_FOLDER_NAME_LENGTH,
  MAX_NOTEBOOK_TITLE_LENGTH,
} from '../../src/modules/notebooks/notebook-title';

describe('notebook and folder 50-character name limit', () => {
  it('exports 50 as the max length constants', () => {
    expect(MAX_NOTEBOOK_TITLE_LENGTH).toBe(50);
    expect(MAX_NOTEBOOK_FOLDER_NAME_LENGTH).toBe(50);
    expect(MAX_FOLDER_NAME_LENGTH).toBe(50);
  });

  it('accepts 50-character notebook titles and rejects 51-character titles in DTOs', () => {
    const okTitle = 'a'.repeat(50);
    const tooLongTitle = 'a'.repeat(51);

    expect(createNotebookSchema.safeParse({ title: okTitle }).success).toBe(
      true,
    );
    const createFail = createNotebookSchema.safeParse({ title: tooLongTitle });
    expect(createFail.success).toBe(false);
    if (!createFail.success) {
      expect(createFail.error.issues[0]?.message).toBe(
        'Title must be at most 50 characters',
      );
    }

    expect(updateNotebookSchema.safeParse({ title: okTitle }).success).toBe(
      true,
    );
    const updateFail = updateNotebookSchema.safeParse({ title: tooLongTitle });
    expect(updateFail.success).toBe(false);
    if (!updateFail.success) {
      expect(updateFail.error.issues[0]?.message).toBe(
        'Title must be at most 50 characters',
      );
    }
  });

  it('accepts 50-character folder names and rejects 51-character names in DTOs', () => {
    const okName = 'f'.repeat(50);
    const tooLongName = 'f'.repeat(51);

    expect(createLibraryFolderSchema.safeParse({ name: okName }).success).toBe(
      true,
    );
    const createFail = createLibraryFolderSchema.safeParse({
      name: tooLongName,
    });
    expect(createFail.success).toBe(false);
    if (!createFail.success) {
      expect(createFail.error.issues[0]?.message).toBe(
        'Folder name must be at most 50 characters',
      );
    }

    expect(updateLibraryFolderSchema.safeParse({ name: okName }).success).toBe(
      true,
    );
    const updateFail = updateLibraryFolderSchema.safeParse({
      name: tooLongName,
    });
    expect(updateFail.success).toBe(false);
    if (!updateFail.success) {
      expect(updateFail.error.issues[0]?.message).toBe(
        'Folder name must be at most 50 characters',
      );
    }
  });

  it('clamps notebook titles and folder names safely to 50 Unicode code points', () => {
    expect(clampNotebookTitle(`  ${'a'.repeat(80)}  `)).toBe('a'.repeat(50));
    expect(clampNotebookFolderName(`  ${'b'.repeat(80)}  `)).toBe(
      'b'.repeat(50),
    );

    const emoji = '😀'.repeat(60);
    const clampedTitle = clampNotebookTitle(emoji);
    expect(Array.from(clampedTitle)).toHaveLength(50);
    expect(clampedTitle).toBe('😀'.repeat(50));

    const clampedFolder = clampNotebookFolderName(emoji);
    expect(Array.from(clampedFolder)).toHaveLength(50);
    expect(clampedFolder).toBe('😀'.repeat(50));
  });
});
