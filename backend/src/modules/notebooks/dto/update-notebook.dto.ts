import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { groundingModeSchema } from '../../../common/dto/shared-schemas';
import { MAX_NOTEBOOK_TITLE_LENGTH } from '../notebook-title';

export const updateNotebookSchema = z.object({
  title: z
    .string()
    .min(1, 'Title is required')
    .max(
      MAX_NOTEBOOK_TITLE_LENGTH,
      `Title must be at most ${MAX_NOTEBOOK_TITLE_LENGTH} characters`,
    )
    .optional()
    .describe('New notebook title.'),
  description: z
    .string()
    .max(500)
    .nullable()
    .optional()
    .describe('New description, or null to clear it.'),
  icon: z
    .string()
    .max(50)
    .nullable()
    .optional()
    .describe('New icon identifier, or null to clear it.'),
  folderId: z
    .string()
    .nullable()
    .optional()
    .describe(
      'Library folder to move the notebook into, or null for the root.',
    ),
  groundingMode: groundingModeSchema.optional(),
  bannerFocalPoint: z
    .object({
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
    })
    .nullable()
    .optional()
    .describe('Focal point of the notebook banner, or null to reset it.'),
});

export class UpdateNotebookDto extends createZodDto(updateNotebookSchema) {}
