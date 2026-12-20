import type { SceneId } from './scenes';

/** Shared by the server pipeline, the Remotion composition and the studio UI. */

export const REEL_FPS = 30;
export const REEL_WIDTH = 1080;
export const REEL_HEIGHT = 1920;

export type ShotLayout = 'hook' | 'broll' | 'stat' | 'list' | 'cta';
/** Stock clips, or illustrated scenes in the brand's colours. */
export type ReelMode = 'footage' | 'animated';
export type CaptionStyle = 'pop' | 'box' | 'clean';
export type FontChoice = 'Montserrat' | 'Anton' | 'Poppins';
/** A built-in style, 'none', or the file name of an uploaded track. */
export type MusicStyle = 'upbeat' | 'dance' | 'hiphop' | 'inspiring' | 'lofi' | 'calm' | 'none' | (string & {});

/** Seconds, relative to the start of the shot. */
export interface Word {
  text: string;
  start: number;
  end: number;
}

export interface Clip {
  id: string;
  url: string;
  durationSec: number;
  source: 'pexels' | 'pixabay' | 'upload';
  /** Missing on clips saved before framing could be changed; those are already cropped to 9:16. */
  width?: number;
  height?: number;
  /** Which part of a wide clip stays in frame: 0 is the left edge, 1 the right. Default 0.5. */
  focusX?: number;
  credit?: string;
  creditUrl?: string;
}

export interface ClipCandidate {
  id: string;
  thumbnail: string;
  durationSec: number;
  credit: string;
  creditUrl: string;
}

export interface Shot {
  id: string;
  /** Spoken line. Captions come from this too. */
  line: string;
  layout: ShotLayout;
  /** Short headline for hook / list / cta layouts. */
  headline?: string;
  stat?: { value: string; label: string };
  items?: string[];
  /** Words to colour in the captions. */
  emphasis: string[];
  /** Stock footage queries, best first. */
  searches: string[];
  clips: Clip[];
  /** Overrides the reel's style for this shot. */
  visual?: ReelMode;
  /** Animated shots only. Chosen from the spoken line when missing. */
  scene?: SceneId;
  voiceUrl?: string;
  voiceHash?: string;
  words: Word[];
  start: number;
  duration: number;
}

export interface Brand {
  name: string;
  handle: string;
  logoUrl: string;
  accent: string;
  font: FontChoice;
  cta: string;
}

export type ReelStage = 'script' | 'voice' | 'footage' | 'music' | 'ready' | 'rendering' | 'error';

export interface Reel {
  id: string;
  /** Reels made before animated mode have none, which means footage. */
  mode?: ReelMode;
  topic: string;
  title: string;
  postCaption: string;
  hashtags: string[];
  brand: Brand;
  voice: string;
  speed: number;
  captionStyle: CaptionStyle;
  music: MusicStyle;
  musicUrl?: string;
  shots: Shot[];
  duration: number;
  status: { stage: ReelStage; progress: number; message: string; error?: string };
  warnings: string[];
  exportUrl?: string;
  /** True when something changed after the last export. */
  exportStale?: boolean;
  createdAt: string;
}

export const visualOf = (reel: Pick<Reel, 'mode'>, shot: Shot): ReelMode => shot.visual ?? reel.mode ?? 'footage';

/** What the library shows for each reel. */
export interface ReelSummary {
  id: string;
  title: string;
  mode: ReelMode | 'mixed';
  duration: number;
  createdAt: string;
  stage: ReelStage;
  message: string;
  exportUrl?: string;
  exportStale?: boolean;
  /** When the first shot is animated: that shot, enough to draw the cover. */
  cover?: Reel;
}

/** One of the script versions offered for a topic. */
export interface ScriptIdea {
  angle: string;
  headline: string;
  hook: string;
  script: string;
}

export const DEFAULT_BRAND: Brand = {
  name: 'JodoCo',
  handle: '@jodoco',
  logoUrl: '/brand/jodoco_logo_canonical.svg',
  accent: '#FF8C73',
  font: 'Montserrat',
  cta: "Let's Jodo",
};

export const MUSIC_STYLES = [
  { id: 'upbeat', label: 'Upbeat' },
  { id: 'dance', label: 'Dance' },
  { id: 'hiphop', label: 'Hip-hop' },
  { id: 'inspiring', label: 'Inspiring' },
  { id: 'lofi', label: 'Lo-fi' },
  { id: 'calm', label: 'Calm' },
] as const;

export const VOICES = [
  { id: 'af_heart', label: 'Heart · US female, warm' },
  { id: 'af_bella', label: 'Bella · US female, energetic' },
  { id: 'am_michael', label: 'Michael · US male' },
  { id: 'am_fenrir', label: 'Fenrir · US male, deep' },
  { id: 'bf_emma', label: 'Emma · UK female' },
  { id: 'bm_george', label: 'George · UK male' },
] as const;
