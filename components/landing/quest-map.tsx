'use client';

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

/**
 * The landing hero: the semester drawn as a hand-inked adventure map.
 * Every landmark is a real section of the site. On load the trail inks
 * itself in and Topper flies it once; layers drift with the pointer and the
 * scroll. Reduced motion shows the finished map with nothing moving.
 */

type Place = { href: string; label: string; x: number; y: number; art: ReactNode; labelDy?: number };

const TRAIL = 'M70 520 C120 500 150 462 200 432 S300 282 360 252 S470 420 520 422 S620 252 680 232 S770 420 820 422 S900 292 960 272 S1050 420 1080 452 S1150 232 1120 152';
const TRAIL_END = { x: 1120, y: 152 };

const ink = 'quest-ink';

const PLACES: Place[] = [
  {
    href: '/portal', label: 'My JIIT', x: 200, y: 432,
    art: (
      <g>
        <rect x="-24" y="-34" width="48" height="34" className="quest-paper" />
        <path d="M-30 -32 L0 -58 L30 -32Z" className="quest-honey" />
        <rect x="-7" y="-20" width="14" height="20" className="quest-lapis" />
        <path d="M18 -48 V-76 M18 -76 L34 -70 L18 -64" className={ink} fill="none" />
        <path d="M18 -76 L34 -70 L18 -64Z" className="quest-honey" />
      </g>
    ),
  },
  {
    href: '/academics', label: 'Academics', x: 360, y: 252,
    art: (
      <g>
        <path d="M-18 0 V-74 H-22 V-84 H-14 V-78 H-6 V-84 H6 V-78 H14 V-84 H22 V-74 H18 V0Z" className="quest-paper" />
        <path d="M-7 -40 a7 7 0 0 1 14 0 V-28 H-7Z" className="quest-lapis" />
        <path d="M-10 -58 h20 M-10 -14 h20" className={ink} />
        <path d="M-26 0 H26" className={ink} />
      </g>
    ),
  },
  {
    href: '/vault', label: 'Study Vault', x: 520, y: 422,
    art: (
      <g>
        <path d="M-34 -36 L0 -56 L34 -36Z" className="quest-paper" />
        <rect x="-32" y="-36" width="64" height="6" className="quest-sand" />
        {[-24, -8, 8, 24].map(cx => <rect key={cx} x={cx - 3} y="-30" width="6" height="26" className="quest-paper" />)}
        <rect x="-36" y="-4" width="72" height="6" className="quest-sand" />
        <circle cx="0" cy="-44" r="3.5" className="quest-honey" />
      </g>
    ),
  },
  {
    href: '/exams', label: 'Exams', x: 680, y: 232,
    art: (
      <g>
        <path d="M-40 0 V-30 Q0 -52 40 -30 V0Z" className="quest-paper" />
        {[-28, -14, 0, 14, 28].map(cx => <path key={cx} d={`M${cx - 4} 0 V-10 a4 4 0 0 1 8 0 V0`} className="quest-lapis" />)}
        {[-21, -7, 7, 21].map(cx => <path key={cx} d={`M${cx - 3} -18 V-24 a3 3 0 0 1 6 0 V-18Z`} className="quest-lapis" />)}
        <path d="M0 -44 V-62 L14 -57 L0 -52" className="quest-honey" />
      </g>
    ),
  },
  {
    href: '/campus', label: 'Campus', x: 820, y: 422,
    art: (
      <g>
        <rect x="-13" y="-64" width="26" height="64" className="quest-paper" />
        <path d="M-17 -64 L0 -84 L17 -64Z" className="quest-lapis" />
        <circle cx="0" cy="-46" r="8" className="quest-honey" />
        <path d="M0 -46 V-51 M0 -46 L4 -44" className={ink} />
        <rect x="-5" y="-16" width="10" height="16" className="quest-lapis" />
      </g>
    ),
  },
  {
    href: '/community', label: 'Community', x: 960, y: 272,
    art: (
      <g>
        <path d="M-22 -2 L22 -10 M-22 -10 L22 -2" className={ink} strokeWidth="5" />
        <path className="quest-flame" d="M0 -12 C-12 -22 -6 -34 0 -46 C2 -36 12 -30 8 -18 C6 -14 4 -12 0 -12Z" />
        <circle cx="-34" cy="-6" r="6" className="quest-lapis" /><circle cx="34" cy="-6" r="6" className="quest-lapis" />
        <path d="M-40 0 a6 6 0 0 1 12 0 M28 0 a6 6 0 0 1 12 0" className="quest-lapis" />
      </g>
    ),
  },
  {
    href: '/careers', label: 'Careers', x: 1080, y: 452, labelDy: 30,
    art: (
      <g>
        <path d="M-10 0 L-7 -60 H7 L10 0Z" className="quest-paper" />
        <path d="M-9 -22 H9 M-8 -42 H8" className="quest-stripe" />
        <rect x="-9" y="-72" width="18" height="12" className="quest-honey" />
        <path d="M-12 -72 L0 -82 L12 -72Z" className="quest-lapis" />
        <path className="quest-beam" d="M9 -68 L64 -90 L64 -50Z" />
      </g>
    ),
  },
  {
    href: '/hackathons', label: 'Hackathons', x: 1120, y: 152, labelDy: 28,
    art: (
      <g>
        <path d="M-28 -24 H22 Q30 -24 32 -16 H14 L8 -8 H-8 L-14 -16 H-28Z" className="quest-lapis" />
        <rect x="-10" y="-8" width="20" height="8" className="quest-lapis" />
        <path d="M-18 0 H18" className={ink} />
        <g className="quest-sparks"><path d="M-6 -30 L-12 -42 M2 -30 L4 -46 M10 -30 L18 -40" className="quest-honey-line" /></g>
      </g>
    ),
  },
];

function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 0 V-6 M-9 -6 L0 -26 L9 -6Z" className="quest-tree" />;
}

export function QuestMap() {
  const router = useRouter();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [still, setStill] = useState(true);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setStill(media.matches);
    const id = window.setTimeout(update, 0);
    media.addEventListener('change', update);
    return () => { window.clearTimeout(id); media.removeEventListener('change', update); };
  }, []);

  // Depth: layers drift with the pointer and the scroll (CSS variables, no re-render).
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || still) return;
    let frame = 0;
    const pointer = { x: 0, y: 0 };
    const apply = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, -box.top / Math.max(1, box.height)));
      el.style.setProperty('--mx', pointer.x.toFixed(3));
      el.style.setProperty('--my', pointer.y.toFixed(3));
      el.style.setProperty('--sy', progress.toFixed(3));
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(apply); };
    const onMove = (event: PointerEvent) => {
      const box = el.getBoundingClientRect();
      pointer.x = ((event.clientX - box.left) / box.width - 0.5) * 2;
      pointer.y = ((event.clientY - box.top) / box.height - 0.5) * 2;
      schedule();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', schedule, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [still]);

  const go = (href: string) => (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    router.push(href);
  };

  return (
    <div ref={wrapRef} className="quest-map" data-still={still || undefined}>
      <svg viewBox="0 0 1200 600" role="group" aria-label="Map of JIIT Toppers. Each landmark opens a section." preserveAspectRatio="xMidYMid meet">
        <defs>
          <filter id="quest-grain" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="noise" />
            <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.33  0 0 0 0 0.18  0 0 0 0.09 0" />
          </filter>
          <mask id="quest-reveal" maskUnits="userSpaceOnUse">
            <path d={TRAIL} pathLength={1} className="quest-reveal-path" />
          </mask>
          <path id="quest-trail-path" d={TRAIL} />
        </defs>

        {/* Paper */}
        <rect width="1200" height="600" rx="22" className="quest-paper-bg" />
        <rect width="1200" height="600" rx="22" filter="url(#quest-grain)" />

        {/* Far layer: hills, sun, clouds */}
        <g className="quest-layer quest-far">
          <path d="M0 210 Q90 150 190 196 T400 180 T620 170 T860 196 T1200 168 V0 H0Z" className="quest-sky" />
          <path d="M0 214 Q90 154 190 200 T400 184 T620 174 T860 200 T1200 172" className="quest-contour" />
          <path d="M0 244 Q140 210 280 236 T560 226 T900 240 T1200 222" className="quest-contour" />
          <circle cx="930" cy="96" r="34" className="quest-sun" />
          <g className="quest-sun-rays">{Array.from({ length: 10 }, (_, i) => <path key={i} d="M930 46 V34" transform={`rotate(${i * 36} 930 96)`} className="quest-honey-line" />)}</g>
          <g className="quest-cloud quest-cloud-a"><ellipse cx="250" cy="80" rx="46" ry="14" /><ellipse cx="280" cy="68" rx="28" ry="14" /></g>
          <g className="quest-cloud quest-cloud-b"><ellipse cx="640" cy="60" rx="40" ry="12" /><ellipse cx="616" cy="50" rx="22" ry="11" /></g>
        </g>

        {/* Mid layer: river, sea, trees, compass */}
        <g className="quest-layer quest-mid">
          <path d="M1010 600 C1030 540 1060 500 1200 470 V600Z" className="quest-sea" />
          <path d="M1060 560 q10 -6 20 0 t20 0 M1110 520 q10 -6 20 0 t20 0 M1040 590 q10 -6 20 0 t20 0" className="quest-wave" />
          <path d="M590 120 C620 200 540 240 600 320 S700 470 760 520 S900 590 1010 600" className="quest-river" />
          <rect x="583" y="300" width="34" height="12" rx="3" transform="rotate(28 600 306)" className="quest-sand" />
          {[[110, 330, 1], [138, 344, 0.8], [96, 360, 0.9], [440, 330, 1], [466, 318, 0.8], [740, 330, 1], [880, 210, 0.9], [902, 222, 0.75], [300, 520, 1], [326, 534, 0.8], [640, 540, 0.9], [960, 400, 0.8]].map(([x, y, s]) => <Tree key={`${x}-${y}`} x={x} y={y} s={s} />)}
          <g transform="translate(96 116)" className="quest-compass" aria-hidden="true">
            <circle r="30" className="quest-paper" />
            <path d="M0 -26 L6 0 L0 26 L-6 0Z" className="quest-lapis" />
            <path d="M0 -26 L6 0 L-6 0Z" className="quest-honey" />
            <text y="-36" textAnchor="middle" className="quest-hand quest-hand-sm">N</text>
          </g>
        </g>

        {/* The route */}
        <g className="quest-layer quest-near">
          <use href="#quest-trail-path" className="quest-trail-shadow" />
          <use href="#quest-trail-path" className="quest-trail" mask={still ? undefined : 'url(#quest-reveal)'} />
          <g transform="translate(70 520)">
            <path d="M-10 -10 L10 10 M10 -10 L-10 10" className="quest-x" />
            <text x="-6" y="40" className="quest-hand">You are here</text>
          </g>

          {PLACES.map(place => (
            <a key={place.href} href={place.href} onClick={go(place.href)} className="quest-place" aria-label={`Go to ${place.label}`}>
              <g transform={`translate(${place.x} ${place.y})`}>
                <ellipse cx="0" cy="2" rx="44" ry="10" className="quest-place-ground" />
                <g className="quest-place-art">{place.art}</g>
                <text y={place.labelDy ?? 32} textAnchor="middle" className="quest-hand quest-label">{place.label}</text>
                <circle r="58" cy="-26" className="quest-hit" />
              </g>
            </a>
          ))}

          {/* Topper scouting the route */}
          <g className="quest-owl" transform={still ? `translate(${TRAIL_END.x} ${TRAIL_END.y})` : undefined}>
            {!still && (
              <animateMotion dur="5.2s" begin="0.7s" fill="freeze" calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines="0.45 0 0.25 1">
                <mpath href="#quest-trail-path" />
              </animateMotion>
            )}
            <g className="quest-owl-body">
              <path d="M-13 -4 C-22 0 -22 10 -14 12 Z M13 -4 C22 0 22 10 14 12 Z" className="quest-owl-wing" />
              <ellipse rx="13" ry="15" className="quest-lapis" />
              <ellipse cy="6" rx="8" ry="7" className="quest-owl-belly" />
              <circle cx="-5" cy="-4" r="4.6" className="quest-owl-eye" /><circle cx="5" cy="-4" r="4.6" className="quest-owl-eye" />
              <circle cx="-5" cy="-4" r="2" className="quest-owl-pupil" /><circle cx="5" cy="-4" r="2" className="quest-owl-pupil" />
              <path d="M0 0 L-2.4 3 L0 5.6 L2.4 3Z" className="quest-honey" />
              <path d="M-13 -14 L0 -20 L13 -14 L0 -8Z" className="quest-owl-cap" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
