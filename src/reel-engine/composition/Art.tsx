import React, { useId } from 'react';
import { interpolate, spring } from 'remotion';
import { SceneId } from '../scenes';
import { Palette } from './palette';

/** Each picture is drawn in a 900x900 box with 0,0 at its centre. */
export interface ArtProps {
  f: number;
  fps: number;
  /** Frame at which the key word is spoken. */
  hit: number;
  c: Palette;
  bg: string;
  word: string;
  font: { family: string; weight: number };
}

const W = 10;
const RED = '#FF5C6C';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const pop = (a: ArtProps, at: number, damping = 11) => spring({ frame: a.f - at, fps: a.fps, config: { damping, stiffness: 190, mass: 0.6 } });
const ramp = (f: number, from: number, to: number) => interpolate(f, [from, to], [0, 1], { ...clamp, easing: (x) => 1 - (1 - x) ** 3 });
const wave = (f: number, period: number, size = 1) => Math.sin((f / period) * Math.PI * 2) * size;
/** 0 to 1, repeating. Staggered by `offset`, and safe before frame 0. */
const loop = (f: number, length: number, offset = 0) => ((((f + offset) % length) + length) % length) / length;

const G: React.FC<{ x?: number; y?: number; s?: number; r?: number; o?: number; children: React.ReactNode }> = ({ x = 0, y = 0, s = 1, r = 0, o = 1, children }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${Math.max(0, s)})`} opacity={o}>{children}</g>
);

const HEART = 'M0 34 C-64 -12 -40 -56 -12 -46 C-4 -43 0 -34 0 -30 C0 -34 4 -43 12 -46 C40 -56 64 -12 0 34 Z';
const Heart: React.FC<{ x: number; y: number; s: number; fill: string; ink: string; r?: number; o?: number }> = ({ fill, ink, ...g }) => (
  <G {...g}><path d={HEART} fill={fill} stroke={ink} strokeWidth={W} strokeLinejoin="round" /></G>
);
const Spark: React.FC<{ x: number; y: number; s: number; fill: string; ink: string; r?: number }> = ({ fill, ink, ...g }) => (
  <G {...g}><path d="M0 -50 Q8 -8 50 0 Q8 8 0 50 Q-8 8 -50 0 Q-8 -8 0 -50 Z" fill={fill} stroke={ink} strokeWidth={W * 0.8} strokeLinejoin="round" /></G>
);

const PEOPLE = [
  { skin: '#F2B48C', hair: '#3A2320', cut: 'long' },
  { skin: '#8D5A3B', hair: '#1B1414', cut: 'curly' },
  { skin: '#FFD3B0', hair: '#C9702F', cut: 'bun' },
  { skin: '#C98A5E', hair: '#231815', cut: 'short' },
  { skin: '#6F432A', hair: '#120D0D', cut: 'short' },
  { skin: '#E8A77C', hair: '#5B3522', cut: 'curly' },
] as const;

interface PersonProps {
  a: ArtProps;
  i: number;
  x?: number;
  y?: number;
  s?: number;
  shirt: string;
  mood?: 'talk' | 'smile' | 'calm' | 'wow' | 'sad';
  look?: number;
}
const Person: React.FC<PersonProps> = ({ a, i, shirt, mood = 'smile', look = 0, ...g }) => {
  const p = PEOPLE[i % PEOPLE.length];
  const ink = a.c.ink;
  const blink = loop(a.f, 74, i * 23) < 0.05 ? 0.12 : 1;
  const open = mood === 'talk' ? 7 + 13 * Math.abs(wave(a.f + i * 3, 13)) * (0.5 + 0.5 * Math.abs(wave(a.f, 31))) : mood === 'wow' ? 20 : 0;
  const nod = wave(a.f + i * 9, mood === 'talk' ? 26 : 50, mood === 'talk' ? 4 : 2);
  const line = { stroke: ink, strokeWidth: W, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <G {...g}>
      {p.cut === 'long' && <path d="M-100 -20 C-112 -140 112 -140 100 -20 L112 130 L-112 130 Z" fill={p.hair} {...line} transform={`rotate(${nod * 0.5})`} />}
      <path d="M-165 260 C-165 130 -90 112 0 112 C90 112 165 130 165 260 Z" fill={shirt} {...line} />
      <path d="M-32 70 L-32 122 Q0 150 32 122 L32 70 Z" fill={p.skin} {...line} />
      <g transform={`rotate(${nod} 0 80)`}>
        {p.cut === 'bun' && <circle cx={0} cy={-128} r={42} fill={p.hair} {...line} />}
        {p.cut === 'curly' &&
          [[-80, -50], [-62, -98], [-10, -122], [44, -110], [80, -62], [92, -6], [-94, 0]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={44} fill={p.hair} {...line} />)}
        <path d="M-82 -30 C-82 -110 82 -110 82 -30 L82 14 C82 74 40 100 0 100 C-40 100 -82 74 -82 14 Z" fill={p.skin} {...line} />
        <path
          d={
            p.cut === 'short'
              ? 'M-90 -22 C-100 -128 100 -136 90 -22 C70 -34 66 -62 40 -66 C0 -50 -50 -56 -70 -60 C-72 -44 -80 -30 -90 -22 Z'
              : 'M-88 -14 C-96 -124 96 -124 88 -14 C76 -52 40 -74 6 -78 C-30 -72 -74 -54 -88 -14 Z'
          }
          fill={p.hair}
          {...line}
        />
        <g transform={`translate(${look * 9} 0)`}>
          {mood === 'calm' ? (
            <path d="M-46 6 Q-32 20 -18 6 M18 6 Q32 20 46 6" fill="none" {...line} />
          ) : (
            <>
              <ellipse cx={-32} cy={4} rx={10} ry={13 * blink} fill={ink} />
              <ellipse cx={32} cy={4} rx={10} ry={13 * blink} fill={ink} />
            </>
          )}
          {mood === 'sad' && <path d="M-52 -26 L-20 -38 M52 -26 L20 -38" fill="none" {...line} />}
          {mood === 'sad' ? <path d="M-24 66 Q0 42 24 66" fill="none" {...line} /> : open ? <ellipse cx={0} cy={54} rx={mood === 'wow' ? 17 : 25} ry={open} fill="#7A1F2B" stroke={ink} strokeWidth={8} /> : <path d="M-26 44 Q0 70 26 44" fill="none" {...line} />}
          <ellipse cx={-58} cy={36} rx={14} ry={9} fill="#FF6B6B" opacity={0.35} />
          <ellipse cx={58} cy={36} rx={14} ry={9} fill="#FF6B6B" opacity={0.35} />
        </g>
      </g>
    </G>
  );
};

const Bubble: React.FC<{ a: ArtProps; x: number; y: number; s: number; w: number; fill: string; flip?: boolean; children?: React.ReactNode }> = ({ a, x, y, s, w, fill, flip, children }) => {
  const h = w / 2;
  const tail = flip ? `H${h - 50} L${h - 50} 104 L${h - 110} 60` : `H${-h + 110} L${-h + 50} 104 V60`;
  return (
    <G x={x} y={y} s={s}>
      <path
        d={`M${-h + 40} -70 H${h - 40} Q${h} -70 ${h} -30 V20 Q${h} 60 ${h - 40} 60 ${tail} H${-h + 40} Q${-h} 60 ${-h} 20 V-30 Q${-h} -70 ${-h + 40} -70 Z`}
        fill={fill}
        stroke={a.c.ink}
        strokeWidth={W}
        strokeLinejoin="round"
      />
      {children}
    </G>
  );
};

/** Keeps a colour visible when it happens to match the scene behind it. */
const on = (a: ArtProps, color: string, instead: string) => (color === a.bg ? instead : color);

const Feed: React.FC<ArtProps> = (a) => {
  const id = useId().replace(/\W/g, '');
  const { f, c } = a;
  const step = 17;
  const n = Math.floor(Math.max(0, f) / step);
  const k = ramp(Math.max(0, f) % step, 2, 13);
  const scroll = (n + k) * 330;
  const fills = [c.alt, c.accent, c.sun, c.alt2];
  return (
    <G y={(1 - pop(a, -4)) * 500} r={-5 + wave(f, 90, 2)}>
      <rect x={-212} y={-422} width={424} height={844} rx={68} fill={c.ink} stroke="#fff" strokeWidth={8} />
      <clipPath id={id}><rect x={-182} y={-392} width={364} height={784} rx={42} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <rect x={-190} y={-400} width={380} height={800} fill="#fff" />
        {Array.from({ length: 4 }, (_, j) => {
          const i = n + j;
          const isAd = i % 3 === 1;
          return (
            <g key={i} transform={`translate(0 ${-370 + i * 330 - scroll})`}>
              <circle cx={-142} cy={30} r={20} fill={fills[(i + 1) % 4]} />
              <rect x={-108} y={20} width={130} height={18} rx={9} fill="#D9D5DE" />
              <rect x={-166} y={64} width={332} height={196} rx={24} fill={isAd ? '#E4E1E8' : fills[i % 4]} />
              {isAd ? (
                <text x={0} y={196} textAnchor="middle" fontFamily={a.font.family} fontWeight={a.font.weight} fontSize={96} fill="#A9A4B5">AD</text>
              ) : i % 2 ? (
                <path d="M-30 122 L46 162 L-30 202 Z" fill="#fff" stroke="#fff" strokeWidth={14} strokeLinejoin="round" />
              ) : (
                <><circle cx={0} cy={140} r={34} fill="#fff" /><path d="M-70 260 C-70 178 70 178 70 260 Z" fill="#fff" /></>
              )}
              <G x={-146} y={292} s={0.42}><path d={HEART} fill={isAd ? '#D9D5DE' : RED} /></G>
              <rect x={-112} y={284} width={isAd ? 70 : 170} height={16} rx={8} fill="#D9D5DE" />
            </g>
          );
        })}
      </g>
      <G x={150} y={330 - k * 230} r={-24}>
        <path d="M-50 260 V-30 C-50 -96 50 -96 50 -30 V260 Z" fill="#F2B48C" stroke={c.ink} strokeWidth={W} />
        <path d="M-26 -30 C-26 -64 26 -64 26 -30 V-8 H-26 Z" fill="#FFE3D1" stroke={c.ink} strokeWidth={7} />
      </G>
    </G>
  );
};

const Skip: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const every = 15;
  const n = Math.floor(Math.max(0, f) / every);
  const g = Math.max(0, f) % every;
  const away = ramp(g, 5, every);
  const fills = [c.alt2, c.sun, c.alt, '#fff'];
  const texts = ['AD', 'SALE', 'BUY NOW', 'AD'];
  return (
    <>
      {[2, 1, 0].map((j) => {
        const i = n + j;
        const k = j === 0 ? away : 0;
        const rise = j ? j - away : 0;
        const dir = i % 2 ? 1 : -1;
        return (
          <G key={i} x={k * dir * 1000} y={-rise * 52 - k * 140} r={(i % 2 ? 4 : -4) + k * dir * 38} s={(1 - rise * 0.07) * pop(a, -5)}>
            <rect x={-310} y={-230} width={620} height={460} rx={46} fill={fills[i % 4]} stroke={c.ink} strokeWidth={W} />
            <text x={0} y={44} textAnchor="middle" fontFamily={a.font.family} fontWeight={a.font.weight} fontSize={i % 4 === 2 ? 108 : 168} fill={c.ink}>{texts[i % 4]}</text>
            <rect x={62} y={132} width={216} height={66} rx={33} fill={c.ink} />
            <text x={148} y={178} textAnchor="middle" fontFamily={a.font.family} fontWeight={700} fontSize={36} fill="#fff">Skip</text>
            <path d="M208 150 L232 165 L208 180 Z M242 150 V180" fill="#fff" stroke="#fff" strokeWidth={5} />
          </G>
        );
      })}
      <G x={200} y={g < 5 ? 160 : 182} s={pop(a, 0)} r={-14}>
        <path d="M0 0 L0 150 L38 116 L64 176 L96 162 L70 104 L120 100 Z" fill="#fff" stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
      </G>
    </>
  );
};

const Creator: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const ring = 345 * pop(a, -5);
  return (
    <>
      <circle r={ring} cy={-20} fill="none" stroke={c.ink} strokeWidth={76} />
      <circle r={ring} cy={-20} fill="none" stroke="#FFF8E7" strokeWidth={56} />
      <Person a={a} i={0} y={60 + (1 - pop(a, -3)) * 400} s={1.45} shirt={on(a, c.accent, c.alt)} mood="talk" />
      <G x={-30} y={385 + (1 - pop(a, 2)) * 300}>
        <path d="M0 40 V150" stroke={c.ink} strokeWidth={22} />
        <rect x={-46} y={-96} width={92} height={150} rx={46} fill="#55506A" stroke={c.ink} strokeWidth={W} />
        <path d="M-40 -50 H40 M-40 -20 H40 M-40 10 H40" stroke={c.ink} strokeWidth={7} />
      </G>
      <Bubble a={a} x={285} y={-290 + wave(f, 60, 8)} s={pop(a, a.hit)} fill="#fff" w={230}>
        {[0, 1, 2, 3, 4].map((i) => {
          const h = 16 + 34 * Math.abs(wave(f + i * 7, 18 + i * 3));
          return <rect key={i} x={-74 + i * 32} y={-5 - h / 2} width={18} height={h} rx={9} fill={[c.accent, c.alt, c.sun][i % 3]} />;
        })}
      </Bubble>
      {f > a.hit &&
        [0, 1, 2].map((i) => {
          const t = loop(f - a.hit, 48, i * 16);
          return <Heart key={i} x={-310 + wave(f + i * 20, 40, 22) + i * 26} y={170 - t * 480} s={0.9 * Math.min(1, t * 5) * (1 - t * 0.4)} o={1 - t ** 4} fill={[RED, c.alt2, c.sun][i]} ink={c.ink} />;
        })}
    </>
  );
};

const Listen: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  return (
    <>
      {[0, 1, 2].map((i) => {
        const t = loop(f, 42, i * 14);
        return <circle key={i} r={210 + t * 260} cy={-20} fill="none" stroke={on(a, c.ink, '#fff')} strokeWidth={14} opacity={0.35 * (1 - t)} />;
      })}
      <G s={pop(a, -5)} r={wave(f, 30, 5)}>
        <Person a={a} i={1} y={10} s={1.65} shirt={on(a, c.alt, c.accent)} mood="calm" />
        <path d="M-168 0 C-196 -330 196 -330 168 0" fill="none" stroke={c.ink} strokeWidth={46} />
        <path d="M-168 0 C-196 -330 196 -330 168 0" fill="none" stroke={c.sun} strokeWidth={26} />
        {[-1, 1].map((d) => <rect key={d} x={d * 170 - 42} y={-52} width={84} height={148} rx={40} fill={c.sun} stroke={c.ink} strokeWidth={W} />)}
      </G>
      {[0, 1, 2, 3].map((i) => {
        const t = loop(f, 52, i * 13);
        const side = i % 2 ? 1 : -1;
        return (
          <G key={i} x={side * (260 + t * 110)} y={-40 - t * 320 + i * 20} s={Math.min(1, t * 5) * 1.2} r={wave(f + i * 9, 30, 14)} o={1 - t ** 3}>
            <path d="M-14 34 V-46 L40 -60 V22" fill="none" stroke={a.bg === c.deep ? '#fff' : c.ink} strokeWidth={13} />
            <ellipse cx={-30} cy={36} rx={22} ry={17} fill={a.bg === c.deep ? '#fff' : c.ink} />
            <ellipse cx={24} cy={24} rx={22} ry={17} fill={a.bg === c.deep ? '#fff' : c.ink} />
          </G>
        );
      })}
    </>
  );
};

const Trust: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  return (
    <>
      <Person a={a} i={3} x={-205 - (1 - pop(a, -4)) * 500} y={130} s={1.2} shirt={on(a, c.alt, c.sun)} mood="talk" look={1} />
      <Person a={a} i={2} x={205 + (1 - pop(a, -2)) * 500} y={130} s={1.2} shirt={on(a, c.accent, c.alt2)} mood="smile" look={-1} />
      <Bubble a={a} x={-10} y={-265 + wave(f, 70, 8)} s={pop(a, a.hit) * 1.5} fill="#fff" w={260}>
        <Heart x={0} y={2} s={1.02 + 0.07 * Math.max(0, wave(f, 18))} fill={RED} ink={c.ink} />
      </Bubble>
      {[[-330, -230, 0], [330, -260, 5], [380, -90, 9]].map(([x, y, d]) => <Spark key={d} x={x} y={y} s={pop(a, a.hit + 4 + d) * (0.9 + wave(f + d * 4, 24, 0.14))} fill={c.sun} ink={c.ink} r={f} />)}
    </>
  );
};

const Shout: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const loud = f >= a.hit - 2;
  const shake = loud ? wave(f, 4, 7) * Math.max(0.35, 1 - (f - a.hit) / 40) : 0;
  return (
    <>
      <G x={-90 + shake} y={70 - shake * 0.5} r={-16 + wave(f, 20, 2)} s={pop(a, -5) * 1.25}>
        <path d="M-120 60 L-70 220 Q-60 244 -34 236 L-14 228 Q4 220 -4 196 L-44 66 Z" fill={c.sun} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        <path d="M-190 -62 H-60 L170 -190 V190 L-60 72 H-190 Q-236 72 -236 5 Q-236 -62 -190 -62 Z" fill={on(a, c.accent, '#fff')} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        <path d="M-60 -62 V72" stroke={c.ink} strokeWidth={W} />
        <ellipse cx={170} cy={0} rx={46} ry={192} fill={c.ink} />
        <ellipse cx={176} cy={0} rx={26} ry={150} fill="#7A1F2B" />
      </G>
      {loud &&
        [0, 1, 2].map((i) => {
          const t = loop(f - a.hit, 24, i * 8);
          return (
            <G key={i} x={150} y={-10} r={-16} o={1 - t}>
              <path d={`M${90 + t * 190} ${-110 - t * 80} Q${160 + t * 230} 0 ${90 + t * 190} ${110 + t * 80}`} fill="none" stroke={a.bg === c.deep ? '#fff' : c.ink} strokeWidth={24} strokeLinecap="round" />
            </G>
          );
        })}
      {['!', '?', '!'].map((t, i) => (
        <text
          key={i}
          transform={`translate(${[60, 250, 370][i]} ${[-290, -330, 290][i]}) rotate(${[-12, 14, 20][i] + wave(f + i * 4, 12, 8)}) scale(${pop(a, a.hit + i * 3)})`}
          textAnchor="middle" fontFamily={a.font.family} fontWeight={a.font.weight} fontSize={170} fill={[c.sun, '#fff', on(a, c.alt2, c.sun)][i]} stroke={c.ink} strokeWidth={22} paintOrder="stroke" strokeLinejoin="round"
        >
          {t}
        </text>
      ))}
    </>
  );
};

const SPOTS = [[-270, -230], [0, -230], [270, -230], [-270, 60], [0, 60], [270, 60]];
const Tile: React.FC<{ a: ArtProps; i: number; s: number; found?: boolean }> = ({ a, i, s, found }) => {
  const id = useId().replace(/\W/g, '');
  const fills = [a.c.alt, a.c.alt2, a.c.sun, a.c.accent, '#fff', a.c.alt];
  return (
    <G x={SPOTS[i][0]} y={SPOTS[i][1]} s={s}>
      <clipPath id={id}><circle r={114} /></clipPath>
      <circle r={120} fill={found ? a.c.sun : on(a, fills[i], '#fff')} stroke={a.c.ink} strokeWidth={found ? 20 : W} />
      <g clipPath={`url(#${id})`}><Person a={a} i={i} y={20} s={0.78} shirt={fills[(i + 2) % 6]} mood={found ? 'wow' : 'smile'} /></g>
    </G>
  );
};

const SearchPeople: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  // Looks at two wrong people, then settles on the right one.
  const stops = [SPOTS[0], SPOTS[2], SPOTS[4]];
  const end = Math.max(26, a.hit + 18);
  const at = (d: number) => interpolate(f, [0, end * 0.45, end], stops.map((s) => s[d]), { ...clamp, easing: (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2) });
  const found = f >= end;
  return (
    <G y={85}>
      {SPOTS.map((_, i) => <Tile key={i} a={a} i={i} found={found && i === 4} s={pop(a, -6 + i * 2) * (found ? (i === 4 ? 1 + 0.15 * pop(a, end) : 0.86) : 1)} />)}
      <G x={at(0)} y={at(1)} s={pop(a, 0) * (found ? 1.15 : 1)}>
        <path d="M108 108 L210 210" stroke={c.ink} strokeWidth={64} strokeLinecap="round" />
        <path d="M128 128 L208 208" stroke={c.sun} strokeWidth={40} strokeLinecap="round" />
        <circle r={148} fill="#fff" fillOpacity={0.16} stroke={c.ink} strokeWidth={42} />
        <circle r={148} fill="none" stroke="#fff" strokeWidth={20} />
      </G>
      {found &&
        [0, 1, 2, 3, 4, 5].map((i) => {
          const t = ramp(f, end, end + 16);
          const r = (i / 6) * Math.PI * 2 + 0.4;
          return <Spark key={i} x={Math.cos(r) * (160 + t * 130)} y={60 + Math.sin(r) * (160 + t * 130)} s={Math.sin(Math.PI * (0.1 + t * 0.75))} fill={c.sun} ink={c.ink} />;
        })}
    </G>
  );
};

const Audience: React.FC<ArtProps> = (a) => (
  <G y={85}>
    {SPOTS.map((_, i) => <Tile key={i} a={a} i={i} s={pop(a, -5 + i * 3) * (1 + wave(a.f + i * 7, 26, 0.03))} />)}
    {[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const start = a.hit - 4 + i * 4;
      const t = loop(a.f - start, 46);
      return a.f > start ? <Heart key={i} x={-330 + i * 110 + wave(a.f + i * 11, 34, 18)} y={190 - t * 600} s={1.15 * Math.min(1, t * 6)} o={1 - t ** 4} fill={[RED, a.c.sun, a.c.accent][i % 3]} ink={a.c.ink} /> : null;
    })}
  </G>
);

const Product: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const open = pop(a, a.hit - 3, 9);
  return (
    <>
      <g transform="translate(0 -60)" opacity={Math.min(1, open)}>
        {Array.from({ length: 10 }, (_, i) => <path key={i} d="M0 0 L-44 -520 H44 Z" fill={c.sun} opacity={0.45} transform={`rotate(${i * 36 + f * 0.7})`} />)}
      </g>
      <G y={200 - open * 320} s={0.75 + open * 0.45} r={wave(f, 50, 5) * open}>
        <rect x={-42} y={-176} width={84} height={60} rx={14} fill={c.ink} />
        <path d="M-84 -70 Q-84 -118 -40 -118 H40 Q84 -118 84 -70 V120 Q84 160 44 160 H-44 Q-84 160 -84 120 Z" fill={on(a, c.accent, '#fff')} stroke={c.ink} strokeWidth={W} />
        <rect x={-84} y={-36} width={168} height={112} fill={c.paper} stroke={c.ink} strokeWidth={W} />
        <Heart x={0} y={24} s={0.75} fill={c.alt} ink={c.ink} />
        <path d="M-56 -66 Q-56 -92 -34 -92" fill="none" stroke="#fff" strokeWidth={12} strokeLinecap="round" opacity={0.8} />
      </G>
      <G y={250 + (1 - pop(a, -6)) * 500} s={1.15}>
        <rect x={-200} y={-70} width={400} height={240} rx={18} fill={on(a, c.alt2, c.alt)} stroke={c.ink} strokeWidth={W} />
        <rect x={-36} y={-70} width={72} height={240} fill={c.sun} stroke={c.ink} strokeWidth={W} />
        {[-1, 1].map((d) => (
          <path key={d} transform={`translate(${d * 200} -70) rotate(${d * (open * 126)})`} d={`M0 0 H${-d * 196} V-46 H${d * 8} Z`} fill={c.sun} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        ))}
      </G>
      {[[-300, -250], [300, -300], [-340, 10], [345, -40]].map(([x, y], i) => (
        <Spark key={i} x={x} y={y} s={pop(a, a.hit + 3 + i * 3) * (1 + wave(f + i * 7, 22, 0.2))} fill={i % 2 ? on(a, c.alt, '#fff') : '#fff'} ink={c.ink} r={f * 1.2} />
      ))}
    </>
  );
};

const Money: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  return (
    <>
      {[0, 1, 2, 3].map((i) => {
        const t = pop(a, Math.min(a.hit, 16) - 6 + i * 3, 14);
        return (
          <G key={i} x={[-250, 250, -300, 310][i]} y={[-220, -270, 40, -10][i] + (1 - t) * 260 + wave(f + i * 12, 50, 14)} r={[-18, 14, 10, -12][i] + wave(f + i * 8, 44, 5)} s={t * 0.95}>
            <rect x={-130} y={-72} width={260} height={144} rx={18} fill={on(a, c.alt, c.paper)} stroke={c.ink} strokeWidth={W} />
            <circle r={42} fill={c.paper} stroke={c.ink} strokeWidth={8} />
            <path d="M-18 4 L-4 18 L20 -14" fill="none" stroke={c.ink} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
          </G>
        );
      })}
      {[4, 8, 6].flatMap((count, col) =>
        Array.from({ length: count }, (_, i) => {
          const at = -8 + i * 3 + col * 2;
          const k = interpolate(f, [at, at + 7], [0, 1], { ...clamp, easing: (x) => x * x });
          return k > 0 ? (
            <g key={`${col}-${i}`} transform={`translate(${-205 + col * 205} ${330 - i * 44 - (1 - k) * 700})`}>
              <path d="M-88 0 V26 C-88 68 88 68 88 26 V0 Z" fill="#E59A1C" stroke={c.ink} strokeWidth={W} />
              <ellipse rx={88} ry={32} fill={c.sun} stroke={c.ink} strokeWidth={W} />
              <ellipse rx={56} ry={17} fill="none" stroke="#E59A1C" strokeWidth={8} />
            </g>
          ) : null;
        })
      )}
    </>
  );
};

const Growth: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const line = a.bg === c.deep ? '#fff' : c.ink;
  return (
    <>
      <path d="M-380 340 H380" stroke={line} strokeWidth={18} strokeLinecap="round" />
      {[120, 200, 260, 380, 540].map((full, i) => {
        const h = Math.max(0, full * pop(a, -5 + i * 3, 10));
        return <rect key={i} x={-350 + i * 145} y={335 - h} width={112} height={h} rx={Math.min(20, h / 2)} fill={on(a, [c.alt2, c.sun, c.alt, '#fff', c.accent][i], c.deep)} stroke={c.ink} strokeWidth={W} />;
      })}
      <path d="M-330 70 L-130 -10 L20 -90 L180 -210 L320 -330" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - ramp(f, a.hit, a.hit + 18)} fill="none" stroke={line} strokeWidth={26} strokeLinecap="butt" strokeLinejoin="round" />
      <G x={335} y={-343} s={pop(a, a.hit + 14)} r={-41}><path d="M-34 -60 L50 0 L-34 60 Z" fill={line} stroke={line} strokeWidth={20} strokeLinejoin="round" /></G>
      {[0, 1, 2].map((i) => <Spark key={i} x={[-260, -60, 130][i]} y={[-180, -290, -390][i]} s={pop(a, a.hit + 8 + i * 4) * (1 + wave(f + i * 8, 22, 0.18))} fill={c.sun} ink={c.ink} r={f} />)}
    </>
  );
};

const Shop: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  return (
    <>
      <G y={(1 - pop(a, -5)) * 500}>
        <rect x={-300} y={-120} width={600} height={470} rx={20} fill={on(a, c.paper, c.alt2)} stroke={c.ink} strokeWidth={W} />
        <rect x={60} y={40} width={170} height={310} rx={14} fill={on(a, c.alt, c.accent)} stroke={c.ink} strokeWidth={W} />
        <circle cx={92} cy={210} r={12} fill={c.ink} />
        <rect x={-240} y={40} width={240} height={190} rx={14} fill="#CFF1FF" stroke={c.ink} strokeWidth={W} />
        <path d="M-220 150 L-130 60 M-180 200 L-60 80" stroke="#fff" strokeWidth={16} strokeLinecap="round" />
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const x = -345 + i * 115;
          const y = -60 + wave(f + i * 4, 40, 5);
          return <path key={i} d={`M${x} -160 H${x + 115} V${y} Q${x + 115} 0 ${x + 57} 0 Q${x} 0 ${x} ${y} Z`} fill={i % 2 ? '#fff' : on(a, c.accent, c.deep)} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />;
        })}
      </G>
      <G y={-270} s={pop(a, 3)} r={wave(f, 60, 2)}>
        <rect x={-215} y={-80} width={430} height={140} rx={34} fill={c.sun} stroke={c.ink} strokeWidth={W} />
        <text y={20} textAnchor="middle" fontFamily={a.font.family} fontWeight={a.font.weight} fontSize={84} fill={c.ink}>OPEN</text>
      </G>
      {f > a.hit &&
        [0, 1, 2, 3].map((i) => {
          const t = loop(f - a.hit, 44, i * 11);
          return <Heart key={i} x={[-390, 380, -350, 350][i]} y={180 - t * 440} s={1.1 * Math.min(1, t * 5)} o={1 - t ** 4} fill={i % 2 ? c.sun : RED} ink={c.ink} />;
        })}
    </>
  );
};

const Idea: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const lit = pop(a, a.hit, 8);
  return (
    <>
      {Array.from({ length: 10 }, (_, i) => (
        <path key={i} transform={`translate(0 -90) rotate(${i * 36 + f * 0.5})`} d={`M0 -270 V${-270 - 90 * lit - wave(f + i * 5, 20, 12) * lit}`} stroke={a.bg === c.paper ? c.accent : c.sun} strokeWidth={30} strokeLinecap="round" opacity={Math.min(1, lit)} />
      ))}
      <G y={-30} s={pop(a, -5) * 1.35} r={wave(f, 40, 4)}>
        <path d="M-56 120 C-56 70 -140 40 -140 -50 C-140 -220 140 -220 140 -50 C140 40 56 70 56 120 Z" fill={lit > 0.3 ? c.sun : '#fff'} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        <path d="M-34 110 V0 L-60 -46 M34 110 V0 L60 -46 M-34 0 H34" fill="none" stroke={c.ink} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-92 -70 C-90 -112 -64 -138 -30 -146" fill="none" stroke="#fff" strokeWidth={18} strokeLinecap="round" />
        {[0, 1, 2].map((i) => <rect key={i} x={-58 + i * 6} y={122 + i * 34} width={116 - i * 12} height={36} rx={16} fill={on(a, c.alt2, '#fff')} stroke={c.ink} strokeWidth={W} />)}
      </G>
    </>
  );
};

const Time: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const ringing = f > a.hit && f < a.hit + 24;
  return (
    <G s={pop(a, -5)} r={ringing ? wave(f, 5, 5) : 0}>
      {[-1, 1].map((d) => (
        <g key={d}>
          <path d={`M${d * 170} 250 L${d * 250} 360`} stroke={c.ink} strokeWidth={40} strokeLinecap="round" />
          <path d="M-110 0 A110 110 0 0 1 110 0 Z" transform={`translate(${d * 215} -245) rotate(${d * 42})`} fill={c.sun} stroke={c.ink} strokeWidth={W} />
        </g>
      ))}
      <circle r={310} fill={on(a, c.accent, c.deep)} stroke={c.ink} strokeWidth={W} />
      <circle r={248} fill="#fff" stroke={c.ink} strokeWidth={W} />
      {Array.from({ length: 12 }, (_, i) => <path key={i} transform={`rotate(${i * 30})`} d="M0 -214 V-186" stroke={c.ink} strokeWidth={i % 3 ? 10 : 20} strokeLinecap="round" />)}
      <path transform={`rotate(${f * 1.1 - 40})`} d="M0 20 V-112" stroke={c.ink} strokeWidth={28} strokeLinecap="round" />
      <path transform={`rotate(${f * 13})`} d="M0 30 V-168" stroke={c.alt} strokeWidth={20} strokeLinecap="round" />
      <circle r={22} fill={c.ink} />
    </G>
  );
};

const Coffee: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const cup = on(a, c.accent, '#fff');
  return (
    <G y={60} s={pop(a, -5)}>
      {[-90, 0, 90].map((x, i) => {
        const s = wave(f + i * 12, 46, 34);
        return <path key={x} d={`M${x} -150 C${x - s} -200 ${x + s} -260 ${x} -320 C${x - s} -370 ${x + s} -400 ${x} -430`} fill="none" stroke={a.bg === c.paper ? c.alt2 : '#fff'} strokeWidth={26} strokeLinecap="round" opacity={0.9 * ramp(f, i * 4, 14 + i * 4)} />;
      })}
      <ellipse cy={300} rx={330} ry={52} fill={on(a, c.alt2, c.sun)} stroke={c.ink} strokeWidth={W} />
      <path d="M200 -20 C380 -40 380 180 170 170" fill="none" stroke={c.ink} strokeWidth={66} />
      <path d="M200 -20 C380 -40 380 180 170 170" fill="none" stroke={cup} strokeWidth={46} />
      <path d="M-240 -80 H240 C240 160 170 290 60 290 H-60 C-170 290 -240 160 -240 -80 Z" fill={cup} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
      <ellipse cy={-80} rx={240} ry={62} fill="#6B3F2A" stroke={c.ink} strokeWidth={W} />
      <G y={-74} s={1.25 * pop(a, a.hit)}><path d={HEART} fill="#FFE9D2" transform="scale(1 .62)" /></G>
      <Heart x={0} y={100} s={1.4 + 0.08 * wave(f, 22)} fill={c.sun} ink={c.ink} />
    </G>
  );
};

const FilmCam: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const focus = 1 + 0.06 * wave(f, 34);
  const flash = interpolate(f, [a.hit, a.hit + 2, a.hit + 12], [0, 1, 0], clamp);
  return (
    <G s={pop(a, -5)} r={wave(f, 70, 3)}>
      <rect x={-120} y={-285} width={240} height={110} rx={30} fill={on(a, c.alt2, c.alt)} stroke={c.ink} strokeWidth={W} />
      <rect x={-370} y={-200} width={740} height={470} rx={70} fill={on(a, c.accent, c.deep)} stroke={c.ink} strokeWidth={W} />
      <rect x={-370} y={-60} width={740} height={130} fill="#fff" stroke={c.ink} strokeWidth={W} />
      <circle cy={40} r={205} fill="#fff" stroke={c.ink} strokeWidth={W} />
      <circle cy={40} r={158 * focus} fill={c.ink} />
      <circle cy={40} r={112 * focus} fill={c.alt} />
      <circle cy={40} r={62 * focus} fill={c.ink} />
      <circle cx={-56} cy={-16} r={26} fill="#fff" opacity={0.9} />
      <rect x={196} y={-160} width={130} height={72} rx={18} fill={c.sun} stroke={c.ink} strokeWidth={W} />
      <circle cx={-290} cy={-125} r={24} fill="#FF3B4E" stroke={c.ink} strokeWidth={7} opacity={loop(f, 24) < 0.6 ? 1 : 0.25} />
      <Spark x={262} y={-124} s={flash * 6} fill="#fff" ink="#fff" r={f * 2} />
    </G>
  );
};

const Place: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const drop = pop(a, Math.max(0, a.hit - 4), 9);
  return (
    <>
      <G y={170} s={pop(a, -6)}>
        <path d="M-390 -40 L-140 -150 L120 -50 L390 -150 V150 L120 250 L-140 150 L-390 250 Z" fill={on(a, c.paper, '#fff')} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        <path d="M-140 -150 V150 M120 -50 V250" stroke={c.ink} strokeWidth={7} opacity={0.4} />
        <path d="M-340 130 C-240 20 -180 130 -60 70 S90 -20 190 60 S330 0 360 -60" fill="none" stroke={on(a, c.alt, c.accent)} strokeWidth={24} strokeDasharray="44 30" strokeDashoffset={-f * 3} strokeLinecap="round" />
        {[0, 1].map((i) => {
          const t = loop(f, 36, i * 18);
          return <ellipse key={i} cy={40} rx={40 + t * 170} ry={(40 + t * 170) * 0.36} fill="none" stroke={c.ink} strokeWidth={12} opacity={Math.max(0, (1 - t) * 0.5 * drop)} />;
        })}
      </G>
      <G y={205 - (1 - drop) * 800 - Math.abs(wave(f, 44, 26))} s={1.45}>
        <path d="M0 0 C-40 -80 -130 -130 -130 -220 C-130 -390 130 -390 130 -220 C130 -130 40 -80 0 0 Z" fill={on(a, c.accent, RED)} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        <circle cy={-222} r={56} fill="#fff" stroke={c.ink} strokeWidth={W} />
      </G>
    </>
  );
};

const Message: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const rows = [
    { x: -90, y: -260, w: 520, fill: '#fff', at: -5 },
    { x: 100, y: -40, w: 500, fill: on(a, c.accent, c.alt), at: 5 },
    { x: -120, y: 190, w: 400, fill: c.sun, at: Math.max(12, a.hit) },
  ];
  return (
    <>
      {rows.map((r, i) => (
        <Bubble key={i} a={a} x={r.x} y={r.y + wave(f + i * 15, 60, 6)} s={pop(a, r.at) * 1.15} w={r.w} fill={r.fill} flip={i === 1}>
          {i < 2 ? (
            <>
              <rect x={-r.w / 2 + 46} y={-38} width={(r.w - 92) * ramp(f, r.at + 4, r.at + 16)} height={22} rx={11} fill={c.ink} opacity={0.75} />
              <rect x={-r.w / 2 + 46} y={4} width={(r.w - 190) * ramp(f, r.at + 9, r.at + 20)} height={22} rx={11} fill={c.ink} opacity={0.75} />
            </>
          ) : (
            [-60, 0, 60].map((x, k) => <circle key={x} cx={x} cy={-5 - Math.max(0, wave(f - k * 5, 24, 18))} r={19} fill={c.ink} />)
          )}
        </Bubble>
      ))}
      <Heart x={345} y={50} s={pop(a, 18) * 1.1} fill={RED} ink={c.ink} r={12} />
    </>
  );
};

const Views: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const id = useId().replace(/\W/g, '');
  const cycle = Math.max(0, f) % 46;
  const lid = cycle < 6 ? Math.abs(cycle - 3) / 3 : 1;
  const h = (235 * lid * pop(a, -5) + 4) * 1.7;
  const eye = `M-390 0 Q0 ${-h} 390 0 Q0 ${h} -390 0 Z`;
  const x = interpolate(Math.max(0, f) % 92, [0, 20, 30, 60, 70, 92], [0, 0, -95, -95, 95, 0]);
  const line = a.bg === c.deep ? '#fff' : c.ink;
  return (
    <>
      {[-2, -1, 0, 1, 2].map((i) => <path key={i} transform={`rotate(${i * 19})`} d={`M0 -290 V${-365 - wave(f + i * 4, 22, 14)}`} stroke={line} strokeWidth={28} strokeLinecap="round" opacity={lid} />)}
      <clipPath id={id}><path d={eye} /></clipPath>
      <path d={eye} fill="#fff" />
      <g clipPath={`url(#${id})`}>
        <circle cx={x} r={168} fill={on(a, c.accent, c.alt)} stroke={c.ink} strokeWidth={W} />
        <circle cx={x} r={84 + 14 * pop(a, a.hit)} fill={c.ink} />
        <circle cx={x - 44} cy={-46} r={32} fill="#fff" />
      </g>
      <path d={eye} fill="none" stroke={c.ink} strokeWidth={24} strokeLinejoin="round" />
    </>
  );
};

const PIECE = 'M0 -190 H250 Q290 -190 290 -150 V150 Q290 190 250 190 H0';
const KNOB = 'V60 C70 100 110 60 110 0 C110 -60 70 -100 0 -60 Z';
const Join: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const at = Math.max(14, a.hit);
  const k = interpolate(f, [at - 8, at], [0, 1], { ...clamp, easing: (x) => x * x });
  const gap = (1 - k) * 190;
  const joined = f >= at;
  const s = pop(a, -5) * 1.15 * (joined ? 1 + 0.12 * Math.sin(Math.PI * ramp(f, at, at + 12)) : 1);
  const left = on(a, c.accent, '#fff');
  const face = (x: number) => (
    <>
      <circle cx={x - 40} cy={-30} r={15} fill={c.ink} />
      <circle cx={x + 40} cy={-30} r={15} fill={c.ink} />
      <path d={`M${x - 40} 30 Q${x} ${joined ? 84 : 50} ${x + 40} 30`} fill="none" stroke={c.ink} strokeWidth={13} strokeLinecap="round" />
    </>
  );
  return (
    <>
      {joined &&
        Array.from({ length: 12 }, (_, i) => {
          const t = ramp(f, at, at + 20);
          return <path key={i} transform={`rotate(${i * 30})`} d={`M0 ${-290 - t * 90} V${-290 - t * 90 - 80 * (1 - t)}`} stroke={[c.sun, c.ink, '#fff'][i % 3]} strokeWidth={24} strokeLinecap="round" opacity={1 - t} />;
        })}
      <G s={s} r={wave(f, 60, 3)}>
        <G x={gap} r={(1 - k) * 14}>
          <path d={`${PIECE} ${KNOB}`} fill={on(a, c.alt, c.sun)} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
          {face(195)}
        </G>
        <G x={-gap} r={(1 - k) * -14}>
          <path d={`M0 -190 H-250 Q-290 -190 -290 -150 V150 Q-290 190 -250 190 H0 ${KNOB}`} fill={left} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
          {face(-150)}
        </G>
      </G>
    </>
  );
};

const Love: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  return (
    <>
      {Array.from({ length: 10 }, (_, i) => {
        const t = loop(f, 50, i * 9);
        const r = i * 2.4;
        return <Heart key={i} x={Math.cos(r) * (150 + t * 330)} y={Math.sin(r) * (150 + t * 330)} s={1.2 * Math.min(1, t * 4)} o={1 - t ** 3} r={wave(f + i * 6, 40, 14)} fill={[c.sun, c.alt, c.alt2, '#fff'][i % 4]} ink={c.ink} />;
      })}
      <G s={pop(a, -5, 8) * (1 + 0.09 * Math.max(0, wave(f, 16))) * (1 + 0.15 * pop(a, a.hit))}>
        <g transform="translate(0 30) scale(5.4)">
          <path d={HEART} fill={RED} stroke={c.ink} strokeWidth={2.6} strokeLinejoin="round" />
          <path d="M-29 -26 C-32 -33 -26 -40 -18 -39" fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" />
        </g>
      </G>
    </>
  );
};

const BigWord: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const word = a.word.toUpperCase();
  const size = Math.min(230, 1250 / Math.max(word.length, 4));
  const solid = a.bg === c.deep ? '#fff' : c.ink;
  return (
    <>
      {[-2, -1, 0, 1, 2].map((row) => {
        const main = row === 0;
        const s = pop(a, -6 + Math.abs(row) * 3) * (main ? 1 + 0.1 * pop(a, a.hit, 8) : 1);
        return (
          <text
            key={row}
            transform={`translate(${main ? 0 : wave(f + row * 14, 80, 46)} ${row * size * 0.98 + size * 0.35}) scale(${s})`}
            textAnchor="middle" fontFamily={a.font.family} fontWeight={a.font.weight} fontSize={size} letterSpacing="-0.03em"
            fill={solid} opacity={main ? 1 : 0.34 - Math.abs(row) * 0.1}
          >
            {word}
          </text>
        );
      })}
      {[[-360, -330], [360, 330], [370, -300]].map(([x, y], i) => <Spark key={i} x={x} y={y} s={pop(a, 2 + i * 4) * (1.2 + wave(f + i * 8, 24, 0.2))} fill={on(a, [c.sun, c.alt, c.accent][i], '#fff')} ink={c.ink} r={f * 1.5} />)}
    </>
  );
};

const STAR = `M${Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 23 : 52;
  const t = (i * Math.PI) / 5 - Math.PI / 2;
  return `${(Math.cos(t) * r).toFixed(1)} ${(Math.sin(t) * r).toFixed(1)}`;
}).join(' L')} Z`;
const Tick: React.FC<{ s: number; ink: string }> = ({ s, ink }) => (
  <G s={s}><path d="M-26 2 L-8 22 L28 -22" fill="none" stroke={ink} strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" /></G>
);

const Compare: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const id = useId().replace(/\W/g, '');
  const at = Math.max(12, a.hit);
  const x = interpolate(f, [at - 4, at + 12], [215, -215], { ...clamp, easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2) }) + wave(f, 60, 10);
  const tag = (text: string, tx: number, fill: string, color: string) => (
    <G x={tx} y={-300}>
      <rect x={-135} y={-44} width={270} height={88} rx={44} fill={fill} stroke={c.ink} strokeWidth={W} />
      <text y={19} textAnchor="middle" fontFamily={a.font.family} fontWeight={a.font.weight} fontSize={52} fill={color}>{text}</text>
    </G>
  );
  return (
    <G s={pop(a, -5)} r={wave(f, 90, 1.5)}>
      <clipPath id={`${id}a`}><rect x={-400} y={-390} width={800} height={780} rx={60} /></clipPath>
      <clipPath id={`${id}b`}><rect x={x} y={-400} width={900} height={800} /></clipPath>
      <g clipPath={`url(#${id}a)`}>
        <rect x={-400} y={-390} width={800} height={780} fill="#B9B5C2" />
        <path d="M-260 -190 L-120 -120 L20 -160 L180 -30" fill="none" stroke="#8C8798" strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" />
        <Person a={a} i={3} y={110} s={1.45} shirt="#8C8798" mood="sad" />
        {tag('BEFORE', -225, '#fff', c.ink)}
        <g clipPath={`url(#${id}b)`}>
          <rect x={-400} y={-390} width={800} height={780} fill={c.alt} />
          {Array.from({ length: 12 }, (_, i) => <path key={i} d="M0 0 L-70 -900 H70 Z" fill="#fff" opacity={0.22} transform={`translate(0 60) rotate(${i * 30 + f * 0.6})`} />)}
          <Person a={a} i={3} y={110} s={1.45} shirt={c.accent} mood="smile" />
          <Heart x={-270} y={-60 + wave(f, 40, 14)} s={1.2} fill={RED} ink={c.ink} r={-12} />
          <Spark x={275} y={-120} s={1.1 + wave(f, 22, 0.15)} fill={c.sun} ink={c.ink} r={f} />
          {tag('AFTER', 225, c.sun, c.ink)}
        </g>
        <path d={`M${x} -400 V400`} stroke={c.ink} strokeWidth={34} />
        <path d={`M${x} -400 V400`} stroke="#fff" strokeWidth={14} />
      </g>
      <rect x={-400} y={-390} width={800} height={780} rx={60} fill="none" stroke={c.ink} strokeWidth={W + 4} />
      <G x={x} y={250}>
        <circle r={56} fill="#fff" stroke={c.ink} strokeWidth={W} />
        <path d="M-14 -20 L-32 0 L-14 20 M14 -20 L32 0 L14 20" fill="none" stroke={c.ink} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
      </G>
    </G>
  );
};

const Confused: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const line = a.bg === c.deep ? '#fff' : c.ink;
  return (
    <>
      <Person a={a} i={5} y={70 + (1 - pop(a, -5)) * 400} s={1.42} shirt={on(a, c.alt, c.accent)} mood="sad" look={wave(f, 46)} />
      <G y={-290} s={pop(a, 0)} r={wave(f, 30, 6)}>
        <path
          d="M-120 10 C-150 -80 -20 -110 10 -50 C40 10 -80 60 -70 -10 C-60 -90 110 -110 120 -20 C130 60 10 70 20 0 C30 -60 -90 -70 -100 10 C-110 70 60 80 90 40"
          fill="none" stroke={line} strokeWidth={17} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - ramp(f, -6, 18)}
        />
      </G>
      {[[-320, -150, -14, 250], [325, -190, 14, 290], [-345, 130, 10, 170], [355, 110, -10, 190]].map(([x, y, r, size], i) => (
        <text
          key={i}
          transform={`translate(${x} ${y + wave(f + i * 13, 48, 16)}) rotate(${r + wave(f + i * 9, 36, 7)}) scale(${pop(a, a.hit - 2 + i * 4)})`}
          textAnchor="middle" fontFamily={a.font.family} fontWeight={a.font.weight} fontSize={size} fill={[c.sun, on(a, c.accent, '#fff'), '#fff', on(a, c.alt2, c.sun)][i]} stroke={c.ink} strokeWidth={22} paintOrder="stroke" strokeLinejoin="round"
        >
          ?
        </text>
      ))}
    </>
  );
};

const Falling: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const line = a.bg === c.deep ? '#fff' : c.ink;
  const k = ramp(f, a.hit - 2, a.hit + 16);
  return (
    <G x={f > a.hit + 14 && f < a.hit + 24 ? wave(f, 4, 7) : 0}>
      <path d="M-380 340 H380" stroke={line} strokeWidth={18} strokeLinecap="round" />
      {[520, 400, 300, 190, 90].map((full, i) => {
        // Every bar starts tall, then drops to its real height as the word is spoken.
        const h = Math.max(0, (520 + (full - 520) * ramp(f, a.hit - 4 + i * 2, a.hit + 10 + i * 2)) * pop(a, -7 + i * 2, 14));
        return <rect key={i} x={-350 + i * 145} y={335 - h} width={112} height={h} rx={Math.min(20, h / 2)} fill={on(a, [c.alt, c.alt2, c.sun, c.accent, '#fff'][i], c.deep)} stroke={c.ink} strokeWidth={W} />;
      })}
      <path d="M-330 -330 L-170 -210 L-60 -250 L110 -60 L190 -90 L325 100" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - k} fill="none" stroke={c.ink} strokeWidth={44} strokeLinejoin="round" />
      <path d="M-330 -330 L-170 -210 L-60 -250 L110 -60 L190 -90 L325 100" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - k} fill="none" stroke={RED} strokeWidth={26} strokeLinejoin="round" />
      <G x={338} y={118} s={pop(a, a.hit + 12)} r={54}><path d="M-34 -60 L50 0 L-34 60 Z" fill={RED} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" /></G>
      {[0, 1, 2].map((i) => {
        const t = loop(f, 60, i * 20);
        return (
          <G key={i} x={60 + i * 135 + wave(f + i * 11, 30, 34)} y={-430 + t * 360} r={wave(f + i * 7, 30, 20)} s={0.62 * Math.min(1, t * 6)} o={1 - t ** 4}>
            <rect x={-110} y={-60} width={220} height={120} rx={16} fill={on(a, c.alt, c.paper)} stroke={c.ink} strokeWidth={W} />
            <circle r={34} fill={c.paper} stroke={c.ink} strokeWidth={8} />
          </G>
        );
      })}
    </G>
  );
};

const Steps: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  // All four ticks have to fit in a short shot, even when the word comes last.
  const at = (i: number) => Math.min(a.hit, 14) - 4 + i * 5;
  return (
    <G y={(1 - pop(a, -5)) * 500} r={-3 + wave(f, 80, 1.5)}>
      <rect x={-310} y={-350} width={620} height={760} rx={50} fill={on(a, c.accent, c.deep)} stroke={c.ink} strokeWidth={W} />
      <rect x={-262} y={-290} width={524} height={655} rx={26} fill="#fff" stroke={c.ink} strokeWidth={W} />
      <path d="M-120 -330 Q-120 -390 -60 -390 H-46 C-46 -450 46 -450 46 -390 H60 Q120 -390 120 -330 V-290 H-120 Z" fill={c.sun} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
      {[0, 1, 2, 3].map((i) => {
        const done = pop(a, at(i));
        return (
          <g key={i} transform={`translate(0 ${-185 + i * 148})`}>
            <G x={-180} s={1 + 0.16 * Math.sin(Math.PI * ramp(f, at(i), at(i) + 10))}>
              <rect x={-48} y={-48} width={96} height={96} rx={24} fill={done > 0.3 ? [c.alt, c.sun, c.alt2, c.accent][i] : '#EDEAF1'} stroke={c.ink} strokeWidth={W} />
              <Tick s={done * 1.15} ink={c.ink} />
            </G>
            <rect x={-95} y={-32} width={[300, 250, 320, 220][i]} height={24} rx={12} fill={c.ink} opacity={0.8} />
            <rect x={-95} y={10} width={[200, 290, 170, 260][i]} height={20} rx={10} fill="#CFCAD8" />
          </g>
        );
      })}
    </G>
  );
};

const Rocket: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const go = ramp(f, a.hit, a.hit + 16);
  const shake = f < a.hit + 16 ? wave(f, 4, 5) : wave(f, 8, 2);
  const flame = 1 + 0.16 * wave(f, 5);
  const streak = a.bg === c.paper ? c.accent : '#fff';
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => {
        const t = loop(f * (0.5 + go * 1.4), 30, i * 11);
        return <path key={i} d={`M${-400 + i * 100} ${-470 + t * 940} v${40 + go * 90}`} stroke={streak} strokeWidth={14} strokeLinecap="round" opacity={0.65 * Math.sin(Math.PI * t)} />;
      })}
      {Array.from({ length: 7 }, (_, i) => {
        const t = loop(f, 26, i * 3.7);
        const side = (i % 2 ? 1 : -1) * (40 + i * 17);
        return <circle key={i} cx={side * (0.4 + t * 1.9)} cy={330 + t * 110} r={(44 + i * 7) * (0.5 + t * 0.7)} fill="#fff" stroke={c.ink} strokeWidth={W * 0.8} opacity={1 - t ** 2} />;
      })}
      <G x={shake} y={70 - go * 110 + (1 - pop(a, -6)) * 500} r={wave(f, 50, 3)} s={1.12}>
        <path d={`M-62 205 Q-74 ${300 * flame} 0 ${390 * flame} Q74 ${300 * flame} 62 205 Z`} fill="#FF7A2F" stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        <path d={`M-30 205 Q-36 ${265 * flame} 0 ${315 * flame} Q36 ${265 * flame} 30 205 Z`} fill={c.sun} />
        {[-1, 1].map((d) => <path key={d} d={`M${d * 104} 40 C${d * 210} 90 ${d * 220} 180 ${d * 200} 250 L${d * 84} 176 Z`} fill={on(a, c.alt, c.alt2)} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />)}
        <path d="M0 -370 C-150 -240 -140 20 -84 206 H84 C140 20 150 -240 0 -370 Z" fill="#fff" stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        <path d="M0 -370 C-72 -308 -108 -232 -118 -150 H118 C108 -232 72 -308 0 -370 Z" fill={on(a, c.accent, RED)} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        <circle cy={-44} r={62} fill={c.alt2} stroke={c.ink} strokeWidth={W} />
        <path d="M-32 -56 C-28 -76 -12 -86 8 -86" fill="none" stroke="#fff" strokeWidth={13} strokeLinecap="round" />
        <path d="M-96 100 H96" stroke={c.ink} strokeWidth={W} />
      </G>
    </>
  );
};

const Target: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const at = Math.max(10, a.hit);
  const k = interpolate(f, [at - 7, at], [0, 1], { ...clamp, easing: (x) => x * x });
  const hit = f >= at;
  const ring = on(a, c.accent, RED);
  const quiver = hit ? wave(f, 5, 7) * Math.max(0, 1 - (f - at) / 16) : 0;
  return (
    <>
      {[-1, 1].map((d) => <path key={d} d={`M${d * 130} 220 L${d * 230} 420`} stroke={c.ink} strokeWidth={42} strokeLinecap="round" />)}
      <G y={-10} s={pop(a, -5) * (hit ? 1 + 0.07 * Math.sin(Math.PI * ramp(f, at, at + 10)) : 1)}>
        {[345, 265, 185, 105].map((r, i) => <circle key={r} r={r} fill={i % 2 ? '#fff' : ring} stroke={c.ink} strokeWidth={W} />)}
        <circle r={42} fill={c.sun} stroke={c.ink} strokeWidth={W} />
      </G>
      {hit &&
        Array.from({ length: 10 }, (_, i) => {
          const t = ramp(f, at, at + 18);
          return <path key={i} transform={`translate(0 -10) rotate(${i * 36 + 12})`} d={`M0 ${-70 - t * 200} v${-70 * (1 - t)}`} stroke={i % 2 ? c.sun : c.ink} strokeWidth={22} strokeLinecap="round" opacity={1 - t} />;
        })}
      {k > 0 && (
        <G x={(1 - k) * 560} y={-10 - (1 - k) * 480} r={quiver}>
          <path d="M0 0 L240 -206" stroke={c.ink} strokeWidth={34} strokeLinecap="round" />
          <path d="M14 -12 L236 -202" stroke={c.sun} strokeWidth={14} strokeLinecap="round" />
          <path d="M200 -172 L214 -262 L306 -340 L296 -254 L380 -236 L288 -158 Z" fill={on(a, c.alt, c.alt2)} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        </G>
      )}
    </>
  );
};

const Magnet: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const on1 = ramp(f, a.hit - 6, a.hit + 6);
  const body = on(a, c.accent, RED);
  return (
    <>
      {[0, 1, 2].map((i) => {
        const t = 1 - loop(f, 36, i * 12);
        return <path key={i} d={`M${-190 - t * 150} ${30 - t * 260} Q0 ${-110 - t * 330} ${190 + t * 150} ${30 - t * 260}`} fill="none" stroke={a.bg === c.deep ? '#fff' : c.ink} strokeWidth={14} strokeDasharray="30 26" strokeLinecap="round" opacity={on1 * 0.6 * Math.sin(Math.PI * t)} />;
      })}
      {Array.from({ length: 8 }, (_, i) => {
        const t = loop(f, 48, i * 6);
        const side = i % 2 ? 1 : -1;
        const pull = t * t;
        const x = side * (150 + ((i * 97) % 240) * (1 - pull)) + wave(f + i * 8, 26, 12) * (1 - t);
        const y = -450 + pull * 520;
        const s = Math.min(1, t * 5) * (1 - 0.35 * pull);
        const o = 1 - t ** 10;
        if (i % 4 === 3) return <G key={i} x={x} y={y} s={s * 1.1} o={o}><circle r={48} fill={c.sun} stroke={c.ink} strokeWidth={W} /><circle r={28} fill="none" stroke="#E59A1C" strokeWidth={8} /></G>;
        if (i % 2) return <Heart key={i} x={x} y={y} s={s * 1.25} o={o} fill={RED} ink={c.ink} r={side * 12} />;
        return <G key={i} x={x} y={y} s={s * 0.42} o={o}><Person a={a} i={i} shirt={[c.alt, c.sun, c.alt2, c.accent][i / 2]} mood="wow" /></G>;
      })}
      <G y={170 + (1 - pop(a, -5)) * 500} s={1.12} r={wave(f, 5, 1.6 * on1)}>
        <path d="M-240 -110 V30 C-240 310 240 310 240 30 V-110 H110 V30 C110 130 -110 130 -110 30 V-110 Z" fill={body} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        {[-1, 1].map((d) => <rect key={d} x={d * 175 - 65} y={-120} width={130} height={92} fill="#fff" stroke={c.ink} strokeWidth={W} />)}
        <path d="M-196 40 C-192 130 -150 178 -96 200" fill="none" stroke="#fff" strokeWidth={20} strokeLinecap="round" opacity={0.75} />
      </G>
    </>
  );
};

/** A made-up signature, worked out as points so the pen can follow it. */
const SIGN = Array.from({ length: 61 }, (_, i) => {
  const t = i / 60;
  return [-170 + t * 330 + Math.sin(t * 26) * 26, Math.sin(t * 19) * 52 * (1 - t * 0.6) - t * 14];
});
const Deal: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const start = Math.min(10, Math.max(4, a.hit - 8));
  const n = Math.max(1, Math.round(ramp(f, start, start + 18) * 60));
  const [px, py] = SIGN[n];
  const stamp = pop(a, start + 18, 9);
  return (
    <G y={(1 - pop(a, -5)) * 500} r={-4 + wave(f, 90, 1.5)}>
      <rect x={-270} y={-400} width={600} height={780} rx={26} fill={on(a, c.alt2, c.alt)} stroke={c.ink} strokeWidth={W} transform="rotate(5)" />
      <rect x={-300} y={-400} width={600} height={780} rx={26} fill="#fff" stroke={c.ink} strokeWidth={W} />
      <rect x={-240} y={-340} width={290} height={40} rx={20} fill={on(a, c.accent, c.alt)} />
      {[470, 420, 480, 360].map((w, i) => <rect key={i} x={-240} y={-250 + i * 56} width={w} height={22} rx={11} fill="#D5D0DD" />)}
      <path d="M-230 250 H230" stroke={c.ink} strokeWidth={9} strokeLinecap="round" />
      <path d={`M${SIGN.slice(0, n + 1).map(([x, y]) => `${x.toFixed(1)} ${(y + 180).toFixed(1)}`).join(' L')}`} fill="none" stroke="#2F55E8" strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" />
      <G x={px + (stamp > 0.2 ? 60 : 0)} y={py + 180 + (stamp > 0.2 ? 60 : 0)} r={34}>
        <path d="M0 0 L-30 -66 V-300 Q-30 -330 0 -330 Q30 -330 30 -300 V-66 Z" fill={c.sun} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        <path d="M0 0 L-14 -32 H14 Z" fill={c.ink} />
        <path d="M-30 -66 H30 M-30 -270 H30" stroke={c.ink} strokeWidth={W} />
      </G>
      <G x={185} y={-270} s={stamp} r={-12}>
        <circle r={132} fill={c.alt} stroke={c.ink} strokeWidth={W} />
        <circle r={104} fill="none" stroke={c.ink} strokeWidth={6} strokeDasharray="14 12" />
        <Tick s={2.3} ink={c.ink} />
      </G>
    </G>
  );
};

const Stars: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const id = useId().replace(/\W/g, '');
  const last = a.hit + 16;
  return (
    <>
      <G x={35} y={-95} r={6} s={pop(a, -3) * 0.92}><rect x={-400} y={-190} width={800} height={440} rx={56} fill={on(a, c.alt2, c.alt)} stroke={c.ink} strokeWidth={W} /></G>
      <G y={30} s={pop(a, -5)} r={wave(f, 80, 1.6)}>
        <rect x={-415} y={-230} width={830} height={470} rx={60} fill="#fff" stroke={c.ink} strokeWidth={W} />
        <clipPath id={id}><circle r={76} /></clipPath>
        <G x={-290} y={-115}>
          <circle r={80} fill={c.alt} stroke={c.ink} strokeWidth={W} />
          <g clipPath={`url(#${id})`}><Person a={a} i={2} y={14} s={0.52} shirt={c.accent} mood={f > last ? 'wow' : 'smile'} /></g>
        </G>
        <rect x={-180} y={-158} width={300} height={34} rx={17} fill={c.ink} opacity={0.85} />
        <rect x={-180} y={-104} width={200} height={26} rx={13} fill="#CFCAD8" />
        {[0, 1, 2, 3, 4].map((i) => {
          const k = pop(a, a.hit - 4 + i * 4, 9);
          return (
            <g key={i} transform={`translate(${-290 + i * 145} 55)`}>
              <path d={STAR} transform="scale(1.2)" fill="#E9E5EF" stroke={c.ink} strokeWidth={8} strokeLinejoin="round" />
              <G s={k * 1.3 * (f > last ? 1 + 0.08 * Math.max(0, wave(f - i * 4, 26)) : 1)} r={(1 - k) * -70}><path d={STAR} fill={c.sun} stroke={c.ink} strokeWidth={8} strokeLinejoin="round" /></G>
            </g>
          );
        })}
        <rect x={-340} y={160} width={610 * ramp(f, -2, 14)} height={26} rx={13} fill="#CFCAD8" />
      </G>
      {[[-330, -330], [310, -350], [370, 340], [-360, 350]].map(([x, y], i) => <Spark key={i} x={x} y={y} s={pop(a, last + i * 2) * (1.1 + wave(f + i * 8, 24, 0.18))} fill={i % 2 ? on(a, c.accent, '#fff') : c.sun} ink={c.ink} r={f} />)}
    </>
  );
};

const DateArt: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const marks: Record<number, string> = { 3: c.sun, 8: c.alt2, 17: c.alt };
  return (
    <G y={20 + (1 - pop(a, -5)) * 500} r={wave(f, 80, 2)}>
      <rect x={-370} y={-320} width={740} height={700} rx={56} fill="#fff" stroke={c.ink} strokeWidth={W} />
      <path d="M-370 -150 V-264 Q-370 -320 -314 -320 H314 Q370 -320 370 -264 V-150 Z" fill={on(a, c.accent, RED)} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
      {[-190, 190].map((x) => <rect key={x} x={x - 24} y={-385} width={48} height={130} rx={24} fill={c.sun} stroke={c.ink} strokeWidth={W} />)}
      <rect x={-110} y={-248} width={220} height={36} rx={18} fill="#fff" />
      {Array.from({ length: 20 }, (_, i) => {
        const s = pop(a, -4 + i * 0.7);
        return (
          <G key={i} x={-272 + (i % 5) * 136} y={-78 + Math.floor(i / 5) * 124} s={s}>
            <rect x={-48} y={-42} width={96} height={84} rx={20} fill={marks[i] ?? '#EDEAF1'} stroke={marks[i] ? c.ink : 'none'} strokeWidth={8} />
            {marks[i] && <Tick s={pop(a, 6 + i) * 0.9} ink={c.ink} />}
          </G>
        );
      })}
      <G y={170}>
        <Heart x={0} y={4} s={pop(a, a.hit + 2) * (1 + 0.1 * Math.max(0, wave(f, 18)))} fill={RED} ink={c.ink} />
        <path d="M-76 -10 C-70 -82 76 -88 80 -4 C82 82 -78 84 -78 2 C-78 -44 -30 -78 20 -76" fill="none" stroke={c.ink} strokeWidth={17} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - ramp(f, a.hit - 4, a.hit + 10)} opacity={f > a.hit - 4 ? 1 : 0} />
      </G>
    </G>
  );
};

const Trophy: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const gold = c.sun;
  const lift = pop(a, a.hit, 8);
  return (
    <>
      <g opacity={0.5 * Math.min(1, lift)}>{Array.from({ length: 10 }, (_, i) => <path key={i} d="M0 0 L-52 -620 H52 Z" fill={a.bg === c.paper ? c.sun : '#fff'} opacity={0.5} transform={`translate(0 -90) rotate(${i * 36 + f * 0.7})`} />)}</g>
      <G y={30 + (1 - pop(a, -5)) * 500} s={1 + 0.1 * lift} r={wave(f, 44, 3)}>
        {[-1, 1].map((d) => (
          <g key={d} fill="none" strokeLinecap="round">
            <path d={`M${d * 190} -230 C${d * 350} -260 ${d * 350} -30 ${d * 150} -10`} stroke={c.ink} strokeWidth={62} />
            <path d={`M${d * 190} -230 C${d * 350} -260 ${d * 350} -30 ${d * 150} -10`} stroke={gold} strokeWidth={42} />
          </g>
        ))}
        <path d="M-40 90 H40 L56 220 H-56 Z" fill="#E59A1C" stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        <path d="M-215 -310 H215 C215 -40 140 110 0 110 C-140 110 -215 -40 -215 -310 Z" fill={gold} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        <path d="M-165 -260 C-160 -130 -130 -40 -84 10" fill="none" stroke="#fff" strokeWidth={24} strokeLinecap="round" opacity={0.85} />
        <rect x={-150} y={210} width={300} height={120} rx={22} fill={on(a, c.accent, c.alt)} stroke={c.ink} strokeWidth={W} />
        <G y={-125} s={1.9 + 0.5 * lift} r={wave(f, 50, 5)}><path d={STAR} fill="#fff" stroke={c.ink} strokeWidth={5} strokeLinejoin="round" /></G>
      </G>
      {f > a.hit &&
        Array.from({ length: 18 }, (_, i) => {
          const t = (f - a.hit) / 46;
          const x = (((i * 137) % 100) / 50 - 1) * 440;
          const y = -470 + ((t * 620 * (0.7 + (i % 5) * 0.12) + i * 83) % 940);
          return <rect key={i} x={-13} y={-22} width={26} height={44} rx={6} fill={[RED, c.alt, c.alt2, '#fff'][i % 4]} stroke={c.ink} strokeWidth={6} transform={`translate(${x + wave(f + i * 7, 30, 18)} ${y}) rotate(${f * 7 + i * 40})`} opacity={Math.min(1, t * 8)} />;
        })}
    </>
  );
};

const Notify: React.FC<ArtProps> = (a) => {
  const { f, c } = a;
  const id = useId().replace(/\W/g, '');
  const at = [-6, Math.min(8, a.hit - 1), a.hit + 4, a.hit + 13, a.hit + 22];
  const came = at.filter((t) => f >= t).length;
  const since = f - (at[came - 1] ?? -20);
  const buzz = came > 1 && since < 8 ? wave(f, 4, 4) * (1 - since / 8) : 0;
  return (
    <>
      {[-1, 1].map((d) => [0, 1].map((i) => <path key={`${d}${i}`} d={`M${d * (330 + i * 62)} ${-120 + i * -30} Q${d * (368 + i * 70)} 0 ${d * (330 + i * 62)} ${120 + i * 30}`} fill="none" stroke={a.bg === c.deep ? '#fff' : c.ink} strokeWidth={20} strokeLinecap="round" opacity={came > 1 ? Math.max(0, 1 - since / 11) : 0} />))}
      <G y={(1 - pop(a, -6)) * 500} r={buzz + wave(f, 90, 1.5)}>
        <rect x={-262} y={-432} width={524} height={864} rx={80} fill={c.ink} stroke="#fff" strokeWidth={8} />
        <clipPath id={id}><rect x={-230} y={-400} width={460} height={800} rx={54} /></clipPath>
        <g clipPath={`url(#${id})`}>
          <rect x={-230} y={-400} width={460} height={800} fill={on(a, c.alt2, c.alt)} />
          <circle cx={170} cy={330} r={240} fill={c.accent} opacity={0.55} />
          <rect x={-60} y={-380} width={120} height={30} rx={15} fill={c.ink} />
          {at.map((t, i) => {
            if (f < t) return null;
            // A new one arrives at the top and moves the others down.
            const down = at.reduce((sum, u, j) => sum + (j > i ? ramp(f, u, u + 8) : 0), 0);
            const k = pop(a, t, 14);
            return (
              <G key={i} y={-250 + down * 152} s={0.8 + 0.2 * k} o={Math.min(1, k * 1.4)}>
                <rect x={-206} y={-64} width={412} height={128} rx={34} fill="#fff" stroke={c.ink} strokeWidth={8} />
                <rect x={-184} y={-40} width={80} height={80} rx={24} fill={[c.sun, c.accent, c.alt, RED, c.sun][i]} stroke={c.ink} strokeWidth={7} />
                {i % 2 ? <Heart x={-144} y={4} s={0.5} fill="#fff" ink={c.ink} /> : <G x={-144} s={0.75}><Tick s={1} ink={c.ink} /></G>}
                <rect x={-84} y={-30} width={[220, 250, 190, 240, 210][i]} height={22} rx={11} fill={c.ink} opacity={0.85} />
                <rect x={-84} y={8} width={[170, 140, 230, 180, 200][i]} height={18} rx={9} fill="#CFCAD8" />
              </G>
            );
          })}
        </g>
      </G>
      <G x={250} y={-385} s={pop(a, 0) * (1 + 0.25 * Math.max(0, 1 - since / 8))}>
        <circle r={78} fill={RED} stroke={c.ink} strokeWidth={W} />
        <text y={32} textAnchor="middle" fontFamily={a.font.family} fontWeight={a.font.weight} fontSize={92} fill="#fff">{came}</text>
      </G>
    </>
  );
};

const ART: Record<SceneId, React.FC<ArtProps>> = {
  shout: Shout, search: SearchPeople, listen: Listen, money: Money, growth: Growth, feed: Feed, skip: Skip, coffee: Coffee,
  trust: Trust, product: Product, film: FilmCam, creator: Creator, audience: Audience, shop: Shop, time: Time, place: Place,
  message: Message, idea: Idea, views: Views, join: Join, love: Love, compare: Compare, confused: Confused, falling: Falling, steps: Steps, rocket: Rocket,
  target: Target, magnet: Magnet, deal: Deal, stars: Stars, date: DateArt, trophy: Trophy, notify: Notify, word: BigWord,
};
export const Art: React.FC<ArtProps & { id: SceneId }> = ({ id, ...a }) => React.createElement(ART[id] ?? BigWord, a);
