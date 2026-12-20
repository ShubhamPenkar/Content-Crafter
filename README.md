# JodoCo Creator Studio

Create Instagram Reels and carousels from a topic or script.

## Setup

1. Install Node.js 20 or newer, then run `npm install`.
2. Copy `.env.example` to `.env` and add your keys.
3. Install [ffmpeg](https://ffmpeg.org/download.html), or put `ffmpeg` and `ffprobe` in `bin/`.
4. Run `npm run dev` and open http://localhost:3000.

For production: `npm run build`, then `npm start`. Keep the `src` folder, because exports are bundled from it.

## How reels are made

The code is in `src/reel-engine`:

| Step | File | Notes |
| --- | --- | --- |
| Topic to script | `server/writer.ts` | Needs a Gemini key. Offers three versions to choose from. |
| Script to shots | `server/shotList.ts` | Uses Gemini if a key is set. Otherwise your script is cut into shots. |
| Voiceover | `server/voice.ts` | Kokoro-82M, runs locally. Downloads about 90 MB on first use. |
| Footage | `server/footage.ts` | Pixabay, Pexels, or your own uploads. |
| Animated pictures | `scenes.ts`, `composition/Art.tsx` | Chosen from the spoken words and coloured from the brand accent. Each shot can use footage or an animated picture. |
| Music | `server/music.ts` | Six built-in styles, or your own uploads, which are kept in `media/music`. |
| Video | `composition/` | The same React code draws the preview and the MP4. |

## Calendar

The code is in `src/calendar`. Posts are kept in `media/calendar.json` and are part of "Back up everything". The app does not post to Instagram.

## How carousels are made

The code is in `src/carousel-engine`. No AI key is needed.

| Step | File | Notes |
| --- | --- | --- |
| Text to slides | `slides.ts` | A blank line starts a new slide. Lines starting with `-` become a list. |
| Drawing | `SlideView.tsx` | 1080 x 1350. The same React code draws the preview and the PNG. Long text shrinks to fit. |
| Pictures | `server.ts` | The reel illustrations, Pixabay photos, or your own uploads. |
| Downloads | `api.ts` | A zip of PNGs for Instagram, a PDF for LinkedIn, or one slide. |

## Backing up and sharing projects

Projects, brand settings and carousels are saved in the browser, so each person has their own, and clearing browser data deletes them. Click the project name to open Projects:

- The download button saves one project as a `.jodoco` file, with its carousel, brand, photos, and reel with clips and voiceover. Send it to a teammate, who clicks **Open file**.
- **Back up everything** saves every project and every reel on this computer.

Opening a file always adds copies and never replaces anything. Finished videos are not included, so export the reel again after opening. The code is in `src/project-engine/server.ts`.

Generated files are kept in `media/`, which is not committed.

Remotion is free for individuals and companies of up to 3 people. Larger companies need a [licence](https://www.remotion.dev/license).
