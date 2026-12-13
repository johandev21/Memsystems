import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { groundingModeSchema } from '../../../common/dto/shared-schemas';
import { MAX_NOTEBOOK_TITLE_LENGTH } from '../notebook-title';

export const createNotebookSchema = z.object({
  title: z
    .string()
    .min(1, 'Title is required')
    .max(
      MAX_NOTEBOOK_TITLE_LENGTH,
      `Title must be at most ${MAX_NOTEBOOK_TITLE_LENGTH} characters`,
    )
    .describe('Title of the notebook.'),
  description: z
    .string()
    .max(500, 'Description must be at most 500 characters')
    .optional()
    .describe('Optional short description of the notebook.'),
  icon: z
    .string()
    .max(50, 'Icon must be at most 50 characters')
    .optional()
    .describe('Optional icon identifier.'),
  folderId: z
    .string()
    .nullable()
    .optional()
    .describe('Library folder that should contain the notebook.'),
  groundingMode: groundingModeSchema.optional(),
});

export class CreateNotebookDto extends createZodDto(createNotebookSchema) {}
