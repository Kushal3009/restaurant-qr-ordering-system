import { mkdir, rename, rm, readdir, stat } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { StaffError } from '../staff/staff.types.ts';

export const MAX_PHOTOS = 10;
export const MAX_PHOTO_BYTES = 20 * 1024 * 1024;
export const MAX_PHOTO_PIXELS = 40_000_000;
export interface ImageVariant { width: number; height: number; key: string; webpBytes: number; jpegBytes: number }
const mimeByFormat: Record<string, string> = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
export function imageStorage(root = process.env.MENU_UPLOAD_DIR || fileURLToPath(new URL('../../../uploads/menu', import.meta.url))) {
  const directory = resolve(root);
  const incoming = join(directory, 'incoming');
  const original = (id: string) => join(directory, 'originals', id, 'original');
  const display = (id: string, file: string) => join(directory, 'public', id, file);
  async function remove(id: string) {
    await Promise.all(['originals', 'public', 'work'].map(folder => rm(join(directory, folder, id), { recursive: true, force: true })));
  }
  async function inspect(path: string, claimedMime: string) {
    try {
      const metadata = await sharp(path, { limitInputPixels: MAX_PHOTO_PIXELS, failOn: 'warning' }).metadata();
      const mime = mimeByFormat[metadata.format];
      if (!mime || mime !== claimedMime || (metadata.pages || 1) > 1 || !metadata.width || !metadata.height) {
        throw new StaffError(415, 'Choose a still JPEG, PNG, or WebP photo. Animated images and other formats are not supported.');
      }
      const rotated = (metadata.orientation || 0) >= 5;
      return { mime, width: rotated ? metadata.height : metadata.width, height: rotated ? metadata.width : metadata.height };
    } catch (error) {
      if (error instanceof StaffError) throw error;
      throw new StaffError(415, 'This photo could not be read. Use a valid JPEG, PNG, or WebP image up to 40 megapixels.');
    }
  }
  async function generate(id: string, path: string, width: number): Promise<ImageVariant[]> {
    const work = join(directory, 'work', id);
    await mkdir(work, { recursive: true });
    await mkdir(join(directory, 'originals', id), { recursive: true });
    await mkdir(join(directory, 'public'), { recursive: true });
    await rename(path, original(id));
    const variants: ImageVariant[] = [];
    let lastWidth = 0;
    for (const target of [320, 800, 1600]) {
      const outputWidth = Math.min(width, target);
      if (outputWidth === lastWidth) continue;
      const pipeline = () => sharp(original(id), { limitInputPixels: MAX_PHOTO_PIXELS, failOn: 'warning' })
        .rotate().resize({ width: target, withoutEnlargement: true }).toColourspace('srgb');
      // Sharp strips EXIF and other input metadata unless explicitly preserved.
      const webp = await pipeline().webp({ quality: 82 }).toFile(join(work, `${target}.webp`));
      const jpeg = await pipeline().flatten({ background: '#ffffff' }).jpeg({ quality: 85, mozjpeg: true }).toFile(join(work, `${target}.jpg`));
      variants.push({ width: webp.width, height: webp.height, key: String(target), webpBytes: webp.size, jpegBytes: jpeg.size });
      lastWidth = webp.width;
    }
    await rename(work, join(directory, 'public', id));
    return variants;
  }
  async function oldFiles(folder: string, before: number) {
    const base = join(directory, folder);
    const entries = await readdir(base, { withFileTypes: true }).catch(error => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    const result: { name: string; path: string }[] = [];
    for (const entry of entries) {
      const path = join(base, entry.name);
      const info = await stat(path).catch(() => null);
      if (info && info.mtimeMs < before) result.push({ name: entry.name, path });
    }
    return result;
  }
  return { directory, incoming, original, display, inspect, generate, remove, oldFiles };
}
export type ImageStorage = ReturnType<typeof imageStorage>;
