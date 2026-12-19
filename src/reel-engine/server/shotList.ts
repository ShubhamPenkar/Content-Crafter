import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { Brand, Shot, ShotLayout } from '../types';
import { getKey, UserError } from './env';

const ShotPlan = z.object({
  line: z.string().min(1).describe('Exact words spoken in this shot. 4-14 words.'),
  layout: z.enum(['hook', 'broll', 'stat', 'list', 'cta']),
  headline: z.string().optional().describe('On-screen headline, max 6 words. Required for hook, list and cta.'),
  statValue: z.string().optional().describe('For stat only. A number that is spoken in this line, e.g. "73%".'),
  statLabel: z.string().optional().describe('For stat only. 2-5 words.'),
  items: z.array(z.string()).optional().describe('For list only. 2-4 items of 1-4 words.'),
  emphasis: z.array(z.string()).describe('1-2 single words from the line to highlight.'),
  searches: z.array(z.string()).min(1).describe('2-3 stock footage searches, 2-4 words each, most specific first.'),
});
const Plan = z.object({
  title: z.string(),
  postCaption: z.string().describe('Instagram caption, 1-3 short sentences.'),
  hashtags: z.array(z.string()),
  shots: z.array(ShotPlan).min(4).max(18),
});
export type ReelPlan = { title: string; postCaption: string; hashtags: string[]; shots: Shot[] };

const SYSTEM = `You write and storyboard short vertical videos (Instagram Reels) that people actually finish.

SCRIPT
- Shot 1 is the hook. Open mid-thought with a specific tension, surprising claim or direct call-out. Never "Did you know", "In today's world", "Let's dive in" or a greeting.
- One idea per reel. Each line earns the next one. Aim for 60-90 spoken words in total.
- Write for the ear: contractions, short sentences, concrete nouns. Use the vocabulary of someone who does this for a living.
- Never invent statistics, studies, quotes, prices or customer results. Use a number only if the source material contains it or it is simple common knowledge.
- The last shot is the cta: one specific action that follows naturally from the content.

SHOTS
- 8 to 14 shots, 4-14 spoken words each. Break sentences across shots where a cut adds energy.
- Use "broll" for most shots. Use "stat" only when the line speaks a number. Use "list" at most once. Use "hook" only first and "cta" only last.

FOOTAGE SEARCHES
- Describe something a camera can film: a subject doing an action in a place. "barista steaming milk", never "quality" or "success".
- Show what the line means, not a literal pun on its words. Vary framing: hands close-up, face, wide, over-the-shoulder.
- Keep people and settings consistent with the topic. No text, logos or brand names.`;

async function planWithGemini(apiKey: string, topic: string, script: string, brand: Brand): Promise<z.infer<typeof Plan>> {
  const ai = new GoogleGenAI({ apiKey });
  const source = script
    ? `SCRIPT SUPPLIED BY THE USER. Keep its meaning, facts and voice. Tighten the wording only where it would sound stiff aloud:\n${script}`
    : 'No script supplied. Write one from the topic.';
  let feedback = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await ai.models.generateContent({
      model: getKey('GEMINI_MODEL') || 'gemini-3.8-flash',
      contents: `TOPIC: ${topic}\nBRAND: ${brand.name} (${brand.handle}). Preferred call to action: ${brand.cta}\n\n${source}${feedback}`,
      config: {
        systemInstruction: SYSTEM,
        temperature: 0.9,
        responseMimeType: 'application/json',
        responseJsonSchema: z.toJSONSchema(Plan),
      },
    });
    try {
      return Plan.parse(JSON.parse(res.text || ''));
    } catch (e: any) {
      feedback = `\n\nYour previous answer was invalid (${String(e.message).slice(0, 400)}). Return corrected JSON.`;
    }
  }
  throw new UserError('Gemini returned an unusable storyboard twice. Please try again.');
}

const STOP = new Set(
  `a an the and or but if so then than that this these those is are was were be been being am do does did done has have had having i you he she it we they me him her us them my your his its our their what which who whom how when where why not no yes to of in on at by for with from into onto about over under up down out off again just really very much many more most some any every each all both few can could will would shall should may might must dont cant wont isnt arent youre theyre its lets get got make makes made go goes going thing things way ways stop start because while show keep film post watch ask tell try use take give put say said look first then one two three nobody everybody someone open opens real own straight past time already find let let's attention beats`.split(' ')
);
const clean = (w: string) => w.toLowerCase().replace(/[^a-z0-9%$]/g, '');

function keywords(text: string, max: number): string[] {
  return [...new Set(text.replace(/['’]/g, '').split(/\s+/).map(clean).filter((w) => w.length > 2 && !STOP.has(w) && !/\d/.test(w)))].slice(0, max);
}

/** Stock sites have no footage of abstract ideas, so common marketing words map to something that can be filmed. */
const VISUALS: [RegExp, string[]][] = [
  [/^(skip(s|ped)?|ignore[sd]?|scroll(s|ed|ing)?|instagram|reels?|feed|phone)$/, ['woman smartphone', 'hand smartphone', 'man smartphone']],
  [/^(creators?|influencers?|ugc)$/, ['vlogger', 'podcast microphone', 'woman smartphone tripod', 'photographer camera']],
  [/^(paid|pay(s|ing)?|funded|money|budgets?|sales|revenue|profit)$/, ['woman money', 'credit card', 'counting cash']],
  [/^(products?|packag(e|es|ing)|orders?)$/, ['cosmetics woman', 'woman shopping', 'cardboard box']],
  [/^(ads?|adverts?|banners?|advertising)$/, ['times square', 'billboard night', 'neon sign city']],
  [/^(audiences?|followers?|viewers?|views?|reach|customers?)$/, ['crowd street', 'people smartphone', 'people crosswalk']],
  [/^(trust(s|ed)?|genuine|authentic|friends?|recommend(s|ed|ations?)?)$/, ['friends laughing', 'friends conversation', 'woman smiling']],
  [/^(partner(s|ships?)?|deals?|collab(s|orations?)?|agency|jodoco|jodo|we)$/, ['handshake business', 'teamwork office', 'meeting office']],
  [/^(brands?|business(es)?|company|companies|shops?|stores?)$/, ['shop store', 'entrepreneur laptop', 'barista']],
  [/^(win(s|ning)?|grow(s|th|ing)?|grew|success|viral|results?|attention)$/, ['concert crowd', 'celebration people', 'woman happy']],
  [/^(campaigns?|strategy|plan(s|ning)?|marketing|brief|content)$/, ['brainstorming', 'laptop typing', 'planning notebook']],
];
const visualSearches = (line: string, turn: number) => {
  const words = line.toLowerCase().match(/[a-z]+/g) ?? [];
  return VISUALS.filter(([match]) => words.some((w) => match.test(w))).map(([, options]) => options[turn % options.length]);
};

/** Without a Gemini key, the user's own script is cut into shots. Nothing is invented. */
export function planFromScript(topic: string, script: string, brand: Brand): z.infer<typeof Plan> {
  const sentences = script.replace(/\s+/g, ' ').split(/(?<=[.!?]["'”’)]?)\s+/).map((s) => s.trim()).filter(Boolean);
  const lines: string[] = [];
  for (const sentence of sentences) {
    let words = sentence.split(' ');
    while (words.length > 13) {
      // Prefer to cut after a comma or dash, otherwise before a conjunction, otherwise near the middle.
      const range = [...Array(words.length).keys()].filter((i) => i >= 4 && i <= 11 && words.length - i >= 3);
      const cut =
        range.filter((i) => /[,;:—–]$/.test(words[i - 1])).pop() ??
        range.filter((i) => /^(and|but|so|because|while|when|that|which|with|to)$/i.test(words[i])).pop() ??
        Math.min(10, Math.ceil(words.length / 2));
      lines.push(words.slice(0, cut).join(' '));
      words = words.slice(cut);
    }
    lines.push(words.join(' '));
  }
  if (lines.length < 3) throw new UserError('That script is too short. Write at least three sentences, or add a Gemini key to have one written for you.');
  if (lines.length > 24) throw new UserError('That script is too long for a reel. Keep it under about 180 words.');

  const topicWords = keywords(topic, 3).join(' ');
  const shots = lines.map((line, i) => {
    const key = keywords(line, 4);
    // Words with a mapped picture are not searched literally: "reel" finds film projectors.
    const literal = key.filter((w) => !VISUALS.some(([match]) => match.test(w)));
    const num = line.match(/[$₹€£]?\d[\d,.]*\d?\s?(?:%|x\b|k\b|m\b)?/i)?.[0].trim().replace(/[,.]$/, '');
    const layout: ShotLayout = i === 0 ? 'hook' : i === lines.length - 1 ? 'cta' : num && /[%$₹€£xkm]/i.test(num) ? 'stat' : 'broll';
    return {
      line,
      layout,
      headline: layout === 'hook' ? topic : layout === 'cta' ? brand.cta : undefined,
      statValue: layout === 'stat' ? num : undefined,
      statLabel: layout === 'stat' ? key.slice(0, 3).join(' ') : undefined,
      emphasis: [...key].sort((a, b) => b.length - a.length).slice(0, 1),
      searches: [...new Set([literal.slice(0, 2).join(' '), ...visualSearches(line, i), ...literal, ...visualSearches(topic, i), topicWords, ['people city', 'woman laptop', 'friends'][i % 3]])].filter((s) => s.length > 2),
    };
  });
  return { title: topic, postCaption: lines[0], hashtags: keywords(topic, 4).map((k) => `#${k}`), shots };
}

export async function createPlan(topic: string, script: string, brand: Brand): Promise<ReelPlan> {
  const key = getKey('GEMINI_API_KEY');
  if (!key && !script) {
    throw new UserError('Paste a script, or add GEMINI_API_KEY to the .env file to have one written from the topic.');
  }
  const plan = key ? await planWithGemini(key, topic, script, brand) : planFromScript(topic, script, brand);
  const last = plan.shots.length - 1;
  const shots = plan.shots.map((s, i): Shot => {
    let layout: ShotLayout = i === 0 ? 'hook' : i === last ? 'cta' : s.layout === 'hook' || s.layout === 'cta' ? 'broll' : s.layout;
    const digits = (t: string) => t.replace(/\D/g, '');
    // A stat card must show a number that is actually spoken.
    if (layout === 'stat' && !(s.statValue && digits(s.statValue) && digits(s.line).includes(digits(s.statValue)))) layout = 'broll';
    if (layout === 'list' && !(s.items && s.items.length > 1)) layout = 'broll';
    return {
      id: `s${i + 1}`,
      line: s.line.trim(),
      layout,
      headline: s.headline || (layout === 'hook' ? plan.title : layout === 'cta' ? brand.cta : undefined),
      stat: layout === 'stat' ? { value: s.statValue!, label: s.statLabel || '' } : undefined,
      items: layout === 'list' ? s.items!.slice(0, 4) : undefined,
      emphasis: s.emphasis.map(clean),
      searches: s.searches,
      clips: [],
      words: [],
      start: 0,
      duration: 0,
    };
  });
  return {
    title: plan.title,
    postCaption: plan.postCaption,
    hashtags: plan.hashtags.map((h) => `#${h.replace(/^#/, '').replace(/\s+/g, '')}`).slice(0, 8),
    shots,
  };
}
