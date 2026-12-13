import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { MAX_NOTEBOOK_FOLDER_NAME_LENGTH } from '../notebook-title';

export const createLibraryFolderSchema = z.object({
  name: z
    .string()
    .min(1, 'Folder name is required')
    .max(
      MAX_NOTEBOOK_FOLDER_NAME_LENGTH,
      `Folder name must be at most ${MAX_NOTEBOOK_FOLDER_NAME_LENGTH} characters`,
    )
    .describe('Name of the library folder.'),
  parentId: z
    .string()
    .nullable()
    .optional()
    .describe('Parent library folder, or null for the library root.'),
});

export class CreateLibraryFolderDto extends createZodDto(
  createLibraryFolderSchema,
) {}
