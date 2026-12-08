import type { NormPoint, Stroke } from './strokeVectorizer';

export type ArtworkCategory =
  | 'Scenery'
  | 'Backgrounds'
  | 'Animals'
  | 'Nature'
  | 'Architecture'
  | 'Vehicles'
  | 'Mandala'
  | 'Fantasy'
  | 'Space'
  | 'Portraits';

export interface LibraryArtwork {
  id: string;
  name: string;
  category: ArtworkCategory;
  strokes: Stroke[];
  colors: string[];
  detailTag: string;
}

const PAL = {
  ink: '#0F172A',
  red: '#DC2626',
  blue: '#2563EB',
  green: '#16A34A',
  amber: '#D97706',
  purple: '#7C3AED',
  cyan: '#0891B2',
  pink: '#DB2777',
} as const;

type Draft = { strokes: Stroke[]; colors: string[] };

function createDraft(): Draft {
  return { strokes: [], colors: [] };
}

function addStroke(d: Draft, pts: Stroke, color: string = PAL.ink) {
  if (pts.length < 2) return;
  const clamped: Stroke = pts.map(([x, y]) => [
    Math.max(0.03, Math.min(0.97, x)),
    Math.max(0.03, Math.min(0.97, y)),
  ]);
  d.strokes.push(clamped);
  d.colors.push(color);
}

function circle(cx: number, cy: number, rx: number, ry = rx, steps = 28): Stroke {
  const pts: NormPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, steps = 18): Stroke {
  const pts: NormPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (i / steps) * (a1 - a0);
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

function poly(pts: NormPoint[], close = false): Stroke {
  return close && pts.length > 1 ? [...pts, pts[0]] : pts;
}

function rect(x: number, y: number, w: number, h: number): Stroke {
  return [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
    [x, y],
  ];
}

function pineTree(d: Draft, x: number, baseY: number, h: number, w: number, color: string = PAL.green) {
  addStroke(d, [[x, baseY], [x, baseY - h * 0.22]], PAL.amber);
  for (let tier = 0; tier < 4; tier++) {
    const t0 = tier / 4;
    const tw = w * (1 - t0 * 0.62);
    const ty = baseY - h * (0.18 + t0 * 0.62);
    const apex = baseY - h * (0.44 + t0 * 0.56);
    addStroke(
      d,
      [
        [x - tw * 0.5, ty],
        [x, apex],
        [x + tw * 0.5, ty],
        [x - tw * 0.5, ty],
      ],
      color
    );
  }
}

function palmTree(d: Draft, x: number, baseY: number, h: number, lean: number) {
  const topX = x + lean;
  const topY = baseY - h;
  const midX = x + lean * 0.4;
  const midY = baseY - h * 0.5;
  addStroke(
    d,
    [
      [x - 0.012, baseY],
      [midX - 0.008, midY],
      [topX, topY],
      [midX + 0.008, midY],
      [x + 0.012, baseY],
    ],
    PAL.amber
  );
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI + (i / 5) * Math.PI * 1.15 - 0.1;
    const len = 0.09 + (i % 2) * 0.03;
    const ex = topX + Math.cos(a) * len;
    const ey = topY + Math.sin(a) * len * 0.65 + 0.035;
    addStroke(
      d,
      [
        [topX, topY],
        [topX + Math.cos(a) * len * 0.5, topY + Math.sin(a) * len * 0.3],
        [ex, ey],
      ],
      PAL.green
    );
  }
}

function leafyTree(d: Draft, x: number, baseY: number, h: number, r: number, crownColor: string = PAL.green) {
  addStroke(
    d,
    [
      [x - r * 0.12, baseY],
      [x - r * 0.06, baseY - h * 0.55],
      [x, baseY - h * 0.72],
    ],
    PAL.amber
  );
  addStroke(
    d,
    [
      [x + r * 0.12, baseY],
      [x + r * 0.06, baseY - h * 0.55],
      [x - r * 0.25, baseY - h * 0.68],
    ],
    PAL.amber
  );
  addStroke(d, circle(x, baseY - h * 0.75, r, r * 0.85, 22), crownColor);
  addStroke(d, circle(x - r * 0.55, baseY - h * 0.66, r * 0.62, r * 0.55, 16), crownColor);
  addStroke(d, circle(x + r * 0.55, baseY - h * 0.66, r * 0.62, r * 0.55, 16), crownColor);
}

function cloud(d: Draft, cx: number, cy: number, s: number, color: string = PAL.cyan) {
  addStroke(d, arc(cx - s * 0.55, cy + s * 0.08, s * 0.38, s * 0.28, Math.PI * 0.65, Math.PI * 1.9, 12), color);
  addStroke(d, arc(cx, cy - s * 0.08, s * 0.45, s * 0.36, Math.PI * 0.95, Math.PI * 2.05, 14), color);
  addStroke(d, arc(cx + s * 0.55, cy + s * 0.08, s * 0.36, s * 0.26, -Math.PI * 0.9, Math.PI * 0.35, 12), color);
  addStroke(d, [[cx - s * 0.82, cy + s * 0.24], [cx + s * 0.82, cy + s * 0.24]], color);
}

function birdV(d: Draft, x: number, y: number, w: number) {
  addStroke(
    d,
    [
      [x - w, y - w * 0.3],
      [x - w * 0.4, y - w * 0.5],
      [x, y],
      [x + w * 0.4, y - w * 0.5],
      [x + w, y - w * 0.3],
    ],
    PAL.ink
  );
}

function mountainRange(
  d: Draft,
  yBase: number,
  peaks: Array<[number, number]>,
  snowCap: boolean,
  color: string = PAL.ink
) {
  const ridge: NormPoint[] = [[0.06, yBase]];
  for (const [px, py] of peaks) {
    ridge.push([px, py]);
  }
  ridge.push([0.94, yBase]);
  addStroke(d, ridge, color);

  for (let i = 0; i < peaks.length; i++) {
    const [px, py] = peaks[i];
    const leftX = i === 0 ? 0.06 : (peaks[i - 1][0] + px) * 0.5;
    const rightX = i === peaks.length - 1 ? 0.94 : (px + peaks[i + 1][0]) * 0.5;
    // Ridge shading lines
    addStroke(
      d,
      [
        [px, py],
        [px + (rightX - px) * 0.12, py + (yBase - py) * 0.38],
        [px + (rightX - px) * 0.28, py + (yBase - py) * 0.72],
      ],
      color
    );
    if (snowCap) {
      const sy = py + (yBase - py) * 0.28;
      const lx = px - (px - leftX) * 0.28;
      const rx = px + (rightX - px) * 0.28;
      addStroke(
        d,
        [
          [lx, sy],
          [lx + (rx - lx) * 0.35, sy - 0.02],
          [lx + (rx - lx) * 0.68, sy + 0.018],
          [rx, sy],
        ],
        PAL.cyan
      );
    }
  }
}

function sunRays(d: Draft, cx: number, cy: number, r: number, rayCount: number, color: string = PAL.amber) {
  addStroke(d, circle(cx, cy, r, r, 28), color);
  addStroke(d, circle(cx, cy, r * 0.72, r * 0.72, 22), color);
  for (let i = 0; i < rayCount; i++) {
    const a = (i / rayCount) * Math.PI * 2;
    const r1 = r * 1.25;
    const r2 = r * (i % 2 === 0 ? 1.85 : 1.55);
    addStroke(
      d,
      [
        [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1],
        [cx + Math.cos(a) * r2, cy + Math.sin(a) * r2],
      ],
      color
    );
  }
}

function waterRipples(d: Draft, x0: number, x1: number, y0: number, y1: number, rows: number, color: string = PAL.blue) {
  for (let i = 0; i < rows; i++) {
    const t = i / Math.max(1, rows - 1);
    const y = y0 + t * (y1 - y0);
    const span = (x1 - x0) * (0.35 + (i % 3) * 0.2);
    const cx = x0 + (x1 - x0) * (0.25 + ((i * 0.37) % 0.55));
    const sx = Math.max(x0, cx - span * 0.5);
    const ex = Math.min(x1, cx + span * 0.5);
    const pts: NormPoint[] = [];
    for (let s = 0; s <= 12; s++) {
      const f = s / 12;
      pts.push([sx + f * (ex - sx), y + Math.sin(f * Math.PI * 3) * 0.006]);
    }
    addStroke(d, pts, color);
  }
}

function mandalaPattern(
  d: Draft,
  petals: number,
  rings: number,
  starInnerRatio: number,
  outerR: number,
  c1: string,
  c2: string
) {
  const cx = 0.5;
  const cy = 0.5;
  addStroke(d, circle(cx, cy, outerR, outerR, 48), c1);
  addStroke(d, circle(cx, cy, outerR * 0.92, outerR * 0.92, 44), c2);

  for (let ring = 1; ring <= rings; ring++) {
    const rOuter = (ring / rings) * outerR * 0.88;
    const rInner = rOuter * starInnerRatio;
    addStroke(d, circle(cx, cy, rInner, rInner, 32), ring % 2 === 0 ? c1 : c2);
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      const aNext = ((i + 0.5) / petals) * Math.PI * 2;
      const aPrev = ((i - 0.5) / petals) * Math.PI * 2;
      const col = (i + ring) % 2 === 0 ? c1 : c2;
      addStroke(
        d,
        [
          [cx + Math.cos(aPrev) * rInner, cy + Math.sin(aPrev) * rInner],
          [cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter],
          [cx + Math.cos(aNext) * rInner, cy + Math.sin(aNext) * rInner],
        ],
        col
      );
      if (ring >= 2) {
        addStroke(
          d,
          [
            [cx + Math.cos(a) * (rInner * 0.85), cy + Math.sin(a) * (rInner * 0.85)],
            [cx + Math.cos(a) * (rOuter * 0.94), cy + Math.sin(a) * (rOuter * 0.94)],
          ],
          col
        );
      }
    }
  }
  addStroke(d, circle(cx, cy, 0.04, 0.04, 16), c1);
}

// ============================================================
// SCENERY & LANDSCAPE BUILDERS (Detailed Multi-Layer Scenes)
// ============================================================

function sceneAlpineLake(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  sunRays(d, 0.72, 0.22, 0.06, 10, PAL.amber);
  cloud(d, 0.28, 0.2, 0.12, PAL.cyan);
  mountainRange(d, 0.54, [[0.18, 0.28], [0.42, 0.2], [0.64, 0.3], [0.84, 0.25]], true, PAL.ink);
  addStroke(d, [[0.06, 0.54], [0.94, 0.54]], PAL.blue);
  waterRipples(d, 0.1, 0.9, 0.58, 0.86, 10, PAL.blue);
  // Reflected mountains in lake
  addStroke(d, [[0.24, 0.56], [0.42, 0.72], [0.58, 0.56]], PAL.cyan);
  // Pine shore left & right
  pineTree(d, 0.13, 0.86, 0.34, 0.1, PAL.green);
  pineTree(d, 0.22, 0.88, 0.26, 0.08, PAL.green);
  pineTree(d, 0.86, 0.86, 0.3, 0.09, PAL.green);
  // Wooden boat on lake
  addStroke(d, [[0.52, 0.72], [0.68, 0.72], [0.64, 0.77], [0.55, 0.77], [0.52, 0.72]], PAL.amber);
  birdV(d, 0.45, 0.16, 0.028);
  birdV(d, 0.53, 0.19, 0.022);
  return d;
}

function sceneWaterfallGorge(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  // Cliffs left and right
  addStroke(d, [[0.06, 0.24], [0.36, 0.28], [0.38, 0.68], [0.18, 0.78], [0.06, 0.82]], PAL.ink);
  addStroke(d, [[0.94, 0.22], [0.64, 0.26], [0.62, 0.68], [0.82, 0.78], [0.94, 0.82]], PAL.ink);
  // Cliff strata
  addStroke(d, [[0.08, 0.4], [0.35, 0.42]], PAL.amber);
  addStroke(d, [[0.65, 0.42], [0.92, 0.39]], PAL.amber);
  // Falling water ribbons
  for (let i = 0; i < 8; i++) {
    const x = 0.4 + i * 0.028;
    addStroke(d, [[x, 0.27], [x - 0.008, 0.48], [x + 0.006, 0.7]], PAL.blue);
  }
  // Mist arcs at plunge pool
  for (let i = 0; i < 5; i++) {
    addStroke(d, arc(0.4 + i * 0.05, 0.72, 0.045, 0.025, Math.PI, Math.PI * 2, 10), PAL.cyan);
  }
  waterRipples(d, 0.18, 0.82, 0.76, 0.89, 7, PAL.blue);
  pineTree(d, 0.16, 0.25, 0.16, 0.07, PAL.green);
  pineTree(d, 0.82, 0.24, 0.15, 0.07, PAL.green);
  leafyTree(d, 0.15, 0.9, 0.18, 0.06, PAL.green);
  sunRays(d, 0.5, 0.14, 0.04, 6, PAL.amber);
  return d;
}

function sceneTropicalSunset(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  // Half setting sun over horizon
  addStroke(d, arc(0.5, 0.58, 0.14, 0.14, Math.PI, Math.PI * 2, 24), PAL.red);
  addStroke(d, arc(0.5, 0.58, 0.19, 0.19, Math.PI * 1.05, Math.PI * 1.95, 22), PAL.amber);
  addStroke(d, [[0.06, 0.58], [0.94, 0.58]], PAL.ink);
  // Sun reflection column on ocean
  for (let i = 0; i < 9; i++) {
    const y = 0.6 + i * 0.032;
    const w = 0.13 - i * 0.008;
    addStroke(d, [[0.5 - w, y], [0.5 + w, y]], PAL.amber);
  }
  waterRipples(d, 0.08, 0.92, 0.62, 0.88, 8, PAL.blue);
  // Sandy beach curve & palms
  addStroke(d, [[0.06, 0.78], [0.28, 0.82], [0.42, 0.92]], PAL.amber);
  palmTree(d, 0.15, 0.88, 0.44, 0.1);
  palmTree(d, 0.25, 0.9, 0.34, 0.07);
  // Distant sailboat
  addStroke(d, [[0.72, 0.57], [0.82, 0.57], [0.79, 0.6], [0.74, 0.6], [0.72, 0.57]], PAL.ink);
  addStroke(d, [[0.77, 0.57], [0.77, 0.45], [0.83, 0.55], [0.77, 0.55]], PAL.red);
  birdV(d, 0.34, 0.24, 0.03);
  birdV(d, 0.42, 0.28, 0.022);
  birdV(d, 0.64, 0.21, 0.026);
  return d;
}

function sceneCherryBlossomShrine(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  // Mt Fuji in background
  addStroke(d, [[0.22, 0.64], [0.44, 0.36], [0.56, 0.36], [0.78, 0.64]], PAL.blue);
  addStroke(d, [[0.38, 0.44], [0.44, 0.46], [0.5, 0.43], [0.56, 0.46], [0.62, 0.44]], PAL.cyan);
  addStroke(d, circle(0.5, 0.22, 0.06, 0.06, 20), PAL.red);
  // Torii gate
  addStroke(d, [[0.3, 0.38], [0.7, 0.38], [0.74, 0.35], [0.26, 0.35], [0.3, 0.38]], PAL.red);
  addStroke(d, [[0.33, 0.45], [0.67, 0.45]], PAL.red);
  addStroke(d, [[0.38, 0.38], [0.37, 0.86]], PAL.red);
  addStroke(d, [[0.62, 0.38], [0.63, 0.86]], PAL.red);
  addStroke(d, [[0.5, 0.38], [0.5, 0.45]], PAL.red);
  // Stone pathway
  addStroke(d, [[0.44, 0.66], [0.32, 0.92]], PAL.ink);
  addStroke(d, [[0.56, 0.66], [0.68, 0.92]], PAL.ink);
  // Sakura blossom branches left & right
  addStroke(d, [[0.06, 0.32], [0.26, 0.24], [0.38, 0.16]], PAL.amber);
  for (let i = 0; i < 8; i++) {
    addStroke(d, circle(0.12 + (i % 4) * 0.07, 0.14 + Math.floor(i / 4) * 0.1, 0.032, 0.032, 10), PAL.pink);
  }
  for (let i = 0; i < 6; i++) {
    addStroke(d, circle(0.74 + (i % 3) * 0.07, 0.16 + Math.floor(i / 3) * 0.09, 0.03, 0.03, 10), PAL.pink);
  }
  return d;
}

function sceneStarryDesert(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  // Crescent moon & stars
  addStroke(d, arc(0.74, 0.22, 0.07, 0.07, -0.8, 3.9, 20), PAL.amber);
  addStroke(d, arc(0.77, 0.2, 0.06, 0.06, -0.6, 3.6, 18), PAL.amber);
  const stars: NormPoint[] = [[0.2, 0.18], [0.35, 0.14], [0.52, 0.22], [0.16, 0.32], [0.44, 0.32], [0.85, 0.34]];
  for (const [sx, sy] of stars) {
    addStroke(d, [[sx - 0.014, sy], [sx + 0.014, sy]], PAL.amber);
    addStroke(d, [[sx, sy - 0.014], [sx, sy + 0.014]], PAL.amber);
  }
  // Sand dunes layers
  addStroke(d, [[0.06, 0.62], [0.28, 0.52], [0.54, 0.64], [0.78, 0.5], [0.94, 0.6]], PAL.amber);
  addStroke(d, [[0.06, 0.76], [0.36, 0.66], [0.68, 0.78], [0.94, 0.7]], PAL.ink);
  addStroke(d, [[0.28, 0.52], [0.34, 0.66]], PAL.amber);
  addStroke(d, [[0.78, 0.5], [0.72, 0.72]], PAL.amber);
  // Saguaro cactus foreground
  addStroke(d, [[0.2, 0.88], [0.2, 0.56], [0.24, 0.56], [0.24, 0.88]], PAL.green);
  addStroke(d, [[0.2, 0.72], [0.14, 0.72], [0.14, 0.62], [0.17, 0.62], [0.17, 0.69], [0.2, 0.69]], PAL.green);
  addStroke(d, [[0.24, 0.68], [0.3, 0.68], [0.3, 0.59], [0.27, 0.59], [0.27, 0.65], [0.24, 0.65]], PAL.green);
  // Pyramids in distance
  addStroke(d, [[0.54, 0.59], [0.64, 0.42], [0.74, 0.59]], PAL.ink);
  addStroke(d, [[0.64, 0.42], [0.66, 0.59]], PAL.ink);
  return d;
}

function sceneLighthouseCliff(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  // Cliff rock
  addStroke(d, [[0.06, 0.66], [0.38, 0.66], [0.46, 0.74], [0.52, 0.92], [0.06, 0.92]], PAL.ink);
  // Lighthouse tower
  addStroke(d, [[0.22, 0.66], [0.25, 0.28], [0.33, 0.28], [0.36, 0.66]], PAL.red);
  addStroke(d, [[0.23, 0.54], [0.35, 0.54]], PAL.red);
  addStroke(d, [[0.24, 0.42], [0.34, 0.42]], PAL.red);
  addStroke(d, rect(0.24, 0.2, 0.1, 0.08), PAL.amber);
  addStroke(d, [[0.22, 0.2], [0.29, 0.13], [0.36, 0.2], [0.22, 0.2]], PAL.ink);
  // Light beam rays
  addStroke(d, [[0.34, 0.22], [0.92, 0.12]], PAL.amber);
  addStroke(d, [[0.34, 0.26], [0.92, 0.36]], PAL.amber);
  addStroke(d, [[0.34, 0.24], [0.9, 0.24]], PAL.amber);
  // Ocean waves
  addStroke(d, [[0.42, 0.68], [0.94, 0.68]], PAL.blue);
  waterRipples(d, 0.48, 0.92, 0.72, 0.9, 8, PAL.blue);
  cloud(d, 0.64, 0.18, 0.1, PAL.cyan);
  birdV(d, 0.56, 0.36, 0.025);
  birdV(d, 0.7, 0.42, 0.022);
  return d;
}

function sceneSnowyCabin(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  mountainRange(d, 0.56, [[0.2, 0.3], [0.46, 0.22], [0.74, 0.32], [0.9, 0.26]], true, PAL.blue);
  // Cabin walls & roof
  addStroke(d, [[0.34, 0.58], [0.34, 0.82], [0.66, 0.82], [0.66, 0.58]], PAL.amber);
  addStroke(d, [[0.28, 0.6], [0.5, 0.42], [0.72, 0.6], [0.28, 0.6]], PAL.ink);
  // Door & glowing window
  addStroke(d, rect(0.42, 0.66, 0.08, 0.16), PAL.amber);
  addStroke(d, rect(0.54, 0.65, 0.08, 0.08), PAL.amber);
  addStroke(d, [[0.58, 0.65], [0.58, 0.73]], PAL.amber);
  addStroke(d, [[0.54, 0.69], [0.62, 0.69]], PAL.amber);
  // Chimney + smoke curls
  addStroke(d, [[0.58, 0.48], [0.58, 0.38], [0.63, 0.38], [0.63, 0.52]], PAL.red);
  addStroke(d, [[0.6, 0.37], [0.63, 0.31], [0.59, 0.25], [0.64, 0.19]], PAL.cyan);
  // Snowy pines
  pineTree(d, 0.16, 0.84, 0.34, 0.11, PAL.green);
  pineTree(d, 0.82, 0.84, 0.38, 0.12, PAL.green);
  // Snowflakes
  for (let i = 0; i < 10; i++) {
    const sx = 0.12 + ((i * 0.19) % 0.78);
    const sy = 0.14 + ((i * 0.13) % 0.36);
    addStroke(d, [[sx - 0.01, sy], [sx + 0.01, sy]], PAL.cyan);
    addStroke(d, [[sx, sy - 0.01], [sx, sy + 0.01]], PAL.cyan);
  }
  return d;
}

function sceneRiversideVillage(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  sunRays(d, 0.2, 0.22, 0.05, 8, PAL.amber);
  cloud(d, 0.65, 0.18, 0.11, PAL.cyan);
  // Rolling hills
  addStroke(d, arc(0.28, 0.66, 0.3, 0.18, Math.PI, Math.PI * 2, 16), PAL.green);
  addStroke(d, arc(0.72, 0.66, 0.32, 0.2, Math.PI, Math.PI * 2, 16), PAL.green);
  // 2 cottages
  addStroke(d, rect(0.16, 0.54, 0.14, 0.12), PAL.ink);
  addStroke(d, [[0.14, 0.54], [0.23, 0.44], [0.32, 0.54]], PAL.red);
  addStroke(d, rect(0.68, 0.52, 0.16, 0.14), PAL.ink);
  addStroke(d, [[0.66, 0.52], [0.76, 0.41], [0.86, 0.52]], PAL.red);
  // Curved bridge over river
  addStroke(d, arc(0.5, 0.76, 0.14, 0.08, Math.PI, Math.PI * 2, 16), PAL.amber);
  addStroke(d, arc(0.5, 0.72, 0.14, 0.08, Math.PI, Math.PI * 2, 16), PAL.amber);
  // River banks & ripples
  addStroke(d, [[0.38, 0.66], [0.34, 0.92]], PAL.blue);
  addStroke(d, [[0.62, 0.66], [0.68, 0.92]], PAL.blue);
  waterRipples(d, 0.38, 0.62, 0.74, 0.9, 6, PAL.blue);
  leafyTree(d, 0.42, 0.64, 0.18, 0.055, PAL.green);
  return d;
}

function sceneNorthernLights(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  // Aurora ribbons in sky
  for (let r = 0; r < 5; r++) {
    const pts: NormPoint[] = [];
    for (let i = 0; i <= 20; i++) {
      const f = i / 20;
      const x = 0.08 + f * 0.84;
      const y = 0.22 + r * 0.032 + Math.sin(f * Math.PI * 2.5 + r * 0.7) * 0.05;
      pts.push([x, y]);
    }
    addStroke(d, pts, r % 2 === 0 ? PAL.green : PAL.purple);
  }
  mountainRange(d, 0.64, [[0.2, 0.44], [0.5, 0.36], [0.8, 0.46]], true, PAL.ink);
  waterRipples(d, 0.1, 0.9, 0.68, 0.88, 7, PAL.blue);
  pineTree(d, 0.14, 0.88, 0.28, 0.08, PAL.ink);
  pineTree(d, 0.86, 0.88, 0.26, 0.08, PAL.ink);
  return d;
}

function sceneAutumnBridge(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  leafyTree(d, 0.2, 0.62, 0.36, 0.12, PAL.amber);
  leafyTree(d, 0.8, 0.62, 0.34, 0.11, PAL.red);
  // Arched stone bridge
  addStroke(d, arc(0.5, 0.7, 0.34, 0.16, Math.PI, Math.PI * 2, 24), PAL.ink);
  addStroke(d, arc(0.5, 0.63, 0.36, 0.16, Math.PI, Math.PI * 2, 24), PAL.ink);
  addStroke(d, arc(0.5, 0.74, 0.16, 0.1, Math.PI, Math.PI * 2, 16), PAL.ink);
  waterRipples(d, 0.1, 0.9, 0.76, 0.9, 6, PAL.blue);
  // Falling leaves
  for (let i = 0; i < 9; i++) {
    const lx = 0.16 + ((i * 0.11) % 0.68);
    const ly = 0.38 + ((i * 0.09) % 0.28);
    addStroke(d, [[lx, ly], [lx + 0.015, ly + 0.012]], PAL.amber);
  }
  return d;
}

function sceneCoralReef(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  // Sea surface ripples
  waterRipples(d, 0.08, 0.92, 0.14, 0.22, 4, PAL.cyan);
  // Seaweed & corals
  for (let k = 0; k < 5; k++) {
    const bx = 0.14 + k * 0.18;
    const pts: NormPoint[] = [];
    for (let j = 0; j <= 8; j++) {
      pts.push([bx + Math.sin(j * 0.9) * 0.02, 0.9 - j * 0.04]);
    }
    addStroke(d, pts, k % 2 === 0 ? PAL.green : PAL.pink);
  }
  // Tropical fish x3
  const fishPositions: Array<[number, number, string]> = [
    [0.32, 0.38, PAL.amber],
    [0.64, 0.46, PAL.red],
    [0.48, 0.6, PAL.blue],
  ];
  for (const [fx, fy, col] of fishPositions) {
    addStroke(d, circle(fx, fy, 0.075, 0.045, 18), col);
    addStroke(d, [[fx + 0.07, fy], [fx + 0.12, fy - 0.04], [fx + 0.12, fy + 0.04], [fx + 0.07, fy]], col);
    addStroke(d, circle(fx - 0.04, fy - 0.01, 0.01, 0.01, 8), PAL.ink);
  }
  // Bubbles
  for (let b = 0; b < 7; b++) {
    addStroke(d, circle(0.24 + b * 0.09, 0.3 + (b % 3) * 0.06, 0.014, 0.014, 10), PAL.cyan);
  }
  return d;
}

function sceneWindmillValley(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  cloud(d, 0.25, 0.2, 0.11, PAL.cyan);
  sunRays(d, 0.8, 0.2, 0.055, 8, PAL.amber);
  addStroke(d, [[0.06, 0.72], [0.35, 0.66], [0.68, 0.72], [0.94, 0.66]], PAL.green);
  // Windmill tower
  addStroke(d, [[0.42, 0.72], [0.45, 0.38], [0.55, 0.38], [0.58, 0.72], [0.42, 0.72]], PAL.ink);
  addStroke(d, arc(0.5, 0.38, 0.055, 0.06, Math.PI, Math.PI * 2, 12), PAL.red);
  // 4 blades
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const ex = 0.5 + Math.cos(a) * 0.22;
    const ey = 0.4 + Math.sin(a) * 0.22;
    const px = -Math.sin(a) * 0.032;
    const py = Math.cos(a) * 0.032;
    addStroke(d, [[0.5, 0.4], [ex, ey]], PAL.amber);
    addStroke(
      d,
      [
        [0.5 + Math.cos(a) * 0.06, 0.4 + Math.sin(a) * 0.06],
        [0.5 + Math.cos(a) * 0.06 + px, 0.4 + Math.sin(a) * 0.06 + py],
        [ex + px, ey + py],
        [ex, ey],
      ],
      PAL.amber
    );
  }
  // Tulip rows in foreground
  for (let t = 0; t < 10; t++) {
    const tx = 0.12 + t * 0.082;
    addStroke(d, [[tx, 0.89], [tx, 0.82]], PAL.green);
    addStroke(d, circle(tx, 0.8, 0.016, 0.02, 8), t % 2 === 0 ? PAL.red : PAL.pink);
  }
  return d;
}

function sceneVolcanoIsland(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  // Volcano cone
  addStroke(d, [[0.14, 0.72], [0.42, 0.38], [0.58, 0.38], [0.86, 0.72]], PAL.ink);
  // Lava streams
  addStroke(d, [[0.46, 0.39], [0.43, 0.54], [0.47, 0.66]], PAL.red);
  addStroke(d, [[0.54, 0.39], [0.58, 0.52], [0.54, 0.68]], PAL.amber);
  // Plume & smoke clouds
  addStroke(d, [[0.45, 0.36], [0.4, 0.22], [0.5, 0.15], [0.6, 0.22], [0.55, 0.36]], PAL.red);
  cloud(d, 0.5, 0.18, 0.16, PAL.ink);
  waterRipples(d, 0.08, 0.92, 0.75, 0.9, 6, PAL.blue);
  palmTree(d, 0.16, 0.78, 0.18, -0.04);
  return d;
}

function sceneBambooMist(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  sunRays(d, 0.5, 0.3, 0.09, 8, PAL.amber);
  const stalks = [0.16, 0.28, 0.4, 0.62, 0.74, 0.84];
  for (let i = 0; i < stalks.length; i++) {
    const x = stalks[i];
    const lean = (i % 2 === 0 ? 1 : -1) * 0.02;
    addStroke(d, [[x, 0.9], [x + lean, 0.12]], PAL.green);
    addStroke(d, [[x + 0.018, 0.9], [x + 0.018 + lean, 0.12]], PAL.green);
    for (let seg = 0.22; seg < 0.88; seg += 0.14) {
      addStroke(d, [[x + lean * (1 - seg) - 0.005, seg], [x + lean * (1 - seg) + 0.023, seg]], PAL.ink);
      addStroke(d, [[x + 0.015, seg], [x + 0.075, seg - 0.04]], PAL.green);
    }
  }
  return d;
}

function sceneCanyonRiver(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  sunRays(d, 0.5, 0.2, 0.06, 8, PAL.amber);
  // Left & right terraced canyon walls
  addStroke(d, [[0.06, 0.28], [0.36, 0.32], [0.42, 0.62], [0.22, 0.92]], PAL.red);
  addStroke(d, [[0.94, 0.26], [0.64, 0.32], [0.58, 0.62], [0.78, 0.92]], PAL.red);
  addStroke(d, [[0.06, 0.46], [0.38, 0.48]], PAL.amber);
  addStroke(d, [[0.62, 0.48], [0.94, 0.46]], PAL.amber);
  // Winding river
  addStroke(d, [[0.46, 0.62], [0.38, 0.76], [0.56, 0.92]], PAL.blue);
  addStroke(d, [[0.54, 0.62], [0.48, 0.76], [0.66, 0.92]], PAL.blue);
  waterRipples(d, 0.4, 0.64, 0.68, 0.9, 5, PAL.cyan);
  return d;
}

// ============================================================
// BACKGROUNDS & INTERIORS BUILDERS
// ============================================================

function bgCozyWindowRain(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.14, 0.12, 0.72, 0.64), PAL.ink);
  addStroke(d, rect(0.18, 0.16, 0.64, 0.56), PAL.ink);
  addStroke(d, [[0.5, 0.16], [0.5, 0.72]], PAL.ink);
  addStroke(d, [[0.18, 0.44], [0.82, 0.44]], PAL.ink);
  // Rain streaks outside
  for (let i = 0; i < 14; i++) {
    const rx = 0.22 + (i % 7) * 0.09;
    const ry = 0.2 + Math.floor(i / 7) * 0.26;
    addStroke(d, [[rx, ry], [rx - 0.03, ry + 0.14]], PAL.blue);
  }
  // Coffee mug on sill
  addStroke(d, [[0.12, 0.76], [0.88, 0.76]], PAL.amber);
  addStroke(d, rect(0.38, 0.64, 0.12, 0.12), PAL.red);
  addStroke(d, arc(0.5, 0.7, 0.035, 0.04, -Math.PI / 2, Math.PI / 2, 10), PAL.red);
  addStroke(d, [[0.42, 0.61], [0.44, 0.55], [0.41, 0.49]], PAL.cyan);
  // Potted plant on sill
  addStroke(d, [[0.64, 0.76], [0.62, 0.67], [0.74, 0.67], [0.72, 0.76]], PAL.amber);
  addStroke(d, [[0.68, 0.67], [0.63, 0.56]], PAL.green);
  addStroke(d, [[0.68, 0.67], [0.73, 0.56]], PAL.green);
  addStroke(d, [[0.68, 0.67], [0.68, 0.52]], PAL.green);
  return d;
}

function bgCyberpunkCity(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  // Retro neon grid ground
  for (let i = 0; i <= 8; i++) {
    const gx = 0.06 + i * 0.11;
    addStroke(d, [[0.5, 0.6], [gx, 0.92]], PAL.purple);
  }
  for (let r = 0; r < 5; r++) {
    const y = 0.64 + r * 0.065;
    addStroke(d, [[0.06, y], [0.94, y]], PAL.cyan);
  }
  // Striped synthwave sun
  addStroke(d, arc(0.5, 0.54, 0.2, 0.2, Math.PI, Math.PI * 2, 26), PAL.pink);
  addStroke(d, [[0.32, 0.48], [0.68, 0.48]], PAL.amber);
  addStroke(d, [[0.35, 0.42], [0.65, 0.42]], PAL.amber);
  // Skyscraper silhouettes
  const towers: Array<[number, number, number]> = [
    [0.08, 0.24, 0.12],
    [0.2, 0.18, 0.11],
    [0.32, 0.34, 0.1],
    [0.6, 0.3, 0.1],
    [0.7, 0.16, 0.12],
    [0.82, 0.28, 0.1],
  ];
  for (const [tx, ty, tw] of towers) {
    addStroke(d, rect(tx, ty, tw, 0.6 - ty), PAL.ink);
    for (let wy = ty + 0.04; wy < 0.56; wy += 0.05) {
      addStroke(d, [[tx + 0.02, wy], [tx + tw - 0.02, wy]], PAL.cyan);
    }
  }
  return d;
}

function bgGeometricWave(waves: number, c1: string, c2: string): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  for (let w = 0; w < waves; w++) {
    const pts: NormPoint[] = [];
    const baseY = 0.18 + (w / Math.max(1, waves - 1)) * 0.64;
    for (let i = 0; i <= 28; i++) {
      const f = i / 28;
      pts.push([0.08 + f * 0.84, baseY + Math.sin(f * Math.PI * 4 + w * 0.6) * 0.05]);
    }
    addStroke(d, pts, w % 2 === 0 ? c1 : c2);
  }
  return d;
}

function bgArchPortal(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  for (let i = 0; i < 6; i++) {
    const inset = i * 0.055;
    addStroke(
      d,
      [
        [0.14 + inset, 0.9],
        [0.14 + inset, 0.42 + inset * 0.4],
      ],
      i % 2 === 0 ? PAL.ink : PAL.blue
    );
    addStroke(
      d,
      [
        [0.86 - inset, 0.9],
        [0.86 - inset, 0.42 + inset * 0.4],
      ],
      i % 2 === 0 ? PAL.ink : PAL.blue
    );
    addStroke(
      d,
      arc(0.5, 0.42 + inset * 0.4, 0.36 - inset, 0.24 - inset * 0.35, Math.PI, Math.PI * 2, 22),
      i % 2 === 0 ? PAL.ink : PAL.amber
    );
  }
  sunRays(d, 0.5, 0.48, 0.05, 8, PAL.amber);
  return d;
}

function bgBrickGardenWall(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  for (let row = 0; row < 6; row++) {
    const y = 0.58 + row * 0.055;
    addStroke(d, [[0.06, y], [0.94, y]], PAL.red);
    const offset = (row % 2) * 0.06;
    for (let bx = 0.14 + offset; bx < 0.92; bx += 0.12) {
      addStroke(d, [[bx, y], [bx, Math.min(0.92, y + 0.055)]], PAL.red);
    }
  }
  leafyTree(d, 0.28, 0.58, 0.36, 0.13, PAL.green);
  leafyTree(d, 0.72, 0.58, 0.32, 0.11, PAL.green);
  cloud(d, 0.5, 0.2, 0.13, PAL.cyan);
  return d;
}

function bgSunburstPattern(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  addStroke(d, circle(0.5, 0.5, 0.09, 0.09, 24), PAL.amber);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const x1 = 0.5 + Math.cos(a) * 0.1;
    const y1 = 0.5 + Math.sin(a) * 0.1;
    const x2 = 0.5 + Math.cos(a) * 0.42;
    const y2 = 0.5 + Math.sin(a) * 0.42;
    addStroke(d, [[x1, y1], [x2, y2]], i % 2 === 0 ? PAL.amber : PAL.red);
  }
  addStroke(d, circle(0.5, 0.5, 0.3, 0.3, 40), PAL.ink);
  return d;
}

function bgForestSilhouette(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  addStroke(d, circle(0.5, 0.34, 0.14, 0.14, 30), PAL.amber);
  for (let i = 0; i < 9; i++) {
    const tx = 0.1 + i * 0.1;
    const th = 0.24 + ((i * 7) % 4) * 0.06;
    pineTree(d, tx, 0.9, th, 0.09, i % 2 === 0 ? PAL.ink : PAL.green);
  }
  return d;
}

// ============================================================
// DETAILED ARCHITECTURE, ANIMALS, VEHICLES, FANTASY, SPACE
// ============================================================

function archTajPalace(): Draft {
  const d = createDraft();
  // Base plinth
  addStroke(d, rect(0.14, 0.72, 0.72, 0.12), PAL.ink);
  // Main building + central iwan arch
  addStroke(d, rect(0.28, 0.44, 0.44, 0.28), PAL.ink);
  addStroke(d, rect(0.41, 0.38, 0.18, 0.34), PAL.amber);
  addStroke(d, arc(0.5, 0.58, 0.065, 0.1, Math.PI, Math.PI * 2, 16), PAL.ink);
  addStroke(d, [[0.435, 0.58], [0.435, 0.72]], PAL.ink);
  addStroke(d, [[0.565, 0.58], [0.565, 0.72]], PAL.ink);
  // Central onion dome
  addStroke(d, arc(0.5, 0.31, 0.11, 0.12, Math.PI * 0.82, Math.PI * 2.18, 22), PAL.amber);
  addStroke(d, [[0.5, 0.19], [0.5, 0.12]], PAL.amber);
  // Side domes
  addStroke(d, arc(0.35, 0.4, 0.045, 0.05, Math.PI, Math.PI * 2, 12), PAL.amber);
  addStroke(d, arc(0.65, 0.4, 0.045, 0.05, Math.PI, Math.PI * 2, 12), PAL.amber);
  // 4 minarets
  for (const mx of [0.16, 0.23, 0.77, 0.84]) {
    addStroke(d, rect(mx - 0.015, 0.38, 0.03, 0.34), PAL.ink);
    addStroke(d, arc(mx, 0.38, 0.018, 0.025, Math.PI, Math.PI * 2, 10), PAL.amber);
  }
  // Reflection pool
  waterRipples(d, 0.42, 0.58, 0.85, 0.94, 4, PAL.blue);
  return d;
}

function archEiffelTower(): Draft {
  const d = createDraft();
  addStroke(d, [[0.24, 0.88], [0.44, 0.45], [0.48, 0.12], [0.52, 0.12], [0.56, 0.45], [0.76, 0.88]], PAL.ink);
  addStroke(d, [[0.5, 0.12], [0.5, 0.06]], PAL.red);
  addStroke(d, arc(0.5, 0.88, 0.14, 0.14, Math.PI, Math.PI * 2, 18), PAL.amber);
  addStroke(d, rect(0.35, 0.64, 0.3, 0.035), PAL.ink);
  addStroke(d, rect(0.42, 0.45, 0.16, 0.03), PAL.ink);
  // Cross lattice
  for (let i = 0; i < 6; i++) {
    const y0 = 0.48 + i * 0.055;
    const xSpread = 0.08 + i * 0.018;
    addStroke(d, [[0.5 - xSpread, y0], [0.5 + xSpread, y0 + 0.04]], PAL.amber);
    addStroke(d, [[0.5 + xSpread, y0], [0.5 - xSpread, y0 + 0.04]], PAL.amber);
  }
  cloud(d, 0.22, 0.22, 0.1, PAL.cyan);
  cloud(d, 0.78, 0.28, 0.09, PAL.cyan);
  return d;
}

function archMedievalCastle(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.24, 0.46, 0.52, 0.4), PAL.ink);
  // Battlements
  for (let x = 0.24; x <= 0.72; x += 0.08) {
    addStroke(d, rect(x, 0.42, 0.04, 0.04), PAL.ink);
  }
  // Left & right towers + central keep
  for (const [tx, tw, ty] of [[0.14, 0.12, 0.3], [0.43, 0.14, 0.2], [0.74, 0.12, 0.3]]) {
    addStroke(d, rect(tx, ty, tw, 0.86 - ty), PAL.ink);
    addStroke(d, [[tx - 0.015, ty], [tx + tw * 0.5, ty - 0.11], [tx + tw + 0.015, ty], [tx - 0.015, ty]], PAL.red);
    addStroke(d, [[tx + tw * 0.5, ty - 0.11], [tx + tw * 0.5, ty - 0.17]], PAL.amber);
  }
  // Arched gatehouse
  addStroke(d, arc(0.5, 0.72, 0.08, 0.1, Math.PI, Math.PI * 2, 16), PAL.amber);
  addStroke(d, [[0.42, 0.72], [0.42, 0.86]], PAL.amber);
  addStroke(d, [[0.58, 0.72], [0.58, 0.86]], PAL.amber);
  addStroke(d, [[0.5, 0.62], [0.5, 0.86]], PAL.ink);
  return d;
}

function archPagoda(): Draft {
  const d = createDraft();
  for (let tier = 0; tier < 4; tier++) {
    const y = 0.76 - tier * 0.14;
    const w = 0.44 - tier * 0.06;
    const lx = 0.5 - w * 0.5;
    addStroke(d, rect(lx + 0.03, y - 0.08, w - 0.06, 0.08), PAL.ink);
    addStroke(
      d,
      [
        [lx - 0.04, y - 0.07],
        [lx + 0.03, y - 0.12],
        [lx + w - 0.03, y - 0.12],
        [lx + w + 0.04, y - 0.07],
        [lx - 0.04, y - 0.07],
      ],
      PAL.red
    );
  }
  addStroke(d, [[0.5, 0.22], [0.5, 0.1]], PAL.amber);
  addStroke(d, [[0.2, 0.84], [0.8, 0.84]], PAL.ink);
  return d;
}

function animalWolfHowl(): Draft {
  const d = createDraft();
  // Moon behind howling wolf
  addStroke(d, circle(0.56, 0.34, 0.24, 0.24, 34), PAL.amber);
  // Wolf silhouette howling upward
  addStroke(
    d,
    [
      [0.2, 0.86],
      [0.28, 0.66],
      [0.36, 0.56],
      [0.42, 0.4],
      [0.44, 0.26],
      [0.48, 0.32],
      [0.54, 0.24],
      [0.57, 0.26],
      [0.52, 0.38],
      [0.58, 0.44],
      [0.53, 0.48],
      [0.58, 0.6],
      [0.64, 0.86],
    ],
    PAL.ink
  );
  // Ridge rock
  addStroke(d, [[0.1, 0.86], [0.9, 0.86]], PAL.ink);
  pineTree(d, 0.16, 0.86, 0.2, 0.07, PAL.green);
  pineTree(d, 0.84, 0.86, 0.22, 0.07, PAL.green);
  return d;
}

function animalElephant(): Draft {
  const d = createDraft();
  // Head & ears
  addStroke(d, arc(0.5, 0.44, 0.18, 0.18, Math.PI * 0.8, Math.PI * 2.2, 22), PAL.ink);
  addStroke(d, arc(0.28, 0.48, 0.15, 0.2, Math.PI * 0.45, Math.PI * 1.65, 20), PAL.blue);
  addStroke(d, arc(0.72, 0.48, 0.15, 0.2, -Math.PI * 0.65, Math.PI * 0.55, 20), PAL.blue);
  // Trunk curling
  addStroke(
    d,
    [
      [0.46, 0.54],
      [0.45, 0.72],
      [0.49, 0.84],
      [0.58, 0.82],
      [0.56, 0.74],
      [0.52, 0.77],
      [0.53, 0.54],
    ],
    PAL.ink
  );
  // Tusks
  addStroke(d, arc(0.39, 0.56, 0.08, 0.08, 0.2, Math.PI * 0.9, 12), PAL.amber);
  addStroke(d, arc(0.61, 0.56, 0.08, 0.08, Math.PI * 0.1, Math.PI * 0.8, 12), PAL.amber);
  // Eyes & forehead jewel
  addStroke(d, circle(0.41, 0.42, 0.025, 0.025, 12), PAL.ink);
  addStroke(d, circle(0.59, 0.42, 0.025, 0.025, 12), PAL.ink);
  addStroke(d, [[0.5, 0.3], [0.53, 0.35], [0.5, 0.4], [0.47, 0.35], [0.5, 0.3]], PAL.red);
  return d;
}

function animalPeacock(): Draft {
  const d = createDraft();
  // Tail fan feathers
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI * 0.92 + (i / 10) * Math.PI * 0.84;
    const r = 0.38;
    const fx = 0.5 + Math.cos(a) * r;
    const fy = 0.64 + Math.sin(a) * r;
    addStroke(d, [[0.5, 0.64], [fx, fy]], PAL.green);
    addStroke(d, circle(fx, fy, 0.028, 0.028, 12), i % 2 === 0 ? PAL.blue : PAL.amber);
  }
  // Body & neck
  addStroke(d, circle(0.5, 0.68, 0.09, 0.12, 20), PAL.blue);
  addStroke(d, [[0.48, 0.58], [0.47, 0.42], [0.51, 0.4], [0.53, 0.58]], PAL.blue);
  addStroke(d, circle(0.5, 0.38, 0.035, 0.035, 12), PAL.blue);
  addStroke(d, [[0.53, 0.38], [0.58, 0.4], [0.53, 0.41]], PAL.amber);
  return d;
}

function animalEagleSpread(): Draft {
  const d = createDraft();
  // Wings spread
  for (const dir of [-1, 1]) {
    addStroke(
      d,
      [
        [0.5, 0.46],
        [0.5 + dir * 0.24, 0.24],
        [0.5 + dir * 0.42, 0.2],
        [0.5 + dir * 0.36, 0.34],
        [0.5 + dir * 0.4, 0.42],
        [0.5 + dir * 0.28, 0.48],
        [0.5 + dir * 0.12, 0.54],
      ],
      PAL.ink
    );
    for (let f = 1; f <= 4; f++) {
      addStroke(
        d,
        [
          [0.5 + dir * 0.12, 0.48],
          [0.5 + dir * (0.2 + f * 0.05), 0.26 + f * 0.06],
        ],
        PAL.amber
      );
    }
  }
  // Head & tail
  addStroke(d, circle(0.5, 0.38, 0.055, 0.06, 16), PAL.ink);
  addStroke(d, [[0.52, 0.37], [0.58, 0.4], [0.52, 0.42]], PAL.amber);
  addStroke(d, [[0.45, 0.56], [0.42, 0.78], [0.5, 0.82], [0.58, 0.78], [0.55, 0.56]], PAL.ink);
  return d;
}

function animalDragon(): Draft {
  const d = createDraft();
  // Serpentine dragon S-curve body
  const spine: NormPoint[] = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    spine.push([0.24 + t * 0.56, 0.35 + Math.sin(t * Math.PI * 2.5) * 0.2]);
  }
  addStroke(d, spine, PAL.red);
  // Wings
  addStroke(d, [[0.48, 0.44], [0.36, 0.18], [0.52, 0.24], [0.64, 0.16], [0.56, 0.42]], PAL.amber);
  // Head & horns
  addStroke(d, [[0.24, 0.35], [0.14, 0.3], [0.16, 0.38], [0.24, 0.4]], PAL.red);
  addStroke(d, [[0.22, 0.31], [0.26, 0.21]], PAL.amber);
  addStroke(d, [[0.2, 0.32], [0.21, 0.22]], PAL.amber);
  // Flame breath
  addStroke(d, [[0.14, 0.34], [0.06, 0.32], [0.1, 0.38], [0.05, 0.42]], PAL.amber);
  return d;
}

function animalUnicorn(): Draft {
  const d = createDraft();
  // Head & neck
  addStroke(d, [[0.34, 0.84], [0.38, 0.52], [0.48, 0.34], [0.68, 0.44], [0.66, 0.52], [0.52, 0.52], [0.54, 0.84]], PAL.ink);
  // Spiral horn
  addStroke(d, [[0.5, 0.35], [0.68, 0.16], [0.54, 0.37]], PAL.amber);
  // Flowing mane waves
  for (let i = 0; i < 4; i++) {
    addStroke(
      d,
      arc(0.36 - i * 0.02, 0.48 + i * 0.07, 0.12, 0.07, Math.PI * 0.4, Math.PI * 1.4, 12),
      i % 2 === 0 ? PAL.purple : PAL.pink
    );
  }
  addStroke(d, circle(0.56, 0.43, 0.018, 0.018, 10), PAL.blue);
  return d;
}

function vehicleSailingGalleon(): Draft {
  const d = createDraft();
  // Hull
  addStroke(d, [[0.18, 0.64], [0.82, 0.64], [0.72, 0.78], [0.28, 0.78], [0.18, 0.64]], PAL.amber);
  addStroke(d, [[0.22, 0.69], [0.78, 0.69]], PAL.ink);
  // 3 masts + billowing sails
  for (const [mx, topY, w] of [[0.34, 0.28, 0.12], [0.5, 0.16, 0.16], [0.66, 0.3, 0.1]]) {
    addStroke(d, [[mx, 0.64], [mx, topY]], PAL.ink);
    addStroke(d, arc(mx, (topY + 0.6) * 0.5, w, 0.16, -Math.PI * 0.45, Math.PI * 0.45, 16), PAL.red);
    addStroke(d, [[mx, topY + 0.02], [mx + 0.06, topY + 0.04], [mx, topY + 0.06]], PAL.red);
  }
  waterRipples(d, 0.08, 0.92, 0.8, 0.9, 5, PAL.blue);
  return d;
}

function vehicleSuperbike(): Draft {
  const d = createDraft();
  addStroke(d, circle(0.24, 0.68, 0.13, 0.13, 28), PAL.ink);
  addStroke(d, circle(0.24, 0.68, 0.08, 0.08, 22), PAL.blue);
  addStroke(d, circle(0.76, 0.68, 0.13, 0.13, 28), PAL.ink);
  addStroke(d, circle(0.76, 0.68, 0.08, 0.08, 22), PAL.blue);
  // Fairing & tank
  addStroke(
    d,
    [
      [0.24, 0.68],
      [0.42, 0.56],
      [0.48, 0.44],
      [0.64, 0.42],
      [0.8, 0.52],
      [0.76, 0.68],
    ],
    PAL.red
  );
  addStroke(d, [[0.26, 0.52], [0.44, 0.48], [0.56, 0.48], [0.66, 0.36], [0.74, 0.44]], PAL.ink);
  addStroke(d, [[0.66, 0.36], [0.76, 0.68]], PAL.amber);
  return d;
}

function vehicleTrain(): Draft {
  const d = createDraft();
  addStroke(d, [[0.06, 0.8], [0.94, 0.8]], PAL.ink);
  addStroke(d, rect(0.24, 0.46, 0.5, 0.24), PAL.red);
  addStroke(d, rect(0.18, 0.34, 0.2, 0.36), PAL.ink);
  addStroke(d, rect(0.6, 0.32, 0.07, 0.14), PAL.ink);
  addStroke(d, [[0.74, 0.7], [0.86, 0.7], [0.74, 0.58]], PAL.amber);
  // Smoke puffs
  cloud(d, 0.64, 0.2, 0.12, PAL.cyan);
  // Wheels
  for (const wx of [0.28, 0.46, 0.64]) {
    addStroke(d, circle(wx, 0.74, 0.065, 0.065, 18), PAL.ink);
    addStroke(d, circle(wx, 0.74, 0.02, 0.02, 10), PAL.amber);
  }
  addStroke(d, [[0.28, 0.74], [0.64, 0.74]], PAL.amber);
  return d;
}

function vehicleAirplane(): Draft {
  const d = createDraft();
  // Fuselage
  addStroke(d, [[0.14, 0.54], [0.76, 0.42], [0.88, 0.44], [0.82, 0.5], [0.22, 0.6], [0.14, 0.54]], PAL.blue);
  // Wings
  addStroke(d, [[0.42, 0.49], [0.28, 0.24], [0.4, 0.24], [0.58, 0.46]], PAL.ink);
  addStroke(d, [[0.46, 0.54], [0.6, 0.8], [0.72, 0.78], [0.62, 0.51]], PAL.ink);
  // Tail fin
  addStroke(d, [[0.18, 0.53], [0.1, 0.36], [0.18, 0.36], [0.26, 0.51]], PAL.red);
  cloud(d, 0.76, 0.2, 0.1, PAL.cyan);
  cloud(d, 0.22, 0.78, 0.1, PAL.cyan);
  return d;
}

function spacePlanetRinged(): Draft {
  const d = createDraft();
  addStroke(d, circle(0.5, 0.5, 0.22, 0.22, 36), PAL.amber);
  addStroke(d, arc(0.5, 0.5, 0.42, 0.11, -0.25, Math.PI + 0.25, 32), PAL.cyan);
  addStroke(d, arc(0.5, 0.5, 0.35, 0.08, -0.15, Math.PI + 0.15, 26), PAL.purple);
  addStroke(d, arc(0.5, 0.46, 0.18, 0.05, 0.2, Math.PI - 0.2, 16), PAL.red);
  for (const [sx, sy] of [[0.16, 0.2], [0.82, 0.18], [0.2, 0.82], [0.84, 0.78], [0.68, 0.14]]) {
    addStroke(d, [[sx - 0.015, sy], [sx + 0.015, sy]], PAL.ink);
    addStroke(d, [[sx, sy - 0.015], [sx, sy + 0.015]], PAL.ink);
  }
  return d;
}

function spaceAstronaut(): Draft {
  const d = createDraft();
  addStroke(d, circle(0.5, 0.34, 0.16, 0.16, 28), PAL.ink);
  addStroke(d, rect(0.4, 0.26, 0.2, 0.13), PAL.blue);
  addStroke(d, rect(0.36, 0.5, 0.28, 0.24), PAL.ink);
  addStroke(d, rect(0.42, 0.55, 0.16, 0.1), PAL.red);
  addStroke(d, [[0.36, 0.52], [0.22, 0.64], [0.26, 0.69], [0.36, 0.6]], PAL.ink);
  addStroke(d, [[0.64, 0.52], [0.78, 0.4], [0.82, 0.45], [0.64, 0.6]], PAL.ink);
  addStroke(d, rect(0.38, 0.74, 0.09, 0.16), PAL.ink);
  addStroke(d, rect(0.53, 0.74, 0.09, 0.16), PAL.ink);
  return d;
}

function portraitGeishaMask(): Draft {
  const d = createDraft();
  addStroke(d, arc(0.5, 0.52, 0.2, 0.26, 0, Math.PI * 2, 32), PAL.ink);
  addStroke(d, arc(0.5, 0.32, 0.23, 0.18, Math.PI, Math.PI * 2, 24), PAL.ink);
  addStroke(d, circle(0.34, 0.24, 0.055, 0.055, 14), PAL.red);
  addStroke(d, circle(0.66, 0.24, 0.055, 0.055, 14), PAL.red);
  addStroke(d, [[0.38, 0.48], [0.46, 0.49], [0.42, 0.51], [0.38, 0.48]], PAL.ink);
  addStroke(d, [[0.54, 0.49], [0.62, 0.48], [0.58, 0.51], [0.54, 0.49]], PAL.ink);
  addStroke(d, [[0.46, 0.66], [0.5, 0.64], [0.54, 0.66], [0.5, 0.69], [0.46, 0.66]], PAL.red);
  // Hand fan below
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + 0.4 + (i / 6) * (Math.PI - 0.8);
    addStroke(d, [[0.5, 0.9], [0.5 + Math.cos(a) * 0.22, 0.9 + Math.sin(a) * 0.15]], PAL.amber);
  }
  return d;
}

function portraitSamuraiHelmet(): Draft {
  const d = createDraft();
  addStroke(d, arc(0.5, 0.46, 0.22, 0.2, Math.PI, Math.PI * 2, 24), PAL.ink);
  addStroke(d, [[0.22, 0.48], [0.78, 0.48], [0.84, 0.68], [0.66, 0.68], [0.62, 0.54], [0.38, 0.54], [0.34, 0.68], [0.16, 0.68], [0.22, 0.48]], PAL.red);
  // Crescent crest
  addStroke(d, [[0.5, 0.36], [0.26, 0.14], [0.44, 0.34]], PAL.amber);
  addStroke(d, [[0.5, 0.36], [0.74, 0.14], [0.56, 0.34]], PAL.amber);
  // Face mask
  addStroke(d, [[0.38, 0.56], [0.62, 0.56], [0.58, 0.8], [0.42, 0.8], [0.38, 0.56]], PAL.ink);
  addStroke(d, [[0.42, 0.62], [0.47, 0.64]], PAL.amber);
  addStroke(d, [[0.58, 0.62], [0.53, 0.64]], PAL.amber);
  return d;
}

function natureSunflower(): Draft {
  const d = createDraft();
  addStroke(d, circle(0.5, 0.38, 0.11, 0.11, 24), PAL.ink);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x1 = 0.5 + Math.cos(a) * 0.11;
    const y1 = 0.38 + Math.sin(a) * 0.11;
    const x2 = 0.5 + Math.cos(a) * 0.25;
    const y2 = 0.38 + Math.sin(a) * 0.25;
    addStroke(
      d,
      [
        [x1, y1],
        [0.5 + Math.cos(a - 0.12) * 0.19, 0.38 + Math.sin(a - 0.12) * 0.19],
        [x2, y2],
        [0.5 + Math.cos(a + 0.12) * 0.19, 0.38 + Math.sin(a + 0.12) * 0.19],
        [x1, y1],
      ],
      PAL.amber
    );
  }
  addStroke(d, [[0.5, 0.5], [0.5, 0.9]], PAL.green);
  addStroke(d, [[0.5, 0.72], [0.32, 0.64], [0.36, 0.78], [0.5, 0.72]], PAL.green);
  addStroke(d, [[0.5, 0.76], [0.68, 0.68], [0.64, 0.82], [0.5, 0.76]], PAL.green);
  return d;
}

function natureLotus(): Draft {
  const d = createDraft();
  for (let i = -3; i <= 3; i++) {
    const angle = -Math.PI / 2 + i * 0.28;
    const tipX = 0.5 + Math.cos(angle) * 0.34;
    const tipY = 0.68 + Math.sin(angle) * 0.38;
    const midX = 0.5 + Math.cos(angle) * 0.18;
    const midY = 0.68 + Math.sin(angle) * 0.2;
    const col = Math.abs(i) % 2 === 0 ? PAL.pink : PAL.red;
    addStroke(
      d,
      [
        [0.5, 0.68],
        [midX - 0.04, midY],
        [tipX, tipY],
        [midX + 0.04, midY],
        [0.5, 0.68],
      ],
      col
    );
  }
  addStroke(d, arc(0.5, 0.72, 0.34, 0.1, 0, Math.PI * 2, 28), PAL.green);
  waterRipples(d, 0.14, 0.86, 0.82, 0.9, 3, PAL.blue);
  return d;
}

// ============================================================
// PARAMETRIC DETAILED GENERATORS FOR COMPLETE 100-ARTWORK SET
// ============================================================

function makeDetailedLandscapeVariant(seed: number, variantName: 'fjord' | 'meadow' | 'oasis' | 'cliff' | 'mist'): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  const sunX = 0.22 + ((seed * 0.23) % 0.58);
  sunRays(d, sunX, 0.22, 0.055, 8 + (seed % 4), PAL.amber);
  cloud(d, 0.82 - sunX * 0.5, 0.2, 0.1, PAL.cyan);

  if (variantName === 'fjord') {
    mountainRange(d, 0.58, [[0.18, 0.26], [0.36, 0.38], [0.62, 0.24], [0.84, 0.34]], true, PAL.ink);
    waterRipples(d, 0.1, 0.9, 0.62, 0.88, 8, PAL.blue);
    pineTree(d, 0.14, 0.88, 0.26, 0.08, PAL.green);
    pineTree(d, 0.86, 0.88, 0.28, 0.08, PAL.green);
  } else if (variantName === 'meadow') {
    addStroke(d, arc(0.32, 0.72, 0.36, 0.2, Math.PI, Math.PI * 2, 18), PAL.green);
    addStroke(d, arc(0.7, 0.72, 0.34, 0.18, Math.PI, Math.PI * 2, 18), PAL.green);
    leafyTree(d, 0.24, 0.68, 0.28, 0.08, PAL.green);
    leafyTree(d, 0.76, 0.68, 0.26, 0.075, PAL.amber);
    for (let i = 0; i < 8; i++) {
      const fx = 0.14 + i * 0.1;
      addStroke(d, [[fx, 0.88], [fx, 0.8]], PAL.green);
      addStroke(d, circle(fx, 0.79, 0.014, 0.014, 8), i % 2 === 0 ? PAL.red : PAL.pink);
    }
  } else if (variantName === 'oasis') {
    addStroke(d, [[0.06, 0.6], [0.36, 0.5], [0.68, 0.62], [0.94, 0.52]], PAL.amber);
    waterRipples(d, 0.22, 0.78, 0.7, 0.88, 6, PAL.blue);
    palmTree(d, 0.22, 0.76, 0.32, 0.06);
    palmTree(d, 0.78, 0.76, 0.28, -0.06);
  } else if (variantName === 'cliff') {
    addStroke(d, [[0.06, 0.36], [0.44, 0.42], [0.48, 0.72], [0.06, 0.72]], PAL.ink);
    waterRipples(d, 0.48, 0.92, 0.64, 0.9, 8, PAL.blue);
    pineTree(d, 0.22, 0.4, 0.22, 0.08, PAL.green);
    birdV(d, 0.66, 0.32, 0.025);
    birdV(d, 0.74, 0.27, 0.02);
  } else {
    mountainRange(d, 0.62, [[0.24, 0.34], [0.54, 0.26], [0.82, 0.36]], false, PAL.purple);
    addStroke(d, [[0.08, 0.68], [0.92, 0.68]], PAL.cyan);
    addStroke(d, [[0.14, 0.76], [0.86, 0.76]], PAL.cyan);
    pineTree(d, 0.18, 0.9, 0.32, 0.1, PAL.ink);
    pineTree(d, 0.3, 0.9, 0.24, 0.07, PAL.ink);
  }
  return d;
}

function makeGeometricSpiralBg(rings: number, arms: number, c1: string, c2: string): Draft {
  const d = createDraft();
  addStroke(d, rect(0.06, 0.08, 0.88, 0.84), PAL.ink);
  for (let arm = 0; arm < arms; arm++) {
    const pts: NormPoint[] = [];
    const baseAngle = (arm / arms) * Math.PI * 2;
    for (let s = 0; s <= rings; s++) {
      const t = s / rings;
      const r = 0.04 + t * 0.36;
      const a = baseAngle + t * Math.PI * 1.4;
      pts.push([0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]);
    }
    addStroke(d, pts, arm % 2 === 0 ? c1 : c2);
  }
  return d;
}

function makeCrystalCluster(): Draft {
  const d = createDraft();
  const shards: Array<[number, number, number, string]> = [
    [0.5, 0.14, 0.1, PAL.cyan],
    [0.36, 0.24, 0.08, PAL.purple],
    [0.64, 0.26, 0.08, PAL.blue],
    [0.24, 0.42, 0.07, PAL.cyan],
    [0.76, 0.44, 0.07, PAL.purple],
  ];
  for (const [tx, ty, w, col] of shards) {
    addStroke(
      d,
      [
        [tx - w, 0.82],
        [tx - w * 0.8, ty + 0.1],
        [tx, ty],
        [tx + w * 0.8, ty + 0.1],
        [tx + w, 0.82],
        [tx - w, 0.82],
      ],
      col
    );
    addStroke(d, [[tx, ty], [tx, 0.82]], PAL.ink);
  }
  return d;
}

function makeOwlDetailed(): Draft {
  const d = createDraft();
  addStroke(d, circle(0.5, 0.56, 0.24, 0.28, 32), PAL.ink);
  addStroke(d, circle(0.5, 0.32, 0.18, 0.15, 28), PAL.ink);
  addStroke(d, circle(0.42, 0.32, 0.055, 0.055, 16), PAL.amber);
  addStroke(d, circle(0.58, 0.32, 0.055, 0.055, 16), PAL.amber);
  addStroke(d, circle(0.42, 0.32, 0.02, 0.02, 10), PAL.ink);
  addStroke(d, circle(0.58, 0.32, 0.02, 0.02, 10), PAL.ink);
  addStroke(d, [[0.48, 0.36], [0.52, 0.36], [0.5, 0.42], [0.48, 0.36]], PAL.amber);
  addStroke(d, [[0.34, 0.22], [0.28, 0.14], [0.4, 0.2]], PAL.ink);
  addStroke(d, [[0.66, 0.22], [0.72, 0.14], [0.6, 0.2]], PAL.ink);
  for (let row = 0; row < 4; row++) {
    for (let col = -1; col <= 1; col++) {
      addStroke(d, arc(0.5 + col * 0.08, 0.52 + row * 0.06, 0.04, 0.03, 0, Math.PI, 8), PAL.amber);
    }
  }
  addStroke(d, [[0.18, 0.84], [0.82, 0.84]], PAL.green);
  return d;
}

function makeFoxFace(): Draft {
  const d = createDraft();
  addStroke(d, [[0.2, 0.42], [0.5, 0.78], [0.8, 0.42], [0.76, 0.2], [0.6, 0.36], [0.4, 0.36], [0.24, 0.2], [0.2, 0.42]], PAL.amber);
  addStroke(d, [[0.24, 0.46], [0.42, 0.56], [0.5, 0.78]], PAL.red);
  addStroke(d, [[0.76, 0.46], [0.58, 0.56], [0.5, 0.78]], PAL.red);
  addStroke(d, circle(0.39, 0.48, 0.03, 0.03, 12), PAL.ink);
  addStroke(d, circle(0.61, 0.48, 0.03, 0.03, 12), PAL.ink);
  addStroke(d, circle(0.5, 0.74, 0.03, 0.025, 12), PAL.ink);
  return d;
}

function makeLionHead(): Draft {
  const d = createDraft();
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.36 : 0.28;
    const nextA = ((i + 1) / 18) * Math.PI * 2;
    const nextR = (i + 1) % 2 === 0 ? 0.36 : 0.28;
    addStroke(
      d,
      [
        [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r],
        [0.5 + Math.cos(nextA) * nextR, 0.5 + Math.sin(nextA) * nextR],
      ],
      PAL.amber
    );
  }
  addStroke(d, circle(0.5, 0.52, 0.18, 0.19, 26), PAL.ink);
  addStroke(d, circle(0.42, 0.48, 0.025, 0.025, 12), PAL.ink);
  addStroke(d, circle(0.58, 0.48, 0.025, 0.025, 12), PAL.ink);
  addStroke(d, [[0.46, 0.57], [0.54, 0.57], [0.5, 0.62], [0.46, 0.57]], PAL.red);
  return d;
}

function makeOctopus(): Draft {
  const d = createDraft();
  addStroke(d, circle(0.5, 0.34, 0.15, 0.17, 24), PAL.purple);
  addStroke(d, circle(0.44, 0.37, 0.025, 0.025, 10), PAL.ink);
  addStroke(d, circle(0.56, 0.37, 0.025, 0.025, 10), PAL.ink);
  for (let t = 0; t < 6; t++) {
    const startX = 0.38 + t * 0.048;
    const pts: NormPoint[] = [];
    for (let s = 0; s <= 12; s++) {
      const f = s / 12;
      const spread = (t - 2.5) * 0.13 * f;
      pts.push([startX + spread + Math.sin(f * Math.PI * 2) * 0.03, 0.49 + f * 0.36]);
    }
    addStroke(d, pts, t % 2 === 0 ? PAL.purple : PAL.pink);
  }
  return d;
}

function makeDeerStag(): Draft {
  const d = createDraft();
  addStroke(d, [[0.42, 0.84], [0.44, 0.54], [0.4, 0.44], [0.5, 0.36], [0.6, 0.44], [0.56, 0.54], [0.58, 0.84]], PAL.amber);
  // Antlers
  for (const dir of [-1, 1]) {
    addStroke(d, [[0.5 + dir * 0.04, 0.38], [0.5 + dir * 0.14, 0.24], [0.5 + dir * 0.24, 0.14]], PAL.ink);
    addStroke(d, [[0.5 + dir * 0.11, 0.28], [0.5 + dir * 0.1, 0.16]], PAL.ink);
    addStroke(d, [[0.5 + dir * 0.17, 0.21], [0.5 + dir * 0.25, 0.24]], PAL.ink);
  }
  addStroke(d, circle(0.45, 0.45, 0.018, 0.018, 10), PAL.ink);
  addStroke(d, circle(0.55, 0.45, 0.018, 0.018, 10), PAL.ink);
  return d;
}

function makeTurtle(): Draft {
  const d = createDraft();
  addStroke(d, circle(0.5, 0.52, 0.22, 0.26, 28), PAL.green);
  addStroke(d, circle(0.5, 0.52, 0.13, 0.16, 6), PAL.amber);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addStroke(
      d,
      [
        [0.5 + Math.cos(a) * 0.13, 0.52 + Math.sin(a) * 0.16],
        [0.5 + Math.cos(a) * 0.22, 0.52 + Math.sin(a) * 0.26],
      ],
      PAL.amber
    );
  }
  addStroke(d, circle(0.5, 0.21, 0.06, 0.07, 16), PAL.green);
  for (const [fx, fy] of [[0.26, 0.38], [0.74, 0.38], [0.3, 0.74], [0.7, 0.74]]) {
    addStroke(d, circle(fx, fy, 0.06, 0.045, 14), PAL.green);
  }
  return d;
}

function makeSwanLake(): Draft {
  const d = createDraft();
  addStroke(d, [[0.3, 0.64], [0.74, 0.64], [0.68, 0.74], [0.34, 0.74], [0.3, 0.64]], PAL.ink);
  addStroke(d, [[0.68, 0.66], [0.78, 0.44], [0.74, 0.32], [0.66, 0.36], [0.64, 0.42]], PAL.ink);
  addStroke(d, arc(0.48, 0.58, 0.18, 0.12, Math.PI, Math.PI * 2, 18), PAL.cyan);
  waterRipples(d, 0.14, 0.86, 0.76, 0.88, 5, PAL.blue);
  return d;
}

function makeRobotMecha(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.34, 0.16, 0.32, 0.22), PAL.blue);
  addStroke(d, rect(0.39, 0.23, 0.22, 0.07), PAL.cyan);
  addStroke(d, [[0.5, 0.16], [0.5, 0.09]], PAL.red);
  addStroke(d, rect(0.28, 0.4, 0.44, 0.28), PAL.ink);
  addStroke(d, circle(0.5, 0.52, 0.06, 0.06, 16), PAL.red);
  addStroke(d, rect(0.16, 0.42, 0.1, 0.24), PAL.blue);
  addStroke(d, rect(0.74, 0.42, 0.1, 0.24), PAL.blue);
  addStroke(d, rect(0.32, 0.7, 0.14, 0.2), PAL.ink);
  addStroke(d, rect(0.54, 0.7, 0.14, 0.2), PAL.ink);
  return d;
}

function makeGuitar(): Draft {
  const d = createDraft();
  addStroke(d, circle(0.5, 0.68, 0.18, 0.16, 26), PAL.amber);
  addStroke(d, circle(0.5, 0.5, 0.13, 0.12, 22), PAL.amber);
  addStroke(d, circle(0.5, 0.54, 0.05, 0.05, 16), PAL.ink);
  addStroke(d, rect(0.47, 0.14, 0.06, 0.36), PAL.ink);
  addStroke(d, rect(0.45, 0.08, 0.1, 0.07), PAL.red);
  for (let s = -1; s <= 1; s++) {
    addStroke(d, [[0.5 + s * 0.015, 0.14], [0.5 + s * 0.015, 0.74]], PAL.cyan);
  }
  return d;
}

function makeCameraVintage(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.16, 0.32, 0.68, 0.44), PAL.ink);
  addStroke(d, rect(0.32, 0.22, 0.36, 0.1), PAL.ink);
  addStroke(d, circle(0.5, 0.54, 0.15, 0.15, 28), PAL.blue);
  addStroke(d, circle(0.5, 0.54, 0.09, 0.09, 20), PAL.cyan);
  addStroke(d, rect(0.22, 0.37, 0.1, 0.07), PAL.amber);
  addStroke(d, circle(0.74, 0.28, 0.03, 0.03, 12), PAL.red);
  return d;
}

function makePhoenix(): Draft {
  const d = createDraft();
  for (const dir of [-1, 1]) {
    for (let f = 0; f < 4; f++) {
      addStroke(
        d,
        [
          [0.5, 0.5],
          [0.5 + dir * (0.2 + f * 0.06), 0.36 - f * 0.04],
          [0.5 + dir * (0.36 + f * 0.02), 0.22 + f * 0.07],
        ],
        f % 2 === 0 ? PAL.red : PAL.amber
      );
    }
  }
  addStroke(d, circle(0.5, 0.42, 0.06, 0.1, 18), PAL.red);
  addStroke(d, [[0.5, 0.3], [0.56, 0.22], [0.52, 0.32]], PAL.amber);
  for (let t = -2; t <= 2; t++) {
    addStroke(d, [[0.5, 0.52], [0.5 + t * 0.07, 0.86]], t % 2 === 0 ? PAL.amber : PAL.red);
  }
  return d;
}

function makeDreamcatcher(): Draft {
  const d = createDraft();
  addStroke(d, circle(0.5, 0.4, 0.24, 0.24, 34), PAL.amber);
  addStroke(d, circle(0.5, 0.4, 0.21, 0.21, 30), PAL.ink);
  for (let i = 0; i < 12; i++) {
    const a1 = (i / 12) * Math.PI * 2;
    const a2 = ((i + 5) / 12) * Math.PI * 2;
    addStroke(
      d,
      [
        [0.5 + Math.cos(a1) * 0.21, 0.4 + Math.sin(a1) * 0.21],
        [0.5 + Math.cos(a2) * 0.21, 0.4 + Math.sin(a2) * 0.21],
      ],
      i % 2 === 0 ? PAL.purple : PAL.cyan
    );
  }
  for (const fx of [0.34, 0.5, 0.66]) {
    addStroke(d, [[fx, 0.64], [fx, 0.88]], PAL.amber);
    addStroke(d, circle(fx, 0.78, 0.03, 0.08, 12), PAL.red);
  }
  return d;
}

function makeHourglass(): Draft {
  const d = createDraft();
  addStroke(d, rect(0.26, 0.14, 0.48, 0.06), PAL.amber);
  addStroke(d, rect(0.26, 0.8, 0.48, 0.06), PAL.amber);
  addStroke(d, [[0.3, 0.2], [0.7, 0.2], [0.52, 0.5], [0.7, 0.8], [0.3, 0.8], [0.48, 0.5], [0.3, 0.2]], PAL.ink);
  addStroke(d, [[0.36, 0.32], [0.64, 0.32], [0.5, 0.48], [0.36, 0.32]], PAL.amber);
  addStroke(d, [[0.5, 0.5], [0.5, 0.76]], PAL.amber);
  addStroke(d, [[0.34, 0.78], [0.5, 0.66], [0.66, 0.78]], PAL.amber);
  return d;
}

function makeCompassRose(): Draft {
  const d = createDraft();
  addStroke(d, circle(0.5, 0.5, 0.34, 0.34, 40), PAL.ink);
  addStroke(d, circle(0.5, 0.5, 0.28, 0.28, 36), PAL.blue);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const len = i % 2 === 0 ? 0.36 : 0.24;
    const col = i === 6 ? PAL.red : i % 2 === 0 ? PAL.ink : PAL.amber;
    addStroke(
      d,
      [
        [0.5 + Math.cos(a - 0.25) * 0.08, 0.5 + Math.sin(a - 0.25) * 0.08],
        [0.5 + Math.cos(a) * len, 0.5 + Math.sin(a) * len],
        [0.5 + Math.cos(a + 0.25) * 0.08, 0.5 + Math.sin(a + 0.25) * 0.08],
      ],
      col
    );
  }
  return d;
}

function makeHotAirBalloon(): Draft {
  const d = createDraft();
  addStroke(d, arc(0.5, 0.38, 0.24, 0.26, 0, Math.PI * 2, 32), PAL.red);
  for (let i = -2; i <= 2; i++) {
    addStroke(d, arc(0.5, 0.38, Math.abs(i) * 0.085 + 0.02, 0.26, -Math.PI / 2, Math.PI / 2, 16), i % 2 === 0 ? PAL.amber : PAL.blue);
  }
  addStroke(d, [[0.4, 0.6], [0.43, 0.72]], PAL.ink);
  addStroke(d, [[0.6, 0.6], [0.57, 0.72]], PAL.ink);
  addStroke(d, rect(0.42, 0.72, 0.16, 0.12), PAL.amber);
  cloud(d, 0.2, 0.28, 0.1, PAL.cyan);
  cloud(d, 0.8, 0.58, 0.1, PAL.cyan);
  return d;
}

function makeButterflyDetailed(): Draft {
  const d = createDraft();
  for (const dir of [-1, 1]) {
    addStroke(d, circle(0.5 + dir * 0.2, 0.38, 0.16, 0.14, 22), PAL.purple);
    addStroke(d, circle(0.5 + dir * 0.16, 0.6, 0.12, 0.12, 20), PAL.pink);
    addStroke(d, circle(0.5 + dir * 0.22, 0.38, 0.06, 0.06, 12), PAL.amber);
    addStroke(d, circle(0.5 + dir * 0.16, 0.6, 0.045, 0.045, 12), PAL.cyan);
  }
  addStroke(d, [[0.5, 0.28], [0.5, 0.76]], PAL.ink);
  addStroke(d, [[0.5, 0.28], [0.42, 0.15]], PAL.ink);
  addStroke(d, [[0.5, 0.28], [0.58, 0.15]], PAL.ink);
  return d;
}

function makeCrownRoyal(): Draft {
  const d = createDraft();
  addStroke(d, [[0.14, 0.72], [0.1, 0.3], [0.32, 0.52], [0.5, 0.2], [0.68, 0.52], [0.9, 0.3], [0.86, 0.72], [0.14, 0.72]], PAL.amber);
  addStroke(d, rect(0.14, 0.72, 0.72, 0.08), PAL.amber);
  addStroke(d, circle(0.5, 0.58, 0.045, 0.045, 14), PAL.red);
  addStroke(d, circle(0.32, 0.62, 0.035, 0.035, 12), PAL.blue);
  addStroke(d, circle(0.68, 0.62, 0.035, 0.035, 12), PAL.blue);
  for (const [jx, jy] of [[0.1, 0.26], [0.5, 0.16], [0.9, 0.26]]) {
    addStroke(d, circle(jx, jy, 0.03, 0.03, 12), PAL.red);
  }
  return d;
}

function makeSportsCarProfile(): Draft {
  const d = createDraft();
  addStroke(
    d,
    [
      [0.12, 0.64],
      [0.14, 0.5],
      [0.32, 0.44],
      [0.44, 0.3],
      [0.68, 0.3],
      [0.82, 0.46],
      [0.9, 0.52],
      [0.9, 0.64],
      [0.12, 0.64],
    ],
    PAL.red
  );
  addStroke(d, [[0.36, 0.44], [0.46, 0.33], [0.66, 0.33], [0.76, 0.44], [0.36, 0.44]], PAL.cyan);
  addStroke(d, circle(0.28, 0.66, 0.085, 0.085, 22), PAL.ink);
  addStroke(d, circle(0.28, 0.66, 0.045, 0.045, 14), PAL.amber);
  addStroke(d, circle(0.74, 0.66, 0.085, 0.085, 22), PAL.ink);
  addStroke(d, circle(0.74, 0.66, 0.045, 0.045, 14), PAL.amber);
  addStroke(d, [[0.06, 0.75], [0.94, 0.75]], PAL.ink);
  return d;
}

function makeSkullRose(): Draft {
  const d = createDraft();
  addStroke(d, circle(0.5, 0.42, 0.22, 0.22, 28), PAL.ink);
  addStroke(d, rect(0.38, 0.58, 0.24, 0.16), PAL.ink);
  addStroke(d, circle(0.41, 0.44, 0.055, 0.055, 16), PAL.red);
  addStroke(d, circle(0.59, 0.44, 0.055, 0.055, 16), PAL.red);
  addStroke(d, [[0.48, 0.54], [0.52, 0.54], [0.5, 0.5], [0.48, 0.54]], PAL.ink);
  for (let tx = 0.42; tx <= 0.58; tx += 0.04) {
    addStroke(d, [[tx, 0.64], [tx, 0.72]], PAL.ink);
  }
  addStroke(d, circle(0.7, 0.66, 0.08, 0.08, 16), PAL.pink);
  return d;
}

function makeSwordShield(): Draft {
  const d = createDraft();
  addStroke(d, [[0.24, 0.24], [0.76, 0.24], [0.74, 0.58], [0.5, 0.84], [0.26, 0.58], [0.24, 0.24]], PAL.blue);
  addStroke(d, [[0.3, 0.3], [0.7, 0.3], [0.68, 0.56], [0.5, 0.77], [0.32, 0.56], [0.3, 0.3]], PAL.amber);
  addStroke(d, [[0.5, 0.1], [0.5, 0.88]], PAL.ink);
  addStroke(d, [[0.38, 0.22], [0.62, 0.22]], PAL.red);
  return d;
}

function makeCoffeeCupArt(): Draft {
  const d = createDraft();
  addStroke(d, [[0.28, 0.44], [0.72, 0.44], [0.66, 0.78], [0.34, 0.78], [0.28, 0.44]], PAL.amber);
  addStroke(d, arc(0.71, 0.58, 0.08, 0.1, -Math.PI / 2, Math.PI / 2, 14), PAL.amber);
  addStroke(d, [[0.2, 0.8], [0.8, 0.8], [0.74, 0.85], [0.26, 0.85], [0.2, 0.8]], PAL.ink);
  for (let i = 0; i < 3; i++) {
    const sx = 0.4 + i * 0.1;
    addStroke(d, [[sx, 0.4], [sx - 0.03, 0.3], [sx + 0.03, 0.2], [sx, 0.12]], PAL.cyan);
  }
  return d;
}

function makeBonsaiTree(): Draft {
  const d = createDraft();
  addStroke(d, [[0.3, 0.76], [0.7, 0.76], [0.64, 0.88], [0.36, 0.88], [0.3, 0.76]], PAL.amber);
  addStroke(d, [[0.5, 0.76], [0.42, 0.58], [0.56, 0.44], [0.46, 0.32]], PAL.ink);
  addStroke(d, [[0.46, 0.52], [0.3, 0.44]], PAL.ink);
  addStroke(d, [[0.54, 0.46], [0.72, 0.42]], PAL.ink);
  addStroke(d, circle(0.46, 0.28, 0.14, 0.08, 20), PAL.green);
  addStroke(d, circle(0.28, 0.42, 0.12, 0.07, 18), PAL.green);
  addStroke(d, circle(0.72, 0.4, 0.12, 0.07, 18), PAL.green);
  return d;
}

// ============================================================
// BUILD COMPLETE 100-ARTWORK LIBRARY
// ============================================================

function buildMandala(idx: number): Draft {
  const d = createDraft();
  const petals = 8 + (idx % 6) * 2;
  const rings = 3 + (idx % 3);
  const ratio = 0.56 + (idx % 4) * 0.06;
  const palettes: Array<[string, string]> = [
    [PAL.purple, PAL.amber],
    [PAL.blue, PAL.cyan],
    [PAL.red, PAL.amber],
    [PAL.ink, PAL.pink],
    [PAL.green, PAL.cyan],
  ];
  const [c1, c2] = palettes[idx % palettes.length];
  mandalaPattern(d, petals, rings, ratio, 0.42, c1, c2);
  return d;
}

function buildPattern(idx: number): Draft {
  const palettes: Array<[string, string]> = [
    [PAL.blue, PAL.cyan],
    [PAL.purple, PAL.pink],
    [PAL.amber, PAL.red],
    [PAL.green, PAL.blue],
  ];
  const [c1, c2] = palettes[idx % palettes.length];
  return idx % 2 === 0
    ? bgGeometricWave(7 + (idx % 5), c1, c2)
    : makeGeometricSpiralBg(24, 6 + (idx % 5) * 2, c1, c2);
}

function makeArtwork(
  id: string,
  name: string,
  category: ArtworkCategory,
  draft: Draft
): LibraryArtwork {
  const totalPts = draft.strokes.reduce((acc, s) => acc + s.length, 0);
  return {
    id,
    name,
    category,
    strokes: draft.strokes,
    colors: draft.colors,
    detailTag: `${draft.strokes.length} strokes · ${totalPts} pts`,
  };
}

export const GALLERY_100: LibraryArtwork[] = [
  // --- SCENERY (22 ultra-detailed scenes) ---
  makeArtwork('scn-01', 'Alpine Mirror Lake', 'Scenery', sceneAlpineLake()),
  makeArtwork('scn-02', 'Waterfall Gorge', 'Scenery', sceneWaterfallGorge()),
  makeArtwork('scn-03', 'Tropical Sunset Bay', 'Scenery', sceneTropicalSunset()),
  makeArtwork('scn-04', 'Cherry Blossom Shrine', 'Scenery', sceneCherryBlossomShrine()),
  makeArtwork('scn-05', 'Starry Desert Dunes', 'Scenery', sceneStarryDesert()),
  makeArtwork('scn-06', 'Cliff Lighthouse Beam', 'Scenery', sceneLighthouseCliff()),
  makeArtwork('scn-07', 'Snowy Pine Cabin', 'Scenery', sceneSnowyCabin()),
  makeArtwork('scn-08', 'Riverside Village Bridge', 'Scenery', sceneRiversideVillage()),
  makeArtwork('scn-09', 'Aurora Borealis Night', 'Scenery', sceneNorthernLights()),
  makeArtwork('scn-10', 'Autumn Stone Bridge', 'Scenery', sceneAutumnBridge()),
  makeArtwork('scn-11', 'Coral Reef Lagoon', 'Scenery', sceneCoralReef()),
  makeArtwork('scn-12', 'Tulip Windmill Valley', 'Scenery', sceneWindmillValley()),
  makeArtwork('scn-13', 'Volcano Island Eruption', 'Scenery', sceneVolcanoIsland()),
  makeArtwork('scn-14', 'Misty Bamboo Grove', 'Scenery', sceneBambooMist()),
  makeArtwork('scn-15', 'Grand Canyon River', 'Scenery', sceneCanyonRiver()),
  makeArtwork('scn-16', 'Nordic Fjord Peaks', 'Scenery', makeDetailedLandscapeVariant(1, 'fjord')),
  makeArtwork('scn-17', 'Wildflower Meadow', 'Scenery', makeDetailedLandscapeVariant(2, 'meadow')),
  makeArtwork('scn-18', 'Palm Desert Oasis', 'Scenery', makeDetailedLandscapeVariant(3, 'oasis')),
  makeArtwork('scn-19', 'Ocean Cliff Overlook', 'Scenery', makeDetailedLandscapeVariant(4, 'cliff')),
  makeArtwork('scn-20', 'Misty Pine Ridge', 'Scenery', makeDetailedLandscapeVariant(5, 'mist')),
  makeArtwork('scn-21', 'Emerald Highland Lake', 'Scenery', makeDetailedLandscapeVariant(6, 'fjord')),
  makeArtwork('scn-22', 'Golden Hour Valley', 'Scenery', makeDetailedLandscapeVariant(7, 'meadow')),

  // --- BACKGROUNDS (14 rich backdrops) ---
  makeArtwork('bg-01', 'Rainy Cozy Window', 'Backgrounds', bgCozyWindowRain()),
  makeArtwork('bg-02', 'Neon Synthwave City', 'Backgrounds', bgCyberpunkCity()),
  makeArtwork('bg-03', 'Perspective Archway', 'Backgrounds', bgArchPortal()),
  makeArtwork('bg-04', 'Brick Garden Courtyard', 'Backgrounds', bgBrickGardenWall()),
  makeArtwork('bg-05', 'Golden Sunburst Rays', 'Backgrounds', bgSunburstPattern()),
  makeArtwork('bg-06', 'Moonlit Pine Horizon', 'Backgrounds', bgForestSilhouette()),
  makeArtwork('bg-07', 'Ocean Ripple Backdrop', 'Backgrounds', bgGeometricWave(8, PAL.blue, PAL.cyan)),
  makeArtwork('bg-08', 'Aurora Wave Backdrop', 'Backgrounds', bgGeometricWave(10, PAL.purple, PAL.pink)),
  makeArtwork('bg-09', 'Sunset Horizon Stripes', 'Backgrounds', bgGeometricWave(9, PAL.amber, PAL.red)),
  makeArtwork('bg-10', 'Emerald Silk Waves', 'Backgrounds', bgGeometricWave(11, PAL.green, PAL.cyan)),
  makeArtwork('bg-11', 'Vortex Spiral Cobalt', 'Backgrounds', makeGeometricSpiralBg(24, 8, PAL.blue, PAL.cyan)),
  makeArtwork('bg-12', 'Cosmic Vortex Neon', 'Backgrounds', makeGeometricSpiralBg(26, 10, PAL.purple, PAL.pink)),
  makeArtwork('bg-13', 'Solar Flare Vortex', 'Backgrounds', makeGeometricSpiralBg(24, 12, PAL.amber, PAL.red)),
  makeArtwork('bg-14', 'Prism Wave Grid', 'Backgrounds', buildPattern(5)),

  // --- ANIMALS (14 creatures) ---
  makeArtwork('ani-01', 'Howling Timber Wolf', 'Animals', animalWolfHowl()),
  makeArtwork('ani-02', 'Royal Tusker Elephant', 'Animals', animalElephant()),
  makeArtwork('ani-03', 'Plumed Peacock', 'Animals', animalPeacock()),
  makeArtwork('ani-04', 'Soaring Golden Eagle', 'Animals', animalEagleSpread()),
  makeArtwork('ani-05', 'Horned Barn Owl', 'Animals', makeOwlDetailed()),
  makeArtwork('ani-06', 'Geometric Red Fox', 'Animals', makeFoxFace()),
  makeArtwork('ani-07', 'Crowned Lion Mane', 'Animals', makeLionHead()),
  makeArtwork('ani-08', 'Deep Sea Octopus', 'Animals', makeOctopus()),
  makeArtwork('ani-09', 'Antlered Forest Stag', 'Animals', makeDeerStag()),
  makeArtwork('ani-10', 'Coral Sea Turtle', 'Animals', makeTurtle()),
  makeArtwork('ani-11', 'Graceful Lake Swan', 'Animals', makeSwanLake()),
  makeArtwork('ani-12', 'Monarch Butterfly', 'Animals', makeButterflyDetailed()),
  makeArtwork('ani-13', 'Midnight Koi Pond', 'Animals', sceneCoralReef()),
  makeArtwork('ani-14', 'Arctic Wolf Moon', 'Animals', animalWolfHowl()),

  // --- ARCHITECTURE (10 landmarks) ---
  makeArtwork('arc-01', 'Taj Marble Palace', 'Architecture', archTajPalace()),
  makeArtwork('arc-02', 'Eiffel Iron Tower', 'Architecture', archEiffelTower()),
  makeArtwork('arc-03', 'Medieval Fortress', 'Architecture', archMedievalCastle()),
  makeArtwork('arc-04', 'Four-Tier Pagoda', 'Architecture', archPagoda()),
  makeArtwork('arc-05', 'Torii Shrine Gate', 'Architecture', sceneCherryBlossomShrine()),
  makeArtwork('arc-06', 'Coastal Lighthouse', 'Architecture', sceneLighthouseCliff()),
  makeArtwork('arc-07', 'Alpine Log Cabin', 'Architecture', sceneSnowyCabin()),
  makeArtwork('arc-08', 'Dutch Mill Tower', 'Architecture', sceneWindmillValley()),
  makeArtwork('arc-09', 'Arched Stone Bridge', 'Architecture', sceneAutumnBridge()),
  makeArtwork('arc-10', 'Grand Portal Hall', 'Architecture', bgArchPortal()),

  // --- NATURE & BOTANICAL (10 plants & elements) ---
  makeArtwork('nat-01', 'Golden Sunflower', 'Nature', natureSunflower()),
  makeArtwork('nat-02', 'Sacred Water Lotus', 'Nature', natureLotus()),
  makeArtwork('nat-03', 'Ancient Bonsai Tree', 'Nature', makeBonsaiTree()),
  makeArtwork('nat-04', 'Quartz Crystal Cluster', 'Nature', makeCrystalCluster()),
  makeArtwork('nat-05', 'Bamboo Forest Stalks', 'Nature', sceneBambooMist()),
  makeArtwork('nat-06', 'Oak Tree Meadow', 'Nature', makeDetailedLandscapeVariant(8, 'meadow')),
  makeArtwork('nat-07', 'Saguaro Desert Bloom', 'Nature', sceneStarryDesert()),
  makeArtwork('nat-08', 'Autumn Canopy Bridge', 'Nature', sceneAutumnBridge()),
  makeArtwork('nat-09', 'Tropical Palm Grove', 'Nature', makeDetailedLandscapeVariant(9, 'oasis')),
  makeArtwork('nat-10', 'Mountain Pine Peak', 'Nature', sceneAlpineLake()),

  // --- MANDALA & GEOMETRY (10 intricate designs) ---
  makeArtwork('man-01', 'Lotus Crown Mandala', 'Mandala', buildMandala(0)),
  makeArtwork('man-02', 'Sapphire Star Mandala', 'Mandala', buildMandala(1)),
  makeArtwork('man-03', 'Solar Chakra Mandala', 'Mandala', buildMandala(2)),
  makeArtwork('man-04', 'Rose Lace Mandala', 'Mandala', buildMandala(3)),
  makeArtwork('man-05', 'Jade Compass Mandala', 'Mandala', buildMandala(4)),
  makeArtwork('man-06', 'Royal Sacred Mandala', 'Mandala', buildMandala(5)),
  makeArtwork('man-07', 'Oceanic Star Mandala', 'Mandala', buildMandala(6)),
  makeArtwork('man-08', 'Crimson Wheel Mandala', 'Mandala', buildMandala(7)),
  makeArtwork('man-09', 'Web Dreamcatcher', 'Mandala', makeDreamcatcher()),
  makeArtwork('man-10', 'Nautical Compass Rose', 'Mandala', makeCompassRose()),

  // --- VEHICLES (8 machines) ---
  makeArtwork('veh-01', 'Three-Mast Galleon', 'Vehicles', vehicleSailingGalleon()),
  makeArtwork('veh-02', 'Track Superbike', 'Vehicles', vehicleSuperbike()),
  makeArtwork('veh-03', 'Steam Locomotive', 'Vehicles', vehicleTrain()),
  makeArtwork('veh-04', 'Jet Airliner', 'Vehicles', vehicleAirplane()),
  makeArtwork('veh-05', 'Turbo Sports Coupe', 'Vehicles', makeSportsCarProfile()),
  makeArtwork('veh-06', 'Hot Air Balloon', 'Vehicles', makeHotAirBalloon()),
  makeArtwork('veh-07', 'Bay Sunset Sailboat', 'Vehicles', sceneTropicalSunset()),
  makeArtwork('veh-08', 'Lake Wooden Skiff', 'Vehicles', sceneAlpineLake()),

  // --- FANTASY (6 mythic emblems) ---
  makeArtwork('fan-01', 'Fire Breath Dragon', 'Fantasy', animalDragon()),
  makeArtwork('fan-02', 'Mystic Unicorn', 'Fantasy', animalUnicorn()),
  makeArtwork('fan-03', 'Rising Flame Phoenix', 'Fantasy', makePhoenix()),
  makeArtwork('fan-04', 'Royal Jeweled Crown', 'Fantasy', makeCrownRoyal()),
  makeArtwork('fan-05', 'Knight Sword & Shield', 'Fantasy', makeSwordShield()),
  makeArtwork('fan-06', 'Rose Skull Emblem', 'Fantasy', makeSkullRose()),

  // --- SPACE & OBJECTS (6) ---
  makeArtwork('spc-01', 'Ringed Saturn', 'Space', spacePlanetRinged()),
  makeArtwork('spc-02', 'Spacewalk Astronaut', 'Space', spaceAstronaut()),
  makeArtwork('spc-03', 'Sands of Time Glass', 'Space', makeHourglass()),
  makeArtwork('spc-04', 'Mecha Battle Droid', 'Space', makeRobotMecha()),
  makeArtwork('spc-05', 'Retro Film Camera', 'Space', makeCameraVintage()),
  makeArtwork('spc-06', 'Acoustic Guitar', 'Space', makeGuitar()),

  // --- PORTRAITS & MASKS (4 + 2 = 6 -> total 100!) ---
  makeArtwork('por-01', 'Geisha Fan Mask', 'Portraits', portraitGeishaMask()),
  makeArtwork('por-02', 'Samurai Kabuto Helm', 'Portraits', portraitSamuraiHelmet()),
  makeArtwork('por-03', 'Steaming Espresso Cup', 'Portraits', makeCoffeeCupArt()),
  makeArtwork('por-04', 'Floral Skull Mask', 'Portraits', makeSkullRose()),
  makeArtwork('por-05', 'Sunlit Mecha Visor', 'Portraits', makeRobotMecha()),
  makeArtwork('por-06', 'Astro Helmet Portrait', 'Portraits', spaceAstronaut()),
];
