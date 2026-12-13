import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import pg from 'pg';
import sharp from 'sharp';

dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

const VARIANT_WIDTHS = [240, 480, 960, 1920] as const;
const WEBP_QUALITY = 80;

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }
  const storageRoot = path.resolve(
    process.env.DEV_STORAGE_DIR || path.resolve(__dirname, '../dev-storage'),
  );

  const client = new pg.Client(databaseUrl);
  await client.connect();

  try {
    const { rows } = await client.query<{
      id: string;
      banner: string | null;
      banner_variants: Record<string, string> | null;
    }>(
      `SELECT id, banner, banner_variants
       FROM notebooks
       WHERE banner IS NOT NULL
         AND banner NOT LIKE 'preset:%'
         AND banner_variants IS NULL`,
    );

    let updated = 0;
    for (const row of rows) {
      if (!row.banner) continue;
      const sourcePath = path.resolve(storageRoot, row.banner);
      if (!sourcePath.startsWith(storageRoot) || !fs.existsSync(sourcePath)) {
        continue;
      }

      const ext = path.extname(row.banner);
      const baseKey = ext ? row.banner.slice(0, -ext.length) : row.banner;
      const variantKeys: Record<string, string> = {};

      for (const width of VARIANT_WIDTHS) {
        const key = `${baseKey}-${width}w.webp`;
        const targetPath = path.resolve(storageRoot, key);
        await sharp(sourcePath)
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: WEBP_QUALITY })
          .toFile(targetPath);
        variantKeys[`w${width}`] = key;
      }

      await client.query(
        `UPDATE notebooks SET banner_variants = $1::jsonb WHERE id = $2`,
        [JSON.stringify(variantKeys), row.id],
      );
      console.log(`Backfilled WebP variants for notebook ${row.id} (${row.banner})`);
      updated++;
    }

    console.log(`Backfill complete: ${updated} notebook(s) updated.`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Banner variant backfill failed:', err);
  process.exit(1);
});
