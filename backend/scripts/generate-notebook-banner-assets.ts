import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const WIDTHS = [240, 480, 960, 1920] as const;
const INPUT_DIR = path.resolve(process.argv[2] ?? '');
if (!process.argv[2]) {
  throw new Error('Provide the directory containing the original banner JPEGs.');
}
const OUTPUT_DIR = path.resolve(
  __dirname,
  '../../frontend/public/notebook-banners',
);
// Preserve existing preset IDs so notebooks retain a valid banner.
const PRESETS: Record<string, string> = {
  'abstract-watercolor': 'fluid-painting',
  'blurred-bokeh-lights': 'blue-moon',
  'calm-ocean-waves-aerial': 'blue-wave',
  'green-leaves': 'farmlands',
  'minimal-marble-texture': 'rishikesh',
  'misty-mountains-landscape': 'lush-mountains',
  'paper-texture': 'mist-sunset',
  'sand-dunes': 'desert',
  stars: 'nebula',
  'snow-mountains': 'snow-mountains',
};

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  for (const [id, source] of Object.entries(PRESETS)) {
    for (const width of WIDTHS) {
      await sharp(path.join(INPUT_DIR, `${source}.jpg`))
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toFile(path.join(OUTPUT_DIR, `${id}-${width}w.webp`));
    }
  }
  console.log(
    `Generated ${Object.keys(PRESETS).length * WIDTHS.length} color notebook banner variants.`,
  );
}

main().catch((error) => {
  console.error('Notebook banner generation failed:', error);
  process.exit(1);
});
