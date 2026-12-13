import { inArray, isNotNull, lt } from 'drizzle-orm';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as appSchema from '../../database/schema';
import {
  notebookFolders,
  notebooks,
  sourceFolders,
  sources,
  studyMaterialFolders,
  studyMaterials,
} from '../../database/schema';
import { JobQueueService } from '../jobs/job-queue.service';
import { StorageService } from '../storage/storage.service';
import { RETENTION_DAYS } from './trash-listing';

export async function cleanupSources(
  sourcesList: { id: string; s3Key: string | null }[],
  storageService: StorageService,
  jobQueue?: JobQueueService,
): Promise<void> {
  for (const s of sourcesList) {
    if (jobQueue) {
      await jobQueue.cancelByGroup(`source:${s.id}`).catch(() => {});
      await jobQueue.cancelByGroup(`source:${s.id}:processing`).catch(() => {});
    }
    if (s.s3Key) {
      await storageService.deleteObject(s.s3Key).catch(() => {});
    }
  }
}

export async function cleanupNotebookBanners(
  bannersList: {
    banner: string | null;
    bannerVariants?: {
      w240?: string;
      w480?: string;
      w960?: string;
      w1920?: string;
    } | null;
  }[],
  storageService: StorageService,
): Promise<void> {
  const bannerKeys = bannersList.flatMap((nb) => [
    nb.banner,
    nb.bannerVariants?.w240,
    nb.bannerVariants?.w480,
    nb.bannerVariants?.w960,
    nb.bannerVariants?.w1920,
  ]);
  await Promise.all(
    bannerKeys
      .filter((key): key is string => Boolean(key))
      .map((key) => storageService.deleteObject(key).catch(() => {})),
  );
}

export async function emptyAllTrash(
  db: NodePgDatabase<typeof appSchema>,
  storageService: StorageService,
  jobQueue?: JobQueueService,
): Promise<{ success: boolean; purged: boolean }> {
  const deletedSources = await db
    .select({ id: sources.id, s3Key: sources.s3Key })
    .from(sources)
    .where(isNotNull(sources.deletedAt));

  await cleanupSources(deletedSources, storageService, jobQueue);

  const deletedNotebooks = await db
    .select({
      id: notebooks.id,
      banner: notebooks.banner,
      bannerVariants: notebooks.bannerVariants,
    })
    .from(notebooks)
    .where(isNotNull(notebooks.deletedAt));

  await cleanupNotebookBanners(deletedNotebooks, storageService);

  if (deletedSources.length > 0) {
    await db.delete(sources).where(
      inArray(
        sources.id,
        deletedSources.map((s) => s.id),
      ),
    );
  }

  if (deletedNotebooks.length > 0) {
    await db.delete(notebooks).where(
      inArray(
        notebooks.id,
        deletedNotebooks.map((nb) => nb.id),
      ),
    );
  }

  await db.delete(studyMaterials).where(isNotNull(studyMaterials.deletedAt));
  await db
    .delete(studyMaterialFolders)
    .where(isNotNull(studyMaterialFolders.deletedAt));
  await db.delete(sourceFolders).where(isNotNull(sourceFolders.deletedAt));
  await db.delete(notebookFolders).where(isNotNull(notebookFolders.deletedAt));

  return { success: true, purged: true };
}

export async function purgeExpiredTrash(
  db: NodePgDatabase<typeof appSchema>,
  storageService: StorageService,
  jobQueue?: JobQueueService,
  retentionDays = RETENTION_DAYS,
): Promise<void> {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

  const expiredSources = await db
    .select({ id: sources.id, s3Key: sources.s3Key })
    .from(sources)
    .where(lt(sources.deletedAt, cutoff));

  await cleanupSources(expiredSources, storageService, jobQueue);

  if (expiredSources.length > 0) {
    await db.delete(sources).where(
      inArray(
        sources.id,
        expiredSources.map((s) => s.id),
      ),
    );
  }

  const expiredNotebooks = await db
    .select({
      id: notebooks.id,
      banner: notebooks.banner,
      bannerVariants: notebooks.bannerVariants,
    })
    .from(notebooks)
    .where(lt(notebooks.deletedAt, cutoff));

  await cleanupNotebookBanners(expiredNotebooks, storageService);

  if (expiredNotebooks.length > 0) {
    await db.delete(notebooks).where(
      inArray(
        notebooks.id,
        expiredNotebooks.map((nb) => nb.id),
      ),
    );
  }

  await db.delete(studyMaterials).where(lt(studyMaterials.deletedAt, cutoff));
  await db
    .delete(studyMaterialFolders)
    .where(lt(studyMaterialFolders.deletedAt, cutoff));
  await db.delete(sourceFolders).where(lt(sourceFolders.deletedAt, cutoff));
  await db.delete(notebookFolders).where(lt(notebookFolders.deletedAt, cutoff));
}
