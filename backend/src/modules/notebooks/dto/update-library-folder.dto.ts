import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { MAX_NOTEBOOK_FOLDER_NAME_LENGTH } from '../notebook-title';

export const updateLibraryFolderSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(
      MAX_NOTEBOOK_FOLDER_NAME_LENGTH,
      `Folder name must be at most ${MAX_NOTEBOOK_FOLDER_NAME_LENGTH} characters`,
    )
    .optional()
    .describe('New folder name.'),
  parentId: z
    .string()
    .nullable()
    .optional()
    .describe('New parent library folder, or null for the library root.'),
});

export class UpdateLibraryFolderDto extends createZodDto(
  updateLibraryFolderSchema,
) {}
