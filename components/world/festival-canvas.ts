import type { FestivalLook } from '@/lib/calendar/festivals.mjs';
import { createPace } from '@/lib/world/pace.mjs';

/**
 * Light 2D festival effects on one canvas behind the page, for when the 3D
 * fort is off, still loading or standing still. Loaded only on a festival day
 * or during a preview.
 *
 * Every effect is worked out from the clock alone (no per-frame state), so one
 * call draws any moment: that is also how the still picture for reduced motion
 * is made. Shapes are drawn once into small sprites and only stamped after.
 */

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, night: boolean) => void;
/**
 * Space kept clear above and below: the site header and the phone tab bar, or nothing inside a panel.
 * `beside`: something stands in the middle of the floor (Topper, on phones), so keep to its two sides.
 * `panel`: inside a card, where words fill the middle on a phone.
 */
type Frame = { top: number; bottom: number; beside?: boolean; panel?: boolean };
type Sprite = HTMLCanvasElement;

export type FestivalCanvas = {
  setNight: (night: boolean) => void;
  /** Stops moving and keeps one picture (reduced motion). */
  setStill: (still: boolean) => void;
  /** Hidden by focus mode: nothing is drawn at all. */
  setPaused: (paused: boolean) => void;
  dispose: () => void;
};

const TAU = Math.PI * 2;
/** Phones and modest laptops draw a little less often, which slow drifting shapes hide well. */
const frameMs = (low: boolean) => 1000 / (low ? 20 : 30);
/** A moment at which every effect looks full, for the still picture. */
const STILL_AT = 41.3;

/** The same number in 0..1 for the same seed, every time. */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const frac = (n: number) => n - Math.floor(n);
/** Spreads 0..1 across the page, with more towards the sides on wide screens, where no card covers it. */
const toSides = (u: number, w: number) => {
  if (w < 900) return u;
  const s = u * 2 - 1;
  return 0.5 + (Math.sign(s) * Math.abs(s) ** 0.42) / 2;
};

function sprite(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): Sprite {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) paint(ctx);
  return c;
}

/** A soft round spot fading out from the middle. */
function soft(color: string, core = 0): Sprite {
  return sprite(64, 64, ctx => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 64, 64);
    if (core) {
      const white = ctx.createRadialGradient(32, 32, 0, 32, 32, 32 * core);
      white.addColorStop(0, '#fff');
      white.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = white;
      ctx.fillRect(0, 0, 64, 64);
    }
    // Faded with a mask: fading to `transparent` (clear black) would leave a grey rim.
    const mask = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    mask.addColorStop(core, '#000');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 64, 64);
  });
}

/** Stamps a sprite centred on a point. */
function stamp(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, size: number) {
  ctx.drawImage(s, x - size / 2, y - size / 2, size, size);
}

// ------------------------------------------------------------------ snow
function snow(count: number): Draw {
  // By day a white flake needs a cool edge to show against a pale sky.
  const flake = (rgb: string, edge: number) => sprite(32, 32, ctx => {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.72, `rgba(${rgb},${edge})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  });
  const crystal = (ink: string) => sprite(48, 48, ctx => {
    ctx.translate(24, 24);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i += 1) {
      ctx.rotate(TAU / 6);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -20);
      ctx.moveTo(-5, -17);
      ctx.lineTo(0, -12);
      ctx.lineTo(5, -17);
      ctx.stroke();
    }
  });
  const dayFlake = flake('120,146,184', 0.55);
  const nightFlake = flake('214,228,255', 0.4);
  const dayCrystal = crystal('#7f9cc4');
  const nightCrystal = crystal('#eaf2ff');
  return (ctx, w, h, t, night) => {
    for (let i = 0; i < count; i += 1) {
      const near = hash(i + 1);
      const speed = 20 + near * 46;
      const y = frac(hash(i + 200) + (t * speed) / (h + 40)) * (h + 40) - 20;
      const x = toSides(hash(i + 400), w) * w + Math.sin(t * 0.3 + i) * 26 * near + Math.sin(t * 0.8 + i * 2) * 9;
      ctx.globalAlpha = 0.45 + near * 0.55;
      if (i % 7 === 0) {
        const size = 13 + near * 12;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 0.25 + i);
        stamp(ctx, night ? nightCrystal : dayCrystal, 0, 0, size);
        ctx.restore();
      } else stamp(ctx, night ? nightFlake : dayFlake, x, y, 4 + near * 8);
    }
  };
}

// ------------------------------------------------------------------ fireworks (after dark only)
function fireworks(bursts: number, sparks: number): Draw {
  const colours = ['#ffd54f', '#ff5c93', '#66f2b0', '#ff9e42', '#c58bff', '#62cfff'].map(c => soft(c, 0.22));
  return (ctx, w, h, t, night) => {
    if (!night) return;
    ctx.globalCompositeOperation = 'lighter';
    for (let b = 0; b < bursts; b += 1) {
      const period = 3.4 + hash(b + 7) * 1.4;
      const clock = t / period + b / bursts;
      const turn = Math.floor(clock);
      const p = clock - turn;
      const seed = b * 91 + turn * 17;
      const cx = w * (0.06 + hash(seed) * 0.88);
      const cy = h * (0.12 + hash(seed + 1) * 0.36);
      const glow = colours[Math.floor(hash(seed + 2) * colours.length)];
      if (p < 0.24) {
        // The shell climbs.
        const k = p / 0.24;
        const y = h + (cy - h) * (1 - (1 - k) ** 2);
        for (let i = 0; i < 5; i += 1) {
          ctx.globalAlpha = 0.8 - i * 0.15;
          stamp(ctx, glow, cx + Math.sin(k * 9 + i) * 1.5, y + i * 9, 10 - i * 1.4);
        }
        continue;
      }
      const k = (p - 0.24) / 0.76;
      const reach = (0.12 + hash(seed + 3) * 0.07) * Math.min(w * 1.3, h) * (1 - (1 - Math.min(1, k * 1.5)) ** 3);
      const fade = Math.min(1, k * 14) * (1 - k) ** 1.4;
      for (let i = 0; i < sparks; i += 1) {
        const a = (i / sparks) * TAU + hash(seed + i) * 0.2;
        const r = reach * (i % 3 === 0 ? 0.55 : 0.85 + hash(i + seed) * 0.2);
        const drop = k * k * h * 0.07;
        ctx.globalAlpha = fade * (0.7 + 0.3 * Math.sin(t * 18 + i * 3));
        stamp(ctx, glow, cx + Math.cos(a) * r, cy + Math.sin(a) * r + drop, 11 - k * 5);
        ctx.globalAlpha = fade * 0.4;
        stamp(ctx, glow, cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86 + drop * 0.8, 7);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  };
}

// ------------------------------------------------------------------ bonfire and sparks
function bonfire(low: boolean, frame: Frame): Draw {
  const flames = ['#fff0a8', '#ffc247', '#ff8a24', '#e8481c'].map(c => soft(c));
  const spark = soft('#ffb13d', 0.25);
  const glow = soft('rgba(255,140,40,0.55)');
  const sparks = low ? 26 : 60;
  const tongues = low ? 26 : 38;
  const wood = sprite(160, 60, ctx => {
    ctx.lineCap = 'round';
    for (const [x1, y1, x2, y2, c] of [[14, 50, 128, 22, '#4a2d18'], [146, 50, 32, 22, '#5b3920'], [30, 52, 132, 52, '#3a2212']] as const) {
      ctx.strokeStyle = c;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.fillStyle = '#c79a63';
      ctx.beginPath();
      ctx.arc(x1, y1, 5, 0, TAU);
      ctx.fill();
    }
  });
  return (ctx, w, h, t, night) => {
    const spots = frame.beside ? [0.15, 0.85] : w < 720 ? [0.5] : [0.09, 0.91];
    const size = Math.min(1, Math.max(0.62, w / 1300));
    spots.forEach((at, s) => {
      const x = w * at;
      const base = h - 26 * size - frame.bottom;
      if (night) {
        ctx.globalAlpha = 0.5 + 0.08 * Math.sin(t * 7 + s) + 0.05 * Math.sin(t * 13);
        stamp(ctx, glow, x, base - 40 * size, 560 * size);
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(wood, x - 80 * size, base - 26 * size, 160 * size, 60 * size);
      ctx.globalCompositeOperation = night ? 'lighter' : 'source-over';
      for (let i = 0; i < tongues; i += 1) {
        const p = frac(t * (0.75 + hash(i + s * 50) * 0.6) + hash(i + 90));
        const spread = (hash(i + 30) - 0.5) * 92 * size * (1 - p * 0.8);
        const y = base - 6 * size - p * (110 + hash(i + 60) * 70) * size;
        ctx.globalAlpha = Math.min(1, p * 8) * (1 - p) * (night ? 0.42 : 0.85);
        stamp(ctx, flames[Math.min(3, Math.floor(p * 3 + hash(i) * 1.2))], x + spread + Math.sin(t * 5 + i) * 7 * p, y, (74 - p * 46) * size);
      }
      ctx.globalCompositeOperation = 'source-over';
    });
    if (night) ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < sparks; i += 1) {
      const from = spots[i % spots.length] * w;
      const p = frac(t * (0.1 + hash(i + 5) * 0.14) + hash(i + 11));
      const side = from < w / 2 && spots.length > 1 ? 0.7 : from > w / 2 ? -0.7 : 0;
      const x = from + (hash(i + 21) - 0.5) * 60 + (side + hash(i + 31) - 0.5) * p * w * 0.34 + Math.sin(t * 2 + i) * 10 * p;
      const y = h - frame.bottom - 60 - p * h * (0.55 + hash(i + 41) * 0.4);
      ctx.globalAlpha = Math.min(1, p * 12) * (1 - p) * (0.65 + 0.35 * Math.sin(t * 9 + i * 2));
      stamp(ctx, spark, x, y, 5 + hash(i) * 6);
    }
    ctx.globalCompositeOperation = 'source-over';
  };
}

// ------------------------------------------------------------------ kites
const KITE_COLOURS = [['#e53957', '#ffd23f'], ['#1f8fe0', '#ffffff'], ['#ff8a1f', '#7a2fb8'], ['#16a374', '#ffe066'], ['#d63384', '#38c6d9'], ['#f4c20d', '#c62839']];
/** Saffron, white and green panels. Plain cloth colours: no chakra, since these are kites and not the flag. */
const KITE_TRICOLOUR = [['#ff9933', '#ffffff', '#138808']];

function kites(count: number, palette: string[][]): Draw {
  const body = palette.map(colours => sprite(120, 132, ctx => {
    ctx.translate(60, 60);
    const diamond = () => {
      ctx.beginPath();
      ctx.moveTo(0, -54);
      ctx.lineTo(50, 0);
      ctx.lineTo(0, 54);
      ctx.lineTo(-50, 0);
      ctx.closePath();
    };
    ctx.save();
    diamond();
    ctx.clip();
    if (colours.length === 3) {
      colours.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(-60, -54 + i * 36, 120, 37); });
    } else {
      ctx.fillStyle = colours[0];
      ctx.fillRect(-60, -60, 120, 120);
      ctx.fillStyle = colours[1];
      ctx.fillRect(0, -60, 60, 60);
      ctx.fillRect(-60, 0, 60, 60);
    }
    ctx.restore();
    // The paper tail fin, the bamboo cross and an edge that shows on any sky.
    ctx.fillStyle = colours[colours.length - 1];
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(13, 70);
    ctx.lineTo(-13, 70);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,20,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -54);
    ctx.lineTo(0, 54);
    ctx.moveTo(-50, 0);
    ctx.quadraticCurveTo(0, -34, 50, 0);
    ctx.stroke();
    diamond();
    ctx.stroke();
  }));
  return (ctx, w, h, t, night) => {
    for (let i = 0; i < count; i += 1) {
      // Kept to the two sides on wide screens, where no card covers them.
      const slot = toSides((i + 0.5) / count, w);
      const x = w * (slot + (hash(i + 3) - 0.5) * 0.08) + Math.sin(t * (0.3 + hash(i) * 0.25) + i * 2) * w * 0.035;
      const y = h * (0.15 + hash(i + 13) * 0.52) + Math.sin(t * (0.45 + hash(i + 2) * 0.3) + i) * h * 0.05;
      const size = (w < 720 ? 44 : 60) * (0.75 + hash(i + 23) * 0.6);
      const lean = Math.cos(t * (0.3 + hash(i) * 0.25) + i * 2) * 0.32;
      ctx.globalAlpha = night ? 0.5 : 0.62;
      ctx.strokeStyle = night ? '#e8eefc' : '#5b6474';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (slot < 0.5 ? -30 : 30), h * 0.75, w * (0.5 + (slot - 0.5) * 1.3), h + 20);
      ctx.stroke();
      ctx.globalAlpha = night ? 0.88 : 1;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(lean);
      ctx.drawImage(body[i % body.length], -size / 2, -size / 2, size, size * 1.1);
      ctx.restore();
    }
  };
}

// ------------------------------------------------------------------ strings across the top
/** Points along strings sagging between hooks across the width of the page. */
function eachOnString(w: number, top: number, gap: number, visit: (x: number, y: number, i: number, slope: number) => void) {
  const span = w < 720 ? w / 2 : w / 4;
  const n = Math.floor(w / gap);
  for (let i = 0; i <= n; i += 1) {
    const x = (i + 0.5) * (w / (n + 1));
    const u = frac(x / span);
    visit(x, top + Math.sin(u * Math.PI) * 24, i, Math.cos(u * Math.PI));
  }
}

function wire(ctx: CanvasRenderingContext2D, w: number, top: number, night: boolean) {
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = night ? '#c9b78a' : '#6a5a3c';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  eachOnString(w, top, 12, (x, y, i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

function lightString(colours: string[], frame: Frame): Draw {
  const bulbs = colours.map(c => soft(c, 0.12));
  const cores = colours.map(c => sprite(16, 20, ctx => {
    ctx.fillStyle = '#4b4334';
    ctx.fillRect(5, 0, 6, 5);
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(8, 12, 5.5, 7.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(6, 9, 1.6, 2.6, 0, 0, TAU);
    ctx.fill();
  }));
  return (ctx, w, _h, t, night) => {
    wire(ctx, w, frame.top, night);
    eachOnString(w, frame.top, w < 720 ? 30 : 38, (x, y, i) => {
      const on = 0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.9);
      ctx.globalAlpha = 1;
      ctx.drawImage(cores[i % cores.length], x - 7, y - 1, 14, 18);
      ctx.globalAlpha = on * (night ? 0.95 : 0.6);
      stamp(ctx, bulbs[i % bulbs.length], x, y + 10, night ? 44 : 30);
    });
  };
}

function pennants(colours: string[], frame: Frame): Draw {
  return (ctx, w, _h, t, night) => {
    wire(ctx, w, frame.top, night);
    ctx.globalAlpha = night ? 0.85 : 1;
    eachOnString(w, frame.top, w < 720 ? 24 : 32, (x, y, i) => {
      const sway = Math.sin(t * 2 + i * 0.7) * 3;
      ctx.fillStyle = colours[i % colours.length];
      ctx.beginPath();
      ctx.moveTo(x - 10, y);
      ctx.lineTo(x + 10, y);
      ctx.lineTo(x + sway, y + 22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(70,60,40,0.35)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    });
  };
}

// ------------------------------------------------------------------ marigold garlands and a full moon
function garlands(frame: Frame): Draw {
  const flower = (light: string, dark: string) => sprite(40, 40, ctx => {
    for (const [r, n, c] of [[14, 11, dark], [9, 8, light], [4, 5, dark]] as const) {
      ctx.fillStyle = c;
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * TAU;
        ctx.beginPath();
        ctx.arc(20 + Math.cos(a) * r, 20 + Math.sin(a) * r, 5.5, 0, TAU);
        ctx.fill();
      }
    }
  });
  const flowers = [flower('#ffb01f', '#ee7d00'), flower('#ffd34a', '#f2a100')];
  return (ctx, w, h, t, night) => {
    const small = w < 720;
    const size = small ? 15 : 19;
    ctx.globalAlpha = night ? 0.92 : 1;
    eachOnString(w, frame.top, small ? 11 : 14, (x, y, i) => stamp(ctx, flowers[i % 2], x, y, size));
    // Strands hang where the garland is tied up, longest at the sides.
    const ties = small ? 2 : 4;
    for (let s = 0; s <= ties; s += 1) {
      const x = Math.min(w - size, Math.max(size, (s / ties) * w));
      const beads = Math.round((s === 0 || s === ties ? 0.3 : 0.07) * h / (size * 0.72));
      for (let i = 1; i <= beads; i += 1) {
        stamp(ctx, flowers[i % 2], x + Math.sin(t * 1.1 + s * 2) * i * 0.35, frame.top + i * size * 0.72, size * (i === beads ? 1.5 : 0.9));
      }
    }
  };
}

/** Guru Nanak Jayanti falls on the full moon of Kartik. Only after dark. */
function fullMoon(frame: Frame): Draw {
  const halo = soft('rgba(255,226,160,0.7)');
  const disc = sprite(120, 120, ctx => {
    ctx.fillStyle = '#fbeec4';
    ctx.beginPath();
    ctx.arc(60, 60, 56, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(190,160,100,0.28)';
    for (const [x, y, r] of [[42, 44, 13], [74, 38, 8], [70, 74, 16], [38, 80, 7]] as const) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  });
  return (ctx, w, h, t, night) => {
    if (!night || (frame.panel && w < 720)) return;
    const size = w < 720 ? 52 : 84;
    const x = w * (w < 720 ? 0.8 : 0.84);
    ctx.globalAlpha = 0.55 + 0.05 * Math.sin(t * 0.8);
    stamp(ctx, halo, x, h * 0.27, size * 2.6);
    ctx.globalAlpha = 1;
    stamp(ctx, disc, x, h * 0.27, size);
  };
}

// ------------------------------------------------------------------ diyas along the foot of the page
function diyas(motes: number, frame: Frame): Draw {
  const lamp = sprite(72, 40, ctx => {
    const clay = ctx.createLinearGradient(0, 8, 0, 40);
    clay.addColorStop(0, '#d8763b');
    clay.addColorStop(1, '#7c3413');
    ctx.fillStyle = clay;
    ctx.beginPath();
    ctx.moveTo(3, 11);
    ctx.quadraticCurveTo(36, 24, 69, 11);
    ctx.quadraticCurveTo(58, 39, 36, 39);
    ctx.quadraticCurveTo(14, 39, 3, 11);
    ctx.fill();
    ctx.fillStyle = '#ffcf74';
    for (let i = 0; i < 6; i += 1) ctx.fillRect(16 + i * 7, 24 + Math.sin((i / 5) * Math.PI) * 4, 3, 3);
  });
  const flame = sprite(24, 44, ctx => {
    const g = ctx.createLinearGradient(0, 0, 0, 44);
    g.addColorStop(0, '#ff8a1c');
    g.addColorStop(0.55, '#ffc53d');
    g.addColorStop(1, '#fff6cf');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(12, 1);
    ctx.bezierCurveTo(24, 20, 23, 42, 12, 42);
    ctx.bezierCurveTo(1, 42, 0, 20, 12, 1);
    ctx.fill();
  });
  const halo = soft('rgba(255,176,64,0.75)');
  const mote = soft('#ffc35a', 0.2);
  return (ctx, w, h, t, night) => {
    const gap = w < 720 ? 78 : 118;
    const n = Math.max(3, Math.floor(w / gap));
    const foot = h - 14 - frame.bottom;
    for (let i = 0; i < n; i += 1) {
      const x = (i + 0.5) * (w / n);
      if (frame.beside && Math.abs(x / w - 0.5) < 0.2) continue;
      const flicker = 0.9 + 0.08 * Math.sin(t * 9 + i * 4) + 0.05 * Math.sin(t * 17 + i);
      ctx.globalAlpha = (night ? 0.85 : 0.42) * flicker;
      stamp(ctx, halo, x, foot - 26, night ? 128 : 84);
      ctx.globalAlpha = 1;
      ctx.drawImage(lamp, x - 24, foot - 16, 48, 27);
      const fh = 25 * flicker;
      ctx.drawImage(flame, x - 7 + Math.sin(t * 5 + i * 3), foot - 9 - fh, 14, fh);
    }
    for (let i = 0; i < motes; i += 1) {
      const p = frac(t * (0.03 + hash(i + 4) * 0.035) + hash(i + 8));
      ctx.globalAlpha = Math.sin(p * Math.PI) * (night ? 0.75 : 0.5);
      stamp(ctx, mote, hash(i + 12) * w + Math.sin(t * 0.7 + i) * 20, foot - 20 - p * h * 0.8, 6 + hash(i) * 7);
    }
  };
}

// ------------------------------------------------------------------ holi
function gulal(clouds: number, specks: number): Draw {
  const colours = ['#ff2d8e', '#ffb300', '#1fc65a', '#00b4e0', '#8a45ff', '#ff6a21'];
  const puffs = colours.map(c => sprite(128, 128, ctx => {
    // A lump of small soft spots reads as powder; one smooth disc would read as a light.
    for (let i = 0; i < 26; i += 1) {
      const a = hash(i + 1) * TAU;
      const r = hash(i + 40) * 34;
      const size = 14 + hash(i + 70) * 18;
      const x = 64 + Math.cos(a) * r;
      const y = 64 + Math.sin(a) * r;
      const g = ctx.createRadialGradient(x, y, 0, x, y, size);
      g.addColorStop(0, `${c}66`);
      g.addColorStop(1, `${c}00`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
  }));
  return (ctx, w, h, t, night) => {
    for (let i = 0; i < clouds; i += 1) {
      const clock = t * (0.11 + hash(i + 6) * 0.05) + i / clouds;
      const turn = Math.floor(clock);
      const p = clock - turn;
      const seed = i * 13 + turn * 7;
      // Thrown in from the two sides, slowing as they spread.
      const dir = i % 2 ? -1 : 1;
      const out = 1 - (1 - p) ** 3;
      const x = (dir > 0 ? -0.05 : 1.05) * w + dir * out * w * (0.14 + hash(seed) * 0.3);
      const y = h * (0.2 + hash(seed + 1) * 0.65) - Math.sin(p * Math.PI) * h * 0.1 + p * p * h * 0.08;
      const size = Math.min(w * 0.9, 460) * (0.35 + out * 0.75);
      ctx.globalAlpha = Math.min(1, p * 7) * (1 - p) * (night ? 0.8 : 0.95);
      stamp(ctx, puffs[Math.floor(hash(seed + 2) * puffs.length)], x, y, size);
    }
    for (let i = 0; i < specks; i += 1) {
      const p = frac(t * (0.05 + hash(i + 9) * 0.06) + hash(i + 19));
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
      ctx.fillStyle = colours[i % colours.length];
      const s = 2 + hash(i) * 3.4;
      ctx.fillRect(hash(i + 29) * w + Math.sin(t + i) * 24, p * h, s, s);
    }
  };
}

// ------------------------------------------------------------------ marigold petals
function petals(count: number): Draw {
  const kinds = [['#ffc928', '#f08a00'], ['#ff9f1c', '#d95d00'], ['#ffe066', '#eea400'], ['#ff7a45', '#c4391d']].map(([a, b]) => sprite(32, 40, ctx => {
    const g = ctx.createLinearGradient(0, 0, 0, 40);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(16, 39);
    ctx.bezierCurveTo(-3, 26, 0, 6, 9, 4);
    ctx.quadraticCurveTo(13, 1, 16, 5);
    ctx.quadraticCurveTo(19, 1, 23, 4);
    ctx.bezierCurveTo(32, 6, 35, 26, 16, 39);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,60,0,0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(16, 36);
    ctx.lineTo(16, 10);
    ctx.stroke();
  }));
  return (ctx, w, h, t, night) => {
    for (let i = 0; i < count; i += 1) {
      const near = hash(i + 1);
      const y = frac(hash(i + 50) + (t * (22 + near * 30)) / (h + 60)) * (h + 60) - 30;
      const x = toSides(hash(i + 90), w) * w + Math.sin(t * (0.5 + near * 0.5) + i) * 34;
      const size = 11 + near * 12;
      ctx.globalAlpha = (0.7 + near * 0.3) * (night ? 0.88 : 1);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(t * 0.8 + i) * 1.1 + i);
      // Turning over as it falls.
      ctx.scale(0.35 + 0.65 * Math.abs(Math.cos(t * (0.9 + near) + i)), 1);
      ctx.drawImage(kinds[i % kinds.length], -size / 2, -size * 0.62, size, size * 1.25);
      ctx.restore();
    }
  };
}

// ------------------------------------------------------------------ eid
function crescentLanterns(frame: Frame): Draw {
  const lantern = (glass: string) => sprite(60, 100, ctx => {
    ctx.fillStyle = '#a57a24';
    ctx.beginPath();
    ctx.moveTo(30, 2);
    ctx.lineTo(48, 24);
    ctx.lineTo(12, 24);
    ctx.fill();
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.moveTo(12, 26);
    ctx.lineTo(48, 26);
    ctx.lineTo(56, 52);
    ctx.lineTo(44, 82);
    ctx.lineTo(16, 82);
    ctx.lineTo(4, 52);
    ctx.fill();
    ctx.strokeStyle = '#a57a24';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(30, 26);
    ctx.lineTo(30, 82);
    ctx.moveTo(4, 52);
    ctx.lineTo(56, 52);
    ctx.stroke();
    ctx.fillStyle = '#a57a24';
    ctx.fillRect(14, 82, 32, 7);
    ctx.fillRect(27, 89, 6, 10);
  });
  const lamps = [lantern('#ffe59a'), lantern('#9fdcb0'), lantern('#ffd27a')];
  const halo = soft('rgba(255,206,110,0.8)');
  const moon = sprite(120, 120, ctx => {
    ctx.fillStyle = '#e8bf4f';
    ctx.beginPath();
    ctx.arc(56, 60, 46, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(74, 50, 39, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#f3d27a';
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 ? 5.5 : 13;
      const a = (i / 10) * TAU - Math.PI / 2;
      ctx.lineTo(86 + Math.cos(a) * r, 48 + Math.sin(a) * r);
    }
    ctx.fill();
  });
  return (ctx, w, h, t, night) => {
    const small = w < 720;
    const at = small ? [0.09, 0.91] : [0.05, 0.12, 0.88, 0.95];
    const top = frame.top - 40;
    at.forEach((u, i) => {
      const len = h * (small ? 0.1 + 0.05 * i : 0.14 + hash(i + 2) * 0.16) + 40;
      const swing = Math.sin(t * 0.9 + i * 1.7) * 0.07;
      const size = small ? 38 : 54;
      ctx.save();
      ctx.translate(w * u, top);
      ctx.rotate(swing);
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = night ? '#d9c48c' : '#7a6432';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, len);
      ctx.stroke();
      ctx.globalAlpha = (night ? 0.75 : 0.3) * (0.92 + 0.08 * Math.sin(t * 3 + i));
      stamp(ctx, halo, 0, len + size * 0.9, size * 3.6);
      ctx.globalAlpha = 1;
      ctx.drawImage(lamps[i % lamps.length], -size / 2, len, size, size * 1.67);
      ctx.restore();
    });
    const m = small ? 58 : 92;
    ctx.globalAlpha = night ? 0.6 : 0.25;
    stamp(ctx, halo, w * (small ? 0.76 : 0.79), h * 0.2 + 30, m * 2.2);
    ctx.globalAlpha = 1;
    stamp(ctx, moon, w * (small ? 0.76 : 0.79), h * 0.2 + 30, m);
  };
}

// ------------------------------------------------------------------ balloons and confetti
function balloons(count: number, bits: number): Draw {
  const colours = ['#e5484d', '#f2a516', '#2f9e6d', '#2f7fe0', '#a24bd6', '#ec5fa0'];
  const shapes = colours.map(c => sprite(64, 84, ctx => {
    const g = ctx.createRadialGradient(24, 24, 3, 32, 34, 34);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.22, c);
    g.addColorStop(1, c);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(32, 36, 26, 32, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(32, 66);
    ctx.lineTo(38, 76);
    ctx.lineTo(26, 76);
    ctx.fill();
  }));
  return (ctx, w, h, t, night) => {
    for (let i = 0; i < bits; i += 1) {
      const y = frac(hash(i + 70) + (t * (30 + hash(i) * 34)) / (h + 30)) * (h + 30) - 15;
      ctx.globalAlpha = 0.85;
      ctx.save();
      ctx.translate(toSides(hash(i + 33), w) * w + Math.sin(t * 0.9 + i) * 22, y);
      ctx.rotate(t * (0.6 + hash(i)) + i);
      ctx.scale(1, Math.cos(t * 2.4 + i));
      ctx.fillStyle = colours[i % colours.length];
      ctx.fillRect(-4, -2.5, 8, 5);
      ctx.restore();
    }
    const size = w < 720 ? 36 : 54;
    for (let i = 0; i < count; i += 1) {
      const p = frac(hash(i + 6) + t * (0.022 + hash(i + 16) * 0.016));
      const x = toSides((i + 0.5) / count, w) * w + Math.sin(t * 0.6 + i * 2) * 18;
      const y = h + size * 2 - p * (h + size * 4);
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = night ? '#dfe6f5' : '#5d6472';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y + size * 0.55);
      ctx.quadraticCurveTo(x + Math.sin(t + i) * 12, y + size * 1.1, x, y + size * 1.7);
      ctx.stroke();
      ctx.globalAlpha = night ? 0.85 : 0.95;
      ctx.drawImage(shapes[i % shapes.length], x - size / 2, y - size * 0.65, size, size * 1.31);
    }
  };
}

const WARM = ['#ffd27a', '#ffb84d', '#fff0c2'];
const FESTIVE = ['#ff5a5f', '#ffd24a', '#35c98a', '#4aa8ff'];

/** What each look draws, back to front. `area` is the page size in CSS pixels. */
function layersFor(look: FestivalLook, low: boolean, area: number, frame: Frame): Draw[] {
  const some = (most: number) => Math.round(Math.min(1, Math.max(0.4, area / 1_300_000)) * most * (low ? 0.55 : 1));
  switch (look) {
    case 'snow': return [snow(some(150)), lightString(FESTIVE, frame)];
    case 'newyear': return [fireworks(low ? 2 : 4, low ? 26 : 44), snow(some(90)), lightString(WARM, frame)];
    case 'bonfire': return [bonfire(low, frame)];
    case 'kites': return [kites(low ? 5 : 10, KITE_COLOURS)];
    case 'tricolour': return [kites(low ? 4 : 7, KITE_TRICOLOUR), pennants(['#ff9933', '#ffffff', '#138808'], frame)];
    case 'diwali': return [fireworks(low ? 2 : 4, low ? 26 : 44), diyas(some(14), frame)];
    case 'holi': return [gulal(low ? 6 : 12, some(70))];
    case 'petals': return [petals(some(60))];
    case 'diyas': return [diyas(some(26), frame)];
    case 'eid': return [crescentLanterns(frame)];
    case 'confetti': return [balloons(low ? 5 : 9, some(70))];
    case 'gurpurab': return [fullMoon(frame), petals(some(22)), diyas(some(14), frame), garlands(frame)];
    default: return [lightString(WARM, frame)];
  }
}

export function startFestivalCanvas(canvas: HTMLCanvasElement, options: { look: FestivalLook; night: boolean; still: boolean; low: boolean; panel?: boolean; floor?: () => number | null }): FestivalCanvas {
  const ctx = canvas.getContext('2d');
  let { night, still } = options;
  let paused = false;
  let disposed = false;
  let frame = 0;
  let last = 0;
  let w = 0;
  let h = 0;
  let layers: Draw[] = [];
  const step = frameMs(options.low);
  const begun = performance.now();
  const pace = createPace();

  const paint = (seconds: number) => {
    if (!ctx || !w) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    for (const draw of layers) draw(ctx, w, h, seconds, night);
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    // A device that cannot keep up keeps the decoration as a still picture.
    if (pace.tooSlow(now)) { still = true; sync(); return; }
    if (now - last < step - 4) return;
    last = now;
    const started = performance.now();
    paint(STILL_AT + (now - begun) / 1000);
    pace.drew(performance.now() - started);
  };

  /** Runs only while there is something to see; otherwise one picture at most. */
  function sync() {
    const run = !disposed && !paused && !still && !document.hidden && layers.length > 0;
    if (run && !frame) {
      pace.rest();
      frame = requestAnimationFrame(tick);
    } else if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    if (!run && still && !paused && !disposed) paint(STILL_AT);
  }

  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, options.low ? 1 : 1.25);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx?.setTransform(canvas.width / Math.max(1, w), 0, 0, canvas.height / Math.max(1, h), 0, 0);
    const narrow = w < 720;
    // A phone sees only the top of the panel, so its floor is where Topper stands, not the panel's foot.
    const floor = options.panel && narrow ? options.floor?.() ?? null : null;
    const edge: Frame = options.panel ? { top: 12, bottom: floor === null ? 0 : Math.max(0, h - floor), beside: floor !== null, panel: true } : { top: narrow ? 64 : 86, bottom: narrow ? 74 : 0 };
    layers = w && h ? layersFor(options.look, options.low, w * h, edge) : [];
    if (still && !paused) paint(STILL_AT);
    sync();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener('visibilitychange', sync);

  return {
    setNight(value) { if (value !== night) { night = value; if (!frame) sync(); } },
    setStill(value) { if (value !== still) { still = value; sync(); } },
    setPaused(value) { if (value !== paused) { paused = value; sync(); } },
    dispose() {
      disposed = true;
      sync();
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      // Hand the memory back at once instead of waiting for the collector.
      canvas.width = 0;
      canvas.height = 0;
      layers = [];
    },
  };
}
