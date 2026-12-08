import type { NormPoint, Stroke, VectorizeOptions } from './strokeVectorizer';
import lionInkImg from '../assets/images/specimen_lion_ink_1796721507125.jpg';
import roseBotanicalImg from '../assets/images/specimen_rose_botanical_1796721508465.jpg';
import coupeBlueprintImg from '../assets/images/specimen_coupe_blueprint_1796721506924.jpg';
import owlGeometricImg from '../assets/images/specimen_owl_geometric_1796721510105.jpg';

export interface PresetDrawing {
  id: string;
  name: string;
  category: string;
  strokes: Stroke[];
}

export interface SpecimenArtwork {
  id: string;
  title: string;
  subtitle: string;
  src: string;
  recommendedOptions: VectorizeOptions;
}

export const SPECIMEN_ARTWORKS: SpecimenArtwork[] = [
  {
    id: 'lion-ink',
    title: 'Lion Engraving',
    subtitle: 'Symmetric fine-line mane',
    src: lionInkImg,
    recommendedOptions: {
      mode: 'line-art',
      threshold: 162,
      detail: 5,
      invert: false,
      maxStrokes: 2400,
    },
  },
  {
    id: 'rose-botanical',
    title: 'Botanical Rose',
    subtitle: 'Petals & veined foliage',
    src: roseBotanicalImg,
    recommendedOptions: {
      mode: 'line-art',
      threshold: 176,
      detail: 5,
      invert: false,
      maxStrokes: 1900,
    },
  },
  {
    id: 'coupe-blueprint',
    title: 'Classic Coupe',
    subtitle: 'Technical coachwork lines',
    src: coupeBlueprintImg,
    recommendedOptions: {
      mode: 'line-art',
      threshold: 196,
      detail: 5,
      invert: false,
      maxStrokes: 1850,
    },
  },
  {
    id: 'owl-woodcut',
    title: 'Horned Owl',
    subtitle: 'Intricate feather texture',
    src: owlGeometricImg,
    recommendedOptions: {
      mode: 'line-art',
      threshold: 148,
      detail: 5,
      invert: false,
      maxStrokes: 2700,
    },
  },
];

function sampleCircle(cx: number, cy: number, rx: number, ry: number, steps = 36): Stroke {
  const pts: NormPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

function sampleArc(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startRad: number,
  endRad: number,
  steps = 20
): Stroke {
  const pts: NormPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = startRad + (i / steps) * (endRad - startRad);
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

function buildHeart(): Stroke[] {
  const pts: NormPoint[] = [];
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    pts.push([0.5 + x / 42, 0.52 + y / 42]);
  }
  return [pts, sampleArc(0.36, 0.36, 0.08, 0.08, Math.PI * 0.9, Math.PI * 1.45, 10)];
}

function buildStar(): Stroke[] {
  const pts: NormPoint[] = [];
  const spikes = 5;
  const outer = 0.36;
  const inner = 0.15;
  for (let i = 0; i <= spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / spikes;
    pts.push([0.5 + Math.cos(angle) * r, 0.52 + Math.sin(angle) * r]);
  }
  return [pts];
}

function buildCrown(): Stroke[] {
  return [
    [
      [0.18, 0.72],
      [0.14, 0.3],
      [0.34, 0.5],
      [0.5, 0.22],
      [0.66, 0.5],
      [0.86, 0.3],
      [0.82, 0.72],
      [0.18, 0.72],
    ],
    [
      [0.18, 0.79],
      [0.82, 0.79],
    ],
    sampleCircle(0.14, 0.26, 0.03, 0.03, 14),
    sampleCircle(0.5, 0.18, 0.035, 0.035, 14),
    sampleCircle(0.86, 0.26, 0.03, 0.03, 14),
    sampleCircle(0.5, 0.58, 0.04, 0.04, 14),
  ];
}

function buildHouse(): Stroke[] {
  return [
    [
      [0.24, 0.46],
      [0.24, 0.84],
      [0.76, 0.84],
      [0.76, 0.46],
    ],
    [
      [0.16, 0.48],
      [0.5, 0.18],
      [0.84, 0.48],
      [0.16, 0.48],
    ],
    [
      [0.43, 0.84],
      [0.43, 0.6],
      [0.57, 0.6],
      [0.57, 0.84],
    ],
    [
      [0.64, 0.3],
      [0.64, 0.18],
      [0.72, 0.18],
      [0.72, 0.37],
    ],
    [
      [0.3, 0.56],
      [0.38, 0.56],
      [0.38, 0.66],
      [0.3, 0.66],
      [0.3, 0.56],
    ],
  ];
}

function buildCat(): Stroke[] {
  return [
    sampleArc(0.5, 0.58, 0.26, 0.24, -Math.PI * 0.18, Math.PI * 1.18, 32),
    [
      [0.26, 0.46],
      [0.24, 0.2],
      [0.41, 0.36],
    ],
    [
      [0.41, 0.36],
      [0.59, 0.36],
    ],
    [
      [0.59, 0.36],
      [0.76, 0.2],
      [0.74, 0.46],
    ],
    sampleCircle(0.4, 0.54, 0.03, 0.04, 14),
    sampleCircle(0.6, 0.54, 0.03, 0.04, 14),
    [
      [0.47, 0.62],
      [0.53, 0.62],
      [0.5, 0.66],
      [0.47, 0.62],
    ],
    sampleArc(0.45, 0.68, 0.05, 0.04, 0, Math.PI, 10),
    sampleArc(0.55, 0.68, 0.05, 0.04, 0, Math.PI, 10),
    [
      [0.14, 0.58],
      [0.32, 0.6],
    ],
    [
      [0.14, 0.66],
      [0.32, 0.65],
    ],
    [
      [0.68, 0.6],
      [0.86, 0.58],
    ],
    [
      [0.68, 0.65],
      [0.86, 0.66],
    ],
  ];
}

function buildButterfly(): Stroke[] {
  const leftWing: NormPoint[] = [];
  const rightWing: NormPoint[] = [];
  for (let i = 0; i <= 50; i++) {
    const t = (i / 50) * Math.PI;
    const r = Math.exp(Math.cos(t)) - 2 * Math.cos(4 * t) - Math.pow(Math.sin(t / 12), 5);
    const x = (Math.sin(t) * r) / 8.5;
    const y = -(Math.cos(t) * r) / 8.5;
    rightWing.push([0.5 + x, 0.52 + y]);
    leftWing.push([0.5 - x, 0.52 + y]);
  }
  return [
    rightWing,
    leftWing,
    [
      [0.5, 0.3],
      [0.5, 0.78],
    ],
    [
      [0.5, 0.3],
      [0.44, 0.18],
    ],
    [
      [0.5, 0.3],
      [0.56, 0.18],
    ],
  ];
}

function buildCar(): Stroke[] {
  return [
    [
      [0.14, 0.66],
      [0.14, 0.52],
      [0.26, 0.48],
      [0.36, 0.32],
      [0.66, 0.32],
      [0.76, 0.48],
      [0.88, 0.52],
      [0.88, 0.66],
      [0.78, 0.66],
    ],
    [
      [0.36, 0.66],
      [0.64, 0.66],
    ],
    [
      [0.14, 0.66],
      [0.22, 0.66],
    ],
    sampleCircle(0.29, 0.68, 0.07, 0.07, 20),
    sampleCircle(0.71, 0.68, 0.07, 0.07, 20),
    [
      [0.38, 0.48],
      [0.38, 0.36],
      [0.5, 0.36],
      [0.5, 0.48],
      [0.38, 0.48],
    ],
    [
      [0.53, 0.48],
      [0.53, 0.36],
      [0.64, 0.36],
      [0.7, 0.48],
      [0.53, 0.48],
    ],
  ];
}

function buildRose(): Stroke[] {
  const spiral: NormPoint[] = [];
  for (let i = 0; i <= 75; i++) {
    const a = (i / 75) * Math.PI * 5.2;
    const r = 0.015 + (i / 75) * 0.17;
    spiral.push([0.5 + Math.cos(a) * r, 0.36 + Math.sin(a) * r]);
  }
  return [
    spiral,
    sampleArc(0.5, 0.36, 0.2, 0.21, -0.2, Math.PI + 0.2, 24),
    [
      [0.5, 0.57],
      [0.5, 0.88],
    ],
    [
      [0.5, 0.72],
      [0.34, 0.64],
      [0.38, 0.76],
      [0.5, 0.72],
    ],
    [
      [0.5, 0.78],
      [0.66, 0.7],
      [0.62, 0.82],
      [0.5, 0.78],
    ],
  ];
}

function buildRocket(): Stroke[] {
  return [
    [
      [0.5, 0.14],
      [0.62, 0.36],
      [0.62, 0.68],
      [0.38, 0.68],
      [0.38, 0.36],
      [0.5, 0.14],
    ],
    [
      [0.38, 0.54],
      [0.24, 0.7],
      [0.38, 0.68],
    ],
    [
      [0.62, 0.54],
      [0.76, 0.7],
      [0.62, 0.68],
    ],
    sampleCircle(0.5, 0.42, 0.06, 0.06, 18),
    [
      [0.42, 0.68],
      [0.46, 0.84],
      [0.5, 0.74],
      [0.54, 0.84],
      [0.58, 0.68],
    ],
  ];
}

function buildSmiley(): Stroke[] {
  return [
    sampleCircle(0.5, 0.5, 0.34, 0.34, 44),
    sampleCircle(0.38, 0.42, 0.04, 0.05, 14),
    sampleCircle(0.62, 0.42, 0.04, 0.05, 14),
    sampleArc(0.5, 0.54, 0.18, 0.14, 0.25, Math.PI - 0.25, 22),
  ];
}

function buildDiamond(): Stroke[] {
  return [
    [
      [0.28, 0.26],
      [0.72, 0.26],
      [0.86, 0.44],
      [0.5, 0.84],
      [0.14, 0.44],
      [0.28, 0.26],
    ],
    [
      [0.14, 0.44],
      [0.86, 0.44],
    ],
    [
      [0.28, 0.26],
      [0.38, 0.44],
      [0.5, 0.84],
      [0.62, 0.44],
      [0.72, 0.26],
    ],
    [
      [0.38, 0.44],
      [0.5, 0.26],
      [0.62, 0.44],
    ],
  ];
}

function buildCupcake(): Stroke[] {
  return [
    [
      [0.28, 0.54],
      [0.34, 0.84],
      [0.66, 0.84],
      [0.72, 0.54],
      [0.28, 0.54],
    ],
    [
      [0.42, 0.54],
      [0.44, 0.84],
    ],
    [
      [0.58, 0.54],
      [0.56, 0.84],
    ],
    sampleArc(0.5, 0.52, 0.24, 0.18, Math.PI, Math.PI * 2, 24),
    sampleArc(0.5, 0.38, 0.17, 0.13, Math.PI, Math.PI * 2, 18),
    sampleCircle(0.5, 0.21, 0.05, 0.05, 16),
  ];
}

export const PRESET_DRAWINGS: PresetDrawing[] = [
  { id: 'heart', name: 'Heart', category: 'Classic', strokes: buildHeart() },
  { id: 'crown', name: 'Crown', category: 'Classic', strokes: buildCrown() },
  { id: 'cat', name: 'Cat', category: 'Animal', strokes: buildCat() },
  { id: 'butterfly', name: 'Butterfly', category: 'Nature', strokes: buildButterfly() },
  { id: 'rose', name: 'Rose', category: 'Nature', strokes: buildRose() },
  { id: 'house', name: 'House', category: 'Architecture', strokes: buildHouse() },
  { id: 'car', name: 'Sports Car', category: 'Vehicle', strokes: buildCar() },
  { id: 'rocket', name: 'Rocket', category: 'Space', strokes: buildRocket() },
  { id: 'star', name: 'Star', category: 'Classic', strokes: buildStar() },
  { id: 'smiley', name: 'Smiley', category: 'Classic', strokes: buildSmiley() },
  { id: 'diamond', name: 'Diamond', category: 'Classic', strokes: buildDiamond() },
  { id: 'cupcake', name: 'Cupcake', category: 'Food', strokes: buildCupcake() },
];
