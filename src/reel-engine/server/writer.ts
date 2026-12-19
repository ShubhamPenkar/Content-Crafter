import { z } from 'zod';
import { Brand, ScriptIdea } from '../types';
import { UserError } from './env';
import { askGemini } from './gemini';

/** Shared with the storyboard prompt, which writes the script itself when there is none. */
export const SCRIPT_RULES = `- Shot 1 is the hook. Open mid-thought with a specific tension, surprising claim or direct call-out. Never "Did you know", "In today's world", "Let's dive in" or a greeting.
- One idea per reel. Each line earns the next one. Aim for 60-90 spoken words in total.
- Write for the ear: contractions, short sentences, concrete nouns. Use the vocabulary of someone who does this for a living.
- Never invent statistics, studies, quotes, prices or customer results. Use a number only if the source material contains it or it is simple common knowledge.
- The last line is the call to action: one specific step that follows naturally from the content.`;

const Ideas = z.object({
  ideas: z
    .array(
      z.object({
        angle: z.string().describe('The approach in 2-4 words, e.g. "Call out the mistake".'),
        headline: z.string().describe('Cover text, max 6 words. Not the same words as the hook.'),
        hook: z.string().describe('The first spoken sentence. 4-12 words.'),
        rest: z.string().describe('Everything spoken after the hook, as short sentences, ending with the call to action.'),
      })
    )
    .length(3),
});

const SYSTEM = `You write scripts for short vertical videos (Instagram Reels) that people actually finish.

${SCRIPT_RULES}

Write three versions of the same reel. Each must open in a clearly different way, for example calling out a mistake, telling a tiny story, or making a bold claim. Write only words to be spoken: no stage directions, emojis, hashtags or speaker names.`;

const words = (t: string) => t.trim().split(/\s+/).length;

export async function writeScripts(topic: string, notes: string, brand: Brand): Promise<ScriptIdea[]> {
  const prompt = `TOPIC: ${topic}
BRAND: ${brand.name}${brand.handle ? ` (${brand.handle})` : ''}. Preferred call to action: ${brand.cta || 'follow for more'}
${notes ? `\nDETAILS FROM THE USER. Treat these as the only facts you have:\n${notes}` : '\nThe user gave no other details, so do not make specific claims about the brand.'}`;
  const result = await askGemini(Ideas, SYSTEM, prompt, ({ ideas }) => {
    const long = ideas.find((i) => words(`${i.hook} ${i.rest}`) > 120);
    if (long) return `"${long.angle}" is too long. Keep every version under 90 words.`;
    if (new Set(ideas.map((i) => i.hook.toLowerCase())).size < 3) return 'The three hooks must be different.';
  });
  if (!result) throw new UserError('Gemini did not return usable scripts. Please try again.');
  return result.ideas.map((i) => ({
    angle: i.angle.trim(),
    headline: i.headline.trim().slice(0, 80),
    hook: i.hook.trim(),
    script: `${i.hook.trim().replace(/([^.!?…])$/, '$1.')} ${i.rest.trim()}`.replace(/\s+/g, ' '),
  }));
}
