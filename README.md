# JodoCo Creator Studio

Make Instagram Reels and carousels, and plan when to post them.

## Setup

1. Install [Node.js](https://nodejs.org) 20 or newer.
2. Download the code and install its packages:

   ```
   git clone https://github.com/ShubhamPenkar/Content-Crafter.git
   cd Content-Crafter
   npm install
   ```
3. Copy `.env.example` to `.env` and add your keys. All of them are optional:

   | Key | What it is for |
   | --- | --- |
   | `PIXABAY_API_KEY` | Free stock footage and photos. Without it, use animated reels or your own clips. |
   | `PEXELS_API_KEY` | A second source of footage, if you already have a key. |
   | `GEMINI_API_KEY` | Writing scripts from a topic. Without it, paste your own script. |
4. Install [ffmpeg](https://ffmpeg.org/download.html), then open a new terminal. On Windows: `winget install --id Gyan.FFmpeg -e`. Or put `ffmpeg` and `ffprobe` in a `bin` folder inside the project.
5. Run `npm run dev` and open http://localhost:3000.

The first reel takes longer, because the voice (about 90 MB) is downloaded once. If the computer has no Chrome or Edge, a small browser for exporting is downloaded too.

To get the latest version, stop the app, then run `git pull`, `npm install` and `npm run dev`.

For production: `npm run build`, then `npm start`. Keep the `src` folder, because exports are bundled from it.

## How reels are made

The code is in `src/reel-engine`:

| Step | File | Notes |
| --- | --- | --- |
| Topic to script | `server/writer.ts` | Needs a Gemini key. Offers three versions to choose from. |
| Script to shots | `server/shotList.ts` | Uses Gemini if a key is set. Otherwise your script is cut into shots. |
| Voiceover | `server/voice.ts` | Kokoro-82M, runs locally. Downloads about 90 MB on first use. |
| Footage | `server/footage.ts` | Pixabay, Pexels, or your own uploads. |
| Animated pictures | `scenes.ts`, `composition/Art.tsx` | Chosen from the spoken words and coloured from the brand accent. **Reel style** sets the whole reel to footage or animated. To mix them, switch single shots in the **Shots** list. |
| Music | `server/music.ts` | Six built-in styles, or your own uploads, which are kept in `media/music`. |
| Video | `composition/` | The same React code draws the preview and the MP4. |

## Calendar

The code is in `src/calendar`. Posts are kept in `media/calendar.json` and are part of "Back up everything". Each computer has its own calendar. The app does not post to Instagram.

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
