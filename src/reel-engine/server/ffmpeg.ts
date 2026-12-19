import { execFile } from 'child_process';
import { ffmpegPath, ffprobePath, UserError } from './env';

function run(bin: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (!err) return resolve(stdout);
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        return reject(new UserError('ffmpeg was not found. Put it in the bin folder or set FFMPEG_PATH.'));
      }
      reject(new Error(stderr.trim().split('\n').slice(-3).join(' ') || err.message));
    });
  });
}

/** Crops to 9:16, conforms to 30fps and adds frequent keyframes so preview scrubbing stays smooth. */
export async function conformClip(input: string, output: string, maxSeconds = 10): Promise<number> {
  await run(ffmpegPath(), [
    '-y', '-v', 'error', '-i', input, '-t', String(maxSeconds),
    '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,fps=30,setsar=1',
    '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-g', '15',
    '-movflags', '+faststart', output,
  ]);
  return probeDuration(output);
}

export async function probeDuration(file: string): Promise<number> {
  const out = await run(ffprobePath(), ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  const seconds = parseFloat(out);
  if (!(seconds > 0)) throw new UserError('That file is not a readable video.');
  return seconds;
}

/** Normalises loudness to the -14 LUFS level social platforms play back at. */
export async function normaliseLoudness(input: string, output: string): Promise<void> {
  await run(ffmpegPath(), [
    '-y', '-v', 'error', '-i', input, '-c:v', 'copy',
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k',
    '-movflags', '+faststart', output,
  ]);
}

/** Saves one small still from near the start of a video. */
export async function grabFrame(source: string, out: string): Promise<void> {
  await run(ffmpegPath(), ['-y', '-v', 'error', '-ss', '0.3', '-i', source, '-frames:v', '1', '-vf', 'scale=360:-2', '-q:v', '4', out]);
}
