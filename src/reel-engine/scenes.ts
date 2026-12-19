import type { ReelMode, Shot } from './types';

/** Every animated picture, its name in the studio, and the spoken words that call for it. Earlier rows win. */
export const SCENES = [
  { id: 'shout', label: 'Megaphone', match: /^(shout|yell|loud|announce|promot|launch)/ },
  { id: 'search', label: 'Searching for a person', match: /^(find|found|search|discover|look|hire|right)/ },
  { id: 'listen', label: 'Listening', match: /^(listen|hear|music|podcast|audio|sound)/ },
  { id: 'money', label: 'Money', match: /^(paid|pay|fund|money|cash|earn|sales?$|sell|revenue|profit|price|cost|budget|cheap|expensive)/ },
  { id: 'growth', label: 'Growth chart', match: /^(grow|grew|increase|rise|result|scale|boost|doubl|tripl|success|win|best)/ },
  { id: 'feed', label: 'Scrolling feed', match: /^(instagram|scroll|feed|phone|reels?$|app$|online|post)/ },
  { id: 'skip', label: 'Skipped ads', match: /^(ads?$|advert|banner|skip|ignor|past$|boring|spam)/ },
  { id: 'coffee', label: 'Coffee', match: /^(coffee|cafe|latte|espresso|barista|tea$|menu|cake|steam|pour|food|restaurant)/ },
  { id: 'trust', label: 'Two friends talking', match: /^(trust|friend|recommend|genuine|authentic|honest|people$)/ },
  { id: 'product', label: 'Product reveal', match: /^(product|packag|order|box|gift|buy|shopping|new$|show)/ },
  { id: 'film', label: 'Camera', match: /^(film|video|camera|record|shoot|photo|picture|content)/ },
  { id: 'creator', label: 'Creator talking', match: /^(creator|influencer|ugc|talk|vlog|storyt|speak|voice)/ },
  { id: 'audience', label: 'Audience reacting', match: /^(audience|follower|viewer|customer|attention|reach|communit|crowd|everyone|everybody|notice|guests?$)/ },
  { id: 'shop', label: 'Shop front', match: /^(brand|business|shop|store|compan|local|owner|startup)/ },
  { id: 'time', label: 'Clock', match: /^(time|hour|minute|second|day|today|week|month|year|morning|night|fast|quick|slow|late|now$|wait)/ },
  { id: 'place', label: 'Map pin', match: /^(visit|place|city|near|location|travel|where|here$|come)/ },
  { id: 'message', label: 'Chat messages', match: /^(message|chat|comment|dms?$|reply|ask|question|call|email|contact|say|tell)/ },
  { id: 'idea', label: 'Light bulb', match: /^(idea|think|know|learn|secret|tip|trick|creativ|strateg|plan|campaign|smart|simple|because)/ },
  { id: 'views', label: 'Eye', match: /^(view|watch|see|seen|eye|visib)/ },
  { id: 'join', label: 'Puzzle pieces joining', match: /^(join|together|partner|connect|match|collab|team|agency|jodo|we$|both|fit)/ },
  { id: 'love', label: 'Hearts', match: /^(love|like|viral|engag|happy|enjoy|favou?rite|amazing|beautiful|real$)/ },
  { id: 'word', label: 'Big moving text', match: /(?!)/ },
] as const;

export type SceneId = (typeof SCENES)[number]['id'];
export const SCENE_IDS = SCENES.map((s) => s.id) as [SceneId, ...SceneId[]];

export interface ScenePick {
  id: SceneId;
  /** Seconds into the shot when the matching word is spoken. */
  at: number;
}

const bare = (t: string) => t.toLowerCase().replace(/[^a-z]/g, '');

/** Chooses a picture per shot. Prefers ones this reel has not used yet. Shots showing footage don't use one up. */
export function pickScenes(shots: Shot[], mode: ReelMode = 'animated'): ScenePick[] {
  const isDrawn = (s: Shot) => (s.visual ?? mode) === 'animated' && s.layout !== 'cta';
  const used = new Set<SceneId>(shots.flatMap((s) => (s.scene && isDrawn(s) ? [s.scene] : [])));
  let previous: SceneId | undefined;
  return shots.map((shot) => {
    const hits = SCENES.flatMap((s) => {
      const word = shot.words.find((w) => s.match.test(bare(w.text)));
      return word ? [{ id: s.id as SceneId, at: word.start }] : [];
    });
    const key = shot.words.find((w) => shot.emphasis.includes(bare(w.text)));
    const pick: ScenePick = shot.scene
      ? { id: shot.scene, at: hits.find((h) => h.id === shot.scene)?.at ?? key?.start ?? 0.2 }
      : hits.find((h) => !used.has(h.id)) ?? hits.find((h) => h.id !== previous) ?? { id: 'word', at: key?.start ?? 0.2 };
    if (isDrawn(shot)) {
      used.add(pick.id);
      previous = pick.id;
    }
    return pick;
  });
}
