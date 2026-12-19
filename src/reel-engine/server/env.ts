import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

export const ROOT = process.cwd();
export const MEDIA_DIR = process.env.REEL_MEDIA_DIR || path.join(ROOT, 'media');

export const dirs = {
  reels: path.join(MEDIA_DIR, 'reels'),
  clips: path.join(MEDIA_DIR, 'clips'),
  voice: path.join(MEDIA_DIR, 'voice'),
  music: path.join(MEDIA_DIR, 'music'),
  generated: path.join(MEDIA_DIR, 'generated'),
  searches: path.join(MEDIA_DIR, 'searches'),
  models: path.join(MEDIA_DIR, 'models'),
  exports: path.join(MEDIA_DIR, 'exports'),
  covers: path.join(MEDIA_DIR, 'covers'),
  photos: path.join(MEDIA_DIR, 'photos'),
};
Object.values(dirs).forEach((d) => fs.mkdirSync(d, { recursive: true }));

/** Reads .env on every call, so adding a key doesn't need a server restart. */
export function getKey(name: string): string | undefined {
  let value = process.env[name];
  try {
    value = dotenv.parse(fs.readFileSync(path.join(ROOT, '.env')))[name] || value;
  } catch {
    // no .env file
  }
  value = value?.trim();
  return !value || value.startsWith('MY_') ? undefined : value;
}

/** An error whose message is safe and useful to show to the user. */
export class UserError extends Error {}

function findBinary(name: string): string {
  const fromEnv = process.env[`${name.toUpperCase()}_PATH`];
  if (fromEnv) return fromEnv;
  const local = path.join(ROOT, 'bin', process.platform === 'win32' ? `${name}.exe` : name);
  return fs.existsSync(local) ? local : name;
}
export const ffmpegPath = () => findBinary('ffmpeg');
export const ffprobePath = () => findBinary('ffprobe');
