export type NormPoint = [number, number];
export type Stroke = NormPoint[];

export type VectorizeMode = 'line-art' | 'sketch-hatch' | 'photo-xdog';

export interface VectorizeOptions {
  mode: VectorizeMode;
  threshold: number; // 30..235 (higher = captures lighter/thinner lines)
  detail: number; // 1 (fast) .. 5 (ultra HD 640px)
  invert: boolean;
  maxStrokes: number; // 100..3000
  multiColor?: boolean;
}

export interface ImagePrepOptions {
  enabled: boolean;
  rotateDeg: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
  cropZoom: number; // 1.0 .. 2.2
  removeBg: boolean;
  contrastBoost: boolean;
}

export const DEFAULT_IMAGE_PREP: ImagePrepOptions = {
  enabled: false,
  rotateDeg: 0,
  flipH: false,
  flipV: false,
  cropZoom: 1,
  removeBg: false,
  contrastBoost: false,
};

export interface VectorizeResult {
  strokes: Stroke[];
  colors?: string[];
  totalPoints: number;
  estimatedSeconds: number;
}

export const DETAIL_RESOLUTION_MAP = [260, 340, 440, 540, 640] as const;

function douglasPeucker(points: NormPoint[], epsilon: number): NormPoint[] {
  const len = points.length;
  if (len <= 2) return points;

  const keep = new Uint8Array(len);
  keep[0] = 1;
  keep[len - 1] = 1;
  const epsSq = epsilon * epsilon;

  const stackStart: number[] = [0];
  const stackEnd: number[] = [len - 1];

  while (stackStart.length > 0) {
    const start = stackStart.pop()!;
    const end = stackEnd.pop()!;
    if (end - start <= 1) continue;

    const ax = points[start][0];
    const ay = points[start][1];
    const bx = points[end][0];
    const by = points[end][1];
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;

    let maxDistSq = 0;
    let index = -1;

    if (lenSq === 0) {
      for (let i = start + 1; i < end; i++) {
        const vx = points[i][0] - ax;
        const vy = points[i][1] - ay;
        const dSq = vx * vx + vy * vy;
        if (dSq > maxDistSq) {
          maxDistSq = dSq;
          index = i;
        }
      }
    } else {
      const invLenSq = 1 / lenSq;
      for (let i = start + 1; i < end; i++) {
        const px = points[i][0];
        const py = points[i][1];
        let t = ((px - ax) * dx + (py - ay) * dy) * invLenSq;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
        const rx = px - (ax + t * dx);
        const ry = py - (ay + t * dy);
        const dSq = rx * rx + ry * ry;
        if (dSq > maxDistSq) {
          maxDistSq = dSq;
          index = i;
        }
      }
    }

    if (maxDistSq > epsSq && index !== -1) {
      keep[index] = 1;
      stackStart.push(start, index);
      stackEnd.push(index, end);
    }
  }

  const out: NormPoint[] = [];
  for (let i = 0; i < len; i++) {
    if (keep[i]) out.push(points[i]);
  }
  return out;
}

// Corner-preserving gentle smoothing: removes 1px pixel staircases while keeping corners sharp
function smoothStrokePreserveCorners(points: NormPoint[]): NormPoint[] {
  const len = points.length;
  if (len <= 3) return points;
  const out: NormPoint[] = new Array(len);
  out[0] = points[0];
  for (let i = 1; i < len - 1; i++) {
    const p = points[i - 1];
    const c = points[i];
    const n = points[i + 1];
    const v1x = c[0] - p[0];
    const v1y = c[1] - p[1];
    const v2x = n[0] - c[0];
    const v2y = n[1] - c[1];
    const l1Sq = v1x * v1x + v1y * v1y;
    const l2Sq = v2x * v2x + v2y * v2y;
    const dot = v1x * v2x + v1y * v2y;
    // cos < 0.72 <=> dot <= 0 || dot^2 < 0.5184 * l1Sq * l2Sq
    if (l1Sq > 0 && l2Sq > 0 && (dot <= 0 || dot * dot < 0.5184 * l1Sq * l2Sq)) {
      out[i] = c;
    } else {
      out[i] = [0.18 * p[0] + 0.64 * c[0] + 0.18 * n[0], 0.18 * p[1] + 0.64 * c[1] + 0.18 * n[1]];
    }
  }
  out[len - 1] = points[len - 1];
  return out;
}

// Spatial-grid accelerated endpoint chaining: O(N) even with 8,000+ raw strokes
function chainAlignedStrokes(strokes: Stroke[], maxGap: number): Stroke[] {
  const n = strokes.length;
  if (n <= 1) return strokes;

  const GRID = 64;
  const cellCount = GRID * GRID;
  const startHead = new Int32Array(cellCount).fill(-1);
  const startNext = new Int32Array(n).fill(-1);
  const endHead = new Int32Array(cellCount).fill(-1);
  const endNext = new Int32Array(n).fill(-1);

  const sx = new Float32Array(n);
  const sy = new Float32Array(n);
  const ex = new Float32Array(n);
  const ey = new Float32Array(n);
  const sdx = new Float32Array(n);
  const sdy = new Float32Array(n);
  const edx = new Float32Array(n);
  const edy = new Float32Array(n);
  const valid = new Uint8Array(n);

  for (let i = 0; i < n; i++) {
    const s = strokes[i];
    if (s.length < 2) continue;
    valid[i] = 1;
    const x0 = s[0][0];
    const y0 = s[0][1];
    const x1 = s[s.length - 1][0];
    const y1 = s[s.length - 1][1];
    sx[i] = x0;
    sy[i] = y0;
    ex[i] = x1;
    ey[i] = y1;

    const u0x = s[1][0] - x0;
    const u0y = s[1][1] - y0;
    const l0 = Math.hypot(u0x, u0y);
    if (l0 > 0) {
      sdx[i] = u0x / l0;
      sdy[i] = u0y / l0;
    }

    const pPrev = s[s.length - 2];
    const u1x = pPrev[0] - x1;
    const u1y = pPrev[1] - y1;
    const l1 = Math.hypot(u1x, u1y);
    if (l1 > 0) {
      edx[i] = u1x / l1;
      edy[i] = u1y / l1;
    }

    const scx = Math.max(0, Math.min(GRID - 1, (x0 * GRID) | 0));
    const scy = Math.max(0, Math.min(GRID - 1, (y0 * GRID) | 0));
    const sCell = scy * GRID + scx;
    startNext[i] = startHead[sCell];
    startHead[sCell] = i;

    const ecx = Math.max(0, Math.min(GRID - 1, (x1 * GRID) | 0));
    const ecy = Math.max(0, Math.min(GRID - 1, (y1 * GRID) | 0));
    const eCell = ecy * GRID + ecx;
    endNext[i] = endHead[eCell];
    endHead[eCell] = i;
  }

  const maxGapSq = maxGap * maxGap;
  const consumed = new Uint8Array(n);
  const result: Stroke[] = [];

  for (let i = 0; i < n; i++) {
    if (consumed[i]) continue;
    consumed[i] = 1;
    const chain = strokes[i].slice();

    let extended = true;
    while (extended) {
      extended = false;
      const cLen = chain.length;
      const tail = chain[cLen - 1];
      const prev = chain[cLen >= 2 ? cLen - 2 : 0];
      const tdxRaw = tail[0] - prev[0];
      const tdyRaw = tail[1] - prev[1];
      const tLen = Math.hypot(tdxRaw, tdyRaw);
      const tdx = tLen > 0 ? tdxRaw / tLen : 0;
      const tdy = tLen > 0 ? tdyRaw / tLen : 0;

      const tcx = Math.max(0, Math.min(GRID - 1, (tail[0] * GRID) | 0));
      const tcy = Math.max(0, Math.min(GRID - 1, (tail[1] * GRID) | 0));
      const xMin = tcx > 0 ? tcx - 1 : 0;
      const xMax = tcx < GRID - 1 ? tcx + 1 : GRID - 1;
      const yMin = tcy > 0 ? tcy - 1 : 0;
      const yMax = tcy < GRID - 1 ? tcy + 1 : GRID - 1;

      let bestJ = -1;
      let bestRev = false;
      let bestDistSq = maxGapSq;

      for (let cy = yMin; cy <= yMax; cy++) {
        const rowOffset = cy * GRID;
        for (let cx = xMin; cx <= xMax; cx++) {
          const cell = rowOffset + cx;

          let j = startHead[cell];
          while (j !== -1) {
            if (!consumed[j] && valid[j]) {
              const dx = sx[j] - tail[0];
              const dy = sy[j] - tail[1];
              const dSq = dx * dx + dy * dy;
              if (dSq < bestDistSq) {
                const dot = tLen > 0 ? tdx * sdx[j] + tdy * sdy[j] : 1;
                if (dot >= 0.45) {
                  bestDistSq = dSq;
                  bestJ = j;
                  bestRev = false;
                }
              }
            }
            j = startNext[j];
          }

          j = endHead[cell];
          while (j !== -1) {
            if (!consumed[j] && valid[j]) {
              const dx = ex[j] - tail[0];
              const dy = ey[j] - tail[1];
              const dSq = dx * dx + dy * dy;
              if (dSq < bestDistSq) {
                const dot = tLen > 0 ? tdx * edx[j] + tdy * edy[j] : 1;
                if (dot >= 0.45) {
                  bestDistSq = dSq;
                  bestJ = j;
                  bestRev = true;
                }
              }
            }
            j = endNext[j];
          }
        }
      }

      if (bestJ !== -1) {
        consumed[bestJ] = 1;
        const srcSeg = strokes[bestJ];
        const skipFirst = bestDistSq < 0.000004;
        if (bestRev) {
          for (let k = srcSeg.length - (skipFirst ? 2 : 1); k >= 0; k--) {
            chain.push(srcSeg[k]);
          }
        } else {
          for (let k = skipFirst ? 1 : 0; k < srcSeg.length; k++) {
            chain.push(srcSeg[k]);
          }
        }
        extended = true;
      }
    }

    result.push(chain);
  }

  return result;
}

// Spatial-grid accelerated nearest-neighbor stroke ordering: O(N) instead of O(N^2)
function orderStrokesNearest(strokes: Stroke[]): Stroke[] {
  const n = strokes.length;
  if (n <= 1) return strokes;

  const GRID = 24;
  const cellCount = GRID * GRID;
  const startHead = new Int32Array(cellCount).fill(-1);
  const startNext = new Int32Array(n).fill(-1);
  const endHead = new Int32Array(cellCount).fill(-1);
  const endNext = new Int32Array(n).fill(-1);

  const sx = new Float32Array(n);
  const sy = new Float32Array(n);
  const ex = new Float32Array(n);
  const ey = new Float32Array(n);
  const used = new Uint8Array(n);

  let startIdx = 0;
  let bestStartScore = Infinity;

  for (let i = 0; i < n; i++) {
    const s = strokes[i];
    const x0 = s[0][0];
    const y0 = s[0][1];
    const x1 = s[s.length - 1][0];
    const y1 = s[s.length - 1][1];
    sx[i] = x0;
    sy[i] = y0;
    ex[i] = x1;
    ey[i] = y1;
    const score = x0 + y0;
    if (score < bestStartScore) {
      bestStartScore = score;
      startIdx = i;
    }

    const scx = Math.max(0, Math.min(GRID - 1, (x0 * GRID) | 0));
    const scy = Math.max(0, Math.min(GRID - 1, (y0 * GRID) | 0));
    const sCell = scy * GRID + scx;
    startNext[i] = startHead[sCell];
    startHead[sCell] = i;

    const ecx = Math.max(0, Math.min(GRID - 1, (x1 * GRID) | 0));
    const ecy = Math.max(0, Math.min(GRID - 1, (y1 * GRID) | 0));
    const eCell = ecy * GRID + ecx;
    endNext[i] = endHead[eCell];
    endHead[eCell] = i;
  }

  const ordered: Stroke[] = new Array(n);
  used[startIdx] = 1;
  ordered[0] = strokes[startIdx];
  let curX = ex[startIdx];
  let curY = ey[startIdx];
  const cellSize = 1 / GRID;

  for (let step = 1; step < n; step++) {
    const cx0 = Math.max(0, Math.min(GRID - 1, (curX * GRID) | 0));
    const cy0 = Math.max(0, Math.min(GRID - 1, (curY * GRID) | 0));

    let bestIdx = -1;
    let bestRev = false;
    let bestDistSq = Infinity;

    // Expand square grid rings around cursor until guaranteed closest is found
    for (let r = 0; r <= GRID; r++) {
      if (bestIdx !== -1 && r > 0) {
        const minRingDist = (r - 1) * cellSize;
        if (minRingDist * minRingDist >= bestDistSq) break;
      }

      const xMin = Math.max(0, cx0 - r);
      const xMax = Math.min(GRID - 1, cx0 + r);
      const yMin = Math.max(0, cy0 - r);
      const yMax = Math.min(GRID - 1, cy0 + r);

      for (let cy = yMin; cy <= yMax; cy++) {
        const isBorderRow = cy === yMin || cy === yMax;
        const rowOff = cy * GRID;
        for (let cx = xMin; cx <= xMax; cx++) {
          if (!isBorderRow && cx !== xMin && cx !== xMax) continue;
          const cell = rowOff + cx;

          let i = startHead[cell];
          while (i !== -1) {
            if (!used[i]) {
              const dx0 = sx[i] - curX;
              const dy0 = sy[i] - curY;
              const d0 = dx0 * dx0 + dy0 * dy0;
              if (d0 < bestDistSq) {
                bestDistSq = d0;
                bestIdx = i;
                bestRev = false;
              }
            }
            i = startNext[i];
          }

          i = endHead[cell];
          while (i !== -1) {
            if (!used[i]) {
              const dx1 = ex[i] - curX;
              const dy1 = ey[i] - curY;
              const d1 = dx1 * dx1 + dy1 * dy1;
              if (d1 < bestDistSq) {
                bestDistSq = d1;
                bestIdx = i;
                bestRev = true;
              }
            }
            i = endNext[i];
          }
        }
      }
    }

    if (bestIdx === -1) break;
    used[bestIdx] = 1;
    if (bestRev) {
      ordered[step] = strokes[bestIdx].slice().reverse();
      curX = sx[bestIdx];
      curY = sy[bestIdx];
    } else {
      ordered[step] = strokes[bestIdx];
      curX = ex[bestIdx];
      curY = ey[bestIdx];
    }
  }

  return ordered;
}

// Fast O(W*H) Uint32 integral-image box blur for local adaptive thresholding
function boxBlurIntegral(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  const stride = w + 1;
  const integral = new Uint32Array(stride * (h + 1));
  for (let y = 1; y <= h; y++) {
    let rowSum = 0;
    const srcRow = (y - 1) * w;
    const intRow = y * stride;
    const prevRow = (y - 1) * stride;
    for (let x = 1; x <= w; x++) {
      rowSum += (src[srcRow + (x - 1)] + 0.5) | 0;
      integral[intRow + x] = integral[prevRow + x] + rowSum;
    }
  }

  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = y > radius ? y - radius : 0;
    const y1 = y + radius < h - 1 ? y + radius + 1 : h;
    const r0 = y0 * stride;
    const r1 = y1 * stride;
    const dy = y1 - y0;
    const outRow = y * w;
    for (let x = 0; x < w; x++) {
      const x0 = x > radius ? x - radius : 0;
      const x1 = x + radius < w - 1 ? x + radius + 1 : w;
      const sum = integral[r1 + x1] - integral[r0 + x1] - integral[r1 + x0] + integral[r0 + x0];
      out[outRow + x] = sum / ((x1 - x0) * dy);
    }
  }
  return out;
}

function gaussianBlur1D(
  src: Float32Array,
  w: number,
  h: number,
  radius: number,
  horizontal: boolean
): Float32Array {
  const dst = new Float32Array(w * h);
  const sigma = Math.max(0.5, radius / 2);
  const kLen = radius * 2 + 1;
  const kernel = new Float32Array(kLen);
  let sum = 0;
  for (let i = -radius; i <= radius; i++) {
    const val = Math.exp(-(i * i) / (2 * sigma * sigma));
    kernel[i + radius] = val;
    sum += val;
  }
  for (let i = 0; i < kLen; i++) kernel[i] /= sum;

  if (horizontal) {
    const xSafeStart = Math.min(w, radius);
    const xSafeEnd = Math.max(xSafeStart, w - radius);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < xSafeStart; x++) {
        let acc = 0;
        for (let k = -radius; k <= radius; k++) {
          const sx = x + k < 0 ? 0 : x + k >= w ? w - 1 : x + k;
          acc += src[row + sx] * kernel[k + radius];
        }
        dst[row + x] = acc;
      }
      for (let x = xSafeStart; x < xSafeEnd; x++) {
        let acc = 0;
        const base = row + x - radius;
        for (let k = 0; k < kLen; k++) {
          acc += src[base + k] * kernel[k];
        }
        dst[row + x] = acc;
      }
      for (let x = xSafeEnd; x < w; x++) {
        let acc = 0;
        for (let k = -radius; k <= radius; k++) {
          const sx = x + k < 0 ? 0 : x + k >= w ? w - 1 : x + k;
          acc += src[row + sx] * kernel[k + radius];
        }
        dst[row + x] = acc;
      }
    }
  } else {
    const ySafeStart = Math.min(h, radius);
    const ySafeEnd = Math.max(ySafeStart, h - radius);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      if (y >= ySafeStart && y < ySafeEnd) {
        for (let x = 0; x < w; x++) {
          let acc = 0;
          for (let k = -radius; k <= radius; k++) {
            acc += src[(y + k) * w + x] * kernel[k + radius];
          }
          dst[row + x] = acc;
        }
      } else {
        for (let x = 0; x < w; x++) {
          let acc = 0;
          for (let k = -radius; k <= radius; k++) {
            const sy = y + k < 0 ? 0 : y + k >= h ? h - 1 : y + k;
            acc += src[sy * w + x] * kernel[k + radius];
          }
          dst[row + x] = acc;
        }
      }
    }
  }
  return dst;
}

function gaussianBlur(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  return gaussianBlur1D(gaussianBlur1D(src, w, h, radius, true), w, h, radius, false);
}

// Active-pixel accelerated Zhang-Suen skeletonization (10x faster on 640x640 grids)
function skeletonizeFull(grid: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(grid);
  let activeCount = 0;
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      if (out[row + x]) activeCount++;
    }
  }
  if (activeCount === 0) return out;

  const active = new Int32Array(activeCount);
  let ptr = 0;
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (out[idx]) active[ptr++] = idx;
    }
  }

  const toClear = new Int32Array(activeCount);
  let changed = true;
  let iter = 0;

  while (changed && iter < 50 && activeCount > 0) {
    changed = false;
    iter++;
    for (let step = 0; step < 2; step++) {
      let clearCount = 0;
      for (let a = 0; a < activeCount; a++) {
        const idx = active[a];
        if (out[idx] === 0) continue;

        const p2 = out[idx - w];
        const p3 = out[idx - w + 1];
        const p4 = out[idx + 1];
        const p5 = out[idx + w + 1];
        const p6 = out[idx + w];
        const p7 = out[idx + w - 1];
        const p8 = out[idx - 1];
        const p9 = out[idx - w - 1];

        const neighbors = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
        if (neighbors < 2 || neighbors > 6) continue;

        let transitions = 0;
        if (p2 === 0 && p3 === 1) transitions++;
        if (p3 === 0 && p4 === 1) transitions++;
        if (p4 === 0 && p5 === 1) transitions++;
        if (p5 === 0 && p6 === 1) transitions++;
        if (p6 === 0 && p7 === 1) transitions++;
        if (p7 === 0 && p8 === 1) transitions++;
        if (p8 === 0 && p9 === 1) transitions++;
        if (p9 === 0 && p2 === 1) transitions++;
        if (transitions !== 1) continue;

        if (step === 0) {
          if (p2 * p4 * p6 === 0 && p4 * p6 * p8 === 0) {
            toClear[clearCount++] = idx;
          }
        } else {
          if (p2 * p4 * p8 === 0 && p2 * p6 * p8 === 0) {
            toClear[clearCount++] = idx;
          }
        }
      }

      if (clearCount > 0) {
        changed = true;
        for (let c = 0; c < clearCount; c++) {
          out[toClear[c]] = 0;
        }
      }
    }

    if (changed) {
      let nextCount = 0;
      for (let a = 0; a < activeCount; a++) {
        const idx = active[a];
        if (out[idx]) active[nextCount++] = idx;
      }
      activeCount = nextCount;
    }
  }

  return out;
}

const DIR_DX = new Int8Array([1, 1, 0, -1, -1, -1, 0, 1]);
const DIR_DY = new Int8Array([0, 1, 1, 1, 0, -1, -1, -1]);
const INV_SQRT2 = Math.SQRT1_2;
const DIR_UX = new Float32Array([1, INV_SQRT2, 0, -INV_SQRT2, -1, -INV_SQRT2, 0, INV_SQRT2]);
const DIR_UY = new Float32Array([0, INV_SQRT2, 1, INV_SQRT2, 0, -INV_SQRT2, -1, -INV_SQRT2]);

// Bitmask-accelerated edge graph tracer: zero per-pixel array allocations
function traceSkeletonGraph(
  skel: Uint8Array,
  w: number,
  h: number,
  offsetX: number,
  offsetY: number,
  drawW: number,
  drawH: number,
  epsilon: number
): Stroke[] {
  const dirOffsets = new Int32Array([1, w + 1, w, w - 1, -1, -w - 1, -w, -w + 1]);
  const usedEdge = new Uint8Array(w * h);
  const scaleX = drawW / Math.max(1, w - 1);
  const scaleY = drawH / Math.max(1, h - 1);

  const activeIndices: number[] = [];
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (skel[idx] === 1) activeIndices.push(idx);
    }
  }

  const rawStrokes: Stroke[] = [];

  const getAvailMask = (idx: number): number => {
    const used = usedEdge[idx];
    let mask = 0;
    for (let d = 0; d < 8; d++) {
      if ((used & (1 << d)) === 0 && skel[idx + dirOffsets[d]] === 1) {
        mask |= 1 << d;
      }
    }
    return mask;
  };

  const firstBitDir = (mask: number): number => {
    for (let d = 0; d < 8; d++) {
      if ((mask & (1 << d)) !== 0) return d;
    }
    return 0;
  };

  const walkFrom = (startIdx: number, startX: number, startY: number, firstDir: number) => {
    const pts: NormPoint[] = [[offsetX + startX * scaleX, offsetY + startY * scaleY]];
    let curIdx = startIdx;
    let cx = startX;
    let cy = startY;
    let prevUx = DIR_UX[firstDir];
    let prevUy = DIR_UY[firstDir];

    const firstNextIdx = curIdx + dirOffsets[firstDir];
    usedEdge[curIdx] |= 1 << firstDir;
    usedEdge[firstNextIdx] |= 1 << ((firstDir + 4) & 7);
    curIdx = firstNextIdx;
    cx += DIR_DX[firstDir];
    cy += DIR_DY[firstDir];
    pts.push([offsetX + cx * scaleX, offsetY + cy * scaleY]);

    while (true) {
      const x = curIdx % w;
      const y = (curIdx / w) | 0;
      if (x <= 0 || x >= w - 1 || y <= 0 || y >= h - 1) break;

      const availMask = getAvailMask(curIdx);
      if (availMask === 0) break;

      let bestDir = -1;
      if ((availMask & (availMask - 1)) === 0) {
        bestDir = firstBitDir(availMask);
      } else {
        let bestDot = -Infinity;
        for (let d = 0; d < 8; d++) {
          if ((availMask & (1 << d)) === 0) continue;
          const dot = DIR_UX[d] * prevUx + DIR_UY[d] * prevUy;
          if (dot > bestDot) {
            bestDot = dot;
            bestDir = d;
          }
        }
      }

      const nextIdx = curIdx + dirOffsets[bestDir];
      usedEdge[curIdx] |= 1 << bestDir;
      usedEdge[nextIdx] |= 1 << ((bestDir + 4) & 7);
      curIdx = nextIdx;
      cx += DIR_DX[bestDir];
      cy += DIR_DY[bestDir];
      prevUx = DIR_UX[bestDir];
      prevUy = DIR_UY[bestDir];
      pts.push([offsetX + cx * scaleX, offsetY + cy * scaleY]);

      if (curIdx === startIdx) break;
    }

    if (pts.length >= 2) {
      const smoothed = smoothStrokePreserveCorners(pts);
      const simplified = douglasPeucker(smoothed, epsilon);
      if (simplified.length >= 2) {
        rawStrokes.push(simplified);
      }
    }
  };

  // Pass 1: Trace starting from endpoints (deg=1) and junctions (deg>=3)
  for (let a = 0; a < activeIndices.length; a++) {
    const idx = activeIndices[a];
    let deg = 0;
    for (let d = 0; d < 8; d++) {
      if (skel[idx + dirOffsets[d]] === 1) deg++;
    }
    if (deg === 1 || deg >= 3) {
      const sx = idx % w;
      const sy = (idx / w) | 0;
      while (true) {
        const mask = getAvailMask(idx);
        if (mask === 0) break;
        walkFrom(idx, sx, sy, firstBitDir(mask));
      }
    }
  }

  // Pass 2: Trace remaining closed loops (circles, eyes, rings)
  for (let a = 0; a < activeIndices.length; a++) {
    const idx = activeIndices[a];
    const sx = idx % w;
    const sy = (idx / w) | 0;
    while (true) {
      const mask = getAvailMask(idx);
      if (mask === 0) break;
      walkFrom(idx, sx, sy, firstBitDir(mask));
    }
  }

  // Pass 3: Preserve tiny isolated ink dots (pupils, stars, i-dots)
  for (let a = 0; a < activeIndices.length; a++) {
    const idx = activeIndices[a];
    let hasNeighbor = false;
    for (let d = 0; d < 8; d++) {
      if (skel[idx + dirOffsets[d]] === 1) {
        hasNeighbor = true;
        break;
      }
    }
    if (!hasNeighbor) {
      const px = offsetX + (idx % w) * scaleX;
      const py = offsetY + ((idx / w) | 0) * scaleY;
      rawStrokes.push([
        [px, py],
        [Math.min(1, px + 0.0022), py],
      ]);
    }
  }

  return rawStrokes;
}

function buildHatchStrokes(
  luma: Float32Array,
  w: number,
  h: number,
  darkCutoff: number,
  spacing: number,
  offsetX: number,
  offsetY: number,
  drawW: number,
  drawH: number
): Stroke[] {
  const strokes: Stroke[] = [];
  for (let y = 2; y < h - 2; y += spacing) {
    let runStart = -1;
    for (let x = 2; x < w - 2; x++) {
      if (luma[y * w + x] < darkCutoff) {
        if (runStart === -1) runStart = x;
      } else if (runStart !== -1) {
        if (x - runStart >= 3) {
          strokes.push([
            [offsetX + (runStart / (w - 1)) * drawW, offsetY + (y / (h - 1)) * drawH],
            [offsetX + ((x - 1) / (w - 1)) * drawW, offsetY + (y / (h - 1)) * drawH],
          ]);
        }
        runStart = -1;
      }
    }
    if (runStart !== -1 && w - 2 - runStart >= 3) {
      strokes.push([
        [offsetX + (runStart / (w - 1)) * drawW, offsetY + (y / (h - 1)) * drawH],
        [offsetX + ((w - 3) / (w - 1)) * drawW, offsetY + (y / (h - 1)) * drawH],
      ]);
    }
  }
  return strokes;
}

function isLikelyLineArt(luma: Float32Array, w: number, h: number): boolean {
  let lightCount = 0;
  let midCount = 0;
  let darkCount = 0;
  const total = w * h;
  for (let i = 0; i < total; i++) {
    const v = luma[i];
    if (v > 195) lightCount++;
    else if (v < 120) darkCount++;
    else midCount++;
  }
  return lightCount / total > 0.32 && darkCount / total > 0.002 && midCount / total < 0.52;
}

/**
 * Pure worker-safe vectorization running directly on RGBA byte buffer (no DOM needed).
 */
export function vectorizeRgbaBuffer(
  imgData: Uint8ClampedArray,
  w: number,
  h: number,
  options: VectorizeOptions
): VectorizeResult {
  const total = w * h;
  const rawLuma = new Float32Array(total);
  let minLum = 255;
  let maxLum = 0;
  for (let i = 0; i < total; i++) {
    const base = i * 4;
    const r = imgData[base];
    const g = imgData[base + 1];
    const b = imgData[base + 2];
    const a = imgData[base + 3] / 255;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) * a + 255 * (1 - a);
    rawLuma[i] = lum;
    if (lum < minLum) minLum = lum;
    if (lum > maxLum) maxLum = lum;
  }

  const luma = new Float32Array(total);
  const invSpan = 255 / Math.max(25, maxLum - minLum);
  if (options.invert) {
    for (let i = 0; i < total; i++) {
      luma[i] = 255 - (rawLuma[i] - minLum) * invSpan;
    }
  } else {
    for (let i = 0; i < total; i++) {
      luma[i] = (rawLuma[i] - minLum) * invSpan;
    }
  }

  const pad = 0.04;
  const availW = 1 - pad * 2;
  const availH = 1 - pad * 2;
  const imgAspect = w / h;
  let drawW = availW;
  let drawH = availW / imgAspect;
  if (drawH > availH) {
    drawH = availH;
    drawW = availH * imgAspect;
  }
  const offsetX = (1 - drawW) / 2;
  const offsetY = (1 - drawH) / 2;

  const binaryInk = new Uint8Array(total);
  const useDirectInk = options.mode !== 'photo-xdog' && isLikelyLineArt(luma, w, h);

  if (useDirectInk) {
    const localMean = boxBlurIntegral(luma, w, h, 9);
    const globalCutoff = Math.max(45, Math.min(242, options.threshold));
    const localDrop = Math.max(5, (255 - options.threshold) * 0.2);

    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = row + x;
        const px = luma[idx];
        if (px < globalCutoff || localMean[idx] - px > localDrop) {
          binaryInk[idx] = 1;
        }
      }
    }
  } else {
    const blurSmall = gaussianBlur(luma, w, h, 1);
    const blurLarge = gaussianBlur(luma, w, h, 3);
    const sensitivity = Math.max(1.2, (255 - options.threshold) * 0.115);
    const sobelCutoff = Math.max(18, (255 - options.threshold) * 0.65) * 2.2;

    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = row + x;
        if (blurLarge[idx] - blurSmall[idx] > sensitivity) {
          binaryInk[idx] = 1;
        } else {
          const gx =
            -blurSmall[idx - w - 1] +
            blurSmall[idx - w + 1] -
            2 * blurSmall[idx - 1] +
            2 * blurSmall[idx + 1] -
            blurSmall[idx + w - 1] +
            blurSmall[idx + w + 1];
          const gy =
            -blurSmall[idx - w - 1] -
            2 * blurSmall[idx - w] -
            blurSmall[idx - w + 1] +
            blurSmall[idx + w - 1] +
            2 * blurSmall[idx + w] +
            blurSmall[idx + w + 1];
          if (Math.abs(gx) + Math.abs(gy) > sobelCutoff) {
            binaryInk[idx] = 1;
          }
        }
      }
    }
  }

  const skeleton = skeletonizeFull(binaryInk, w, h);

  const epsilon = Math.max(0.00055, 0.0021 - options.detail * 0.00029);
  let collected = traceSkeletonGraph(
    skeleton,
    w,
    h,
    offsetX,
    offsetY,
    drawW,
    drawH,
    epsilon
  );

  if (options.mode === 'sketch-hatch') {
    const hatchSpacing = Math.max(3, 9 - options.detail);
    const darkCutoff = Math.min(108, options.threshold * 0.56);
    const hatches = buildHatchStrokes(
      luma,
      w,
      h,
      darkCutoff,
      hatchSpacing,
      offsetX,
      offsetY,
      drawW,
      drawH
    );
    collected = collected.concat(hatches);
  }

  collected = collected.filter((s) => s.length >= 2 && strokeLength(s) >= 0.0014);
  // Spatial-grid accelerated branch chaining (O(N))
  collected = chainAlignedStrokes(collected, 0.0055);

  // Prune down to maxStrokes BEFORE ordering so nearest-neighbor runs once on final strokes
  if (collected.length > options.maxStrokes) {
    const indexed = collected.map((s) => ({ s, len: strokeLength(s) }));
    indexed.sort((a, b) => b.len - a.len);
    collected = indexed.slice(0, options.maxStrokes).map((item) => item.s);
  }

  const ordered = orderStrokesNearest(collected);
  const res = summarizeStrokes(ordered);
  if (options.multiColor) {
    res.colors = assignStrokeColorsFromRgba(
      ordered,
      imgData,
      w,
      h,
      offsetX,
      offsetY,
      drawW,
      drawH
    );
  }
  return res;
}

const GAME_PALETTE_RGB: Array<{ hex: string; r: number; g: number; b: number }> = [
  { hex: '#0F172A', r: 22, g: 26, b: 38 },
  { hex: '#DC2626', r: 215, g: 45, b: 45 },
  { hex: '#2563EB', r: 42, g: 98, b: 225 },
  { hex: '#16A34A', r: 30, g: 160, b: 74 },
  { hex: '#D97706', r: 218, g: 125, b: 18 },
  { hex: '#7C3AED', r: 124, g: 58, b: 225 },
  { hex: '#0891B2', r: 18, g: 148, b: 178 },
  { hex: '#DB2777', r: 218, g: 44, b: 122 },
];

export function assignStrokeColorsFromRgba(
  strokes: Stroke[],
  imgData: Uint8ClampedArray,
  w: number,
  h: number,
  offsetX = 0.04,
  offsetY = 0.04,
  drawW = 0.92,
  drawH = 0.92
): string[] {
  const safeW = Math.max(0.01, drawW);
  const safeH = Math.max(0.01, drawH);
  return strokes.map((s) => {
    if (s.length === 0) return '#0F172A';
    const samples = s.length >= 3 ? [s[0], s[s.length >> 1], s[s.length - 1]] : [s[0], s[s.length - 1]];
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;

    for (const pt of samples) {
      const u = Math.max(0, Math.min(1, (pt[0] - offsetX) / safeW));
      const v = Math.max(0, Math.min(1, (pt[1] - offsetY) / safeH));
      const px = Math.max(0, Math.min(w - 1, Math.round(u * (w - 1))));
      const py = Math.max(0, Math.min(h - 1, Math.round(v * (h - 1))));
      const idx = (py * w + px) * 4;
      rSum += imgData[idx];
      gSum += imgData[idx + 1];
      bSum += imgData[idx + 2];
      count++;
    }

    const r = rSum / Math.max(1, count);
    const g = gSum / Math.max(1, count);
    const b = bSum / Math.max(1, count);

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    if (sat < 26) {
      return '#0F172A';
    }

    let bestHex = '#0F172A';
    let bestDist = Infinity;
    for (let i = 1; i < GAME_PALETTE_RGB.length; i++) {
      const p = GAME_PALETTE_RGB[i];
      const dr = r - p.r;
      const dg = g - p.g;
      const db = b - p.b;
      const d = dr * dr + dg * dg + db * db;
      if (d < bestDist) {
        bestDist = d;
        bestHex = p.hex;
      }
    }
    return bestHex;
  });
}

function cleanBackgroundBorderFlood(data: Uint8ClampedArray, w: number, h: number) {
  const total = w * h;
  const corners = [0, w - 1, (h - 1) * w, total - 1];
  let br = 0;
  let bg = 0;
  let bb = 0;
  for (const idx of corners) {
    br += data[idx * 4];
    bg += data[idx * 4 + 1];
    bb += data[idx * 4 + 2];
  }
  br /= 4;
  bg /= 4;
  bb /= 4;

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  const maxDistSq = 54 * 54;

  const tryPush = (idx: number) => {
    if (visited[idx]) return;
    const base = idx * 4;
    const dr = data[base] - br;
    const dg = data[base + 1] - bg;
    const db = data[base + 2] - bb;
    if (dr * dr + dg * dg + db * db <= maxDistSq) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    tryPush(x);
    tryPush((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    tryPush(y * w);
    tryPush(y * w + w - 1);
  }

  while (head < tail) {
    const idx = queue[head++];
    const base = idx * 4;
    data[base] = 255;
    data[base + 1] = 255;
    data[base + 2] = 255;
    data[base + 3] = 255;

    const x = idx % w;
    const y = (idx / w) | 0;
    if (x > 0) tryPush(idx - 1);
    if (x < w - 1) tryPush(idx + 1);
    if (y > 0) tryPush(idx - w);
    if (y < h - 1) tryPush(idx + w);
  }
}

function applyContrastStretchRgba(data: Uint8ClampedArray) {
  const len = data.length;
  for (let i = 0; i < len; i += 4) {
    for (let c = 0; c < 3; c++) {
      const v = (data[i + c] - 128) * 1.38 + 128;
      data[i + c] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
  }
}

export function extractResizedRgba(
  sourceCanvas: HTMLCanvasElement,
  detail: number
): { data: Uint8ClampedArray; width: number; height: number } | null {
  const maxDim = DETAIL_RESOLUTION_MAP[Math.max(0, Math.min(4, detail - 1))];
  const scale = Math.min(
    maxDim / Math.max(1, sourceCanvas.width),
    maxDim / Math.max(1, sourceCanvas.height)
  );
  const w = Math.max(64, Math.round(sourceCanvas.width * scale));
  const h = Math.max(64, Math.round(sourceCanvas.height * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sourceCanvas, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  return { data: imgData.data, width: w, height: h };
}

export function extractImageElementRgba(
  img: HTMLImageElement,
  detail: number,
  prep?: ImagePrepOptions
): { data: Uint8ClampedArray; width: number; height: number } | null {
  const rawNatW = img.naturalWidth || img.width || 400;
  const rawNatH = img.naturalHeight || img.height || 400;
  const rotated = prep && prep.enabled && (prep.rotateDeg === 90 || prep.rotateDeg === 270);
  const natW = rotated ? rawNatH : rawNatW;
  const natH = rotated ? rawNatW : rawNatH;

  const maxDim = DETAIL_RESOLUTION_MAP[Math.max(0, Math.min(4, detail - 1))];
  const scale = Math.min(maxDim / Math.max(1, natW), maxDim / Math.max(1, natH));
  const w = Math.max(64, Math.round(natW * scale));
  const h = Math.max(64, Math.round(natH * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (prep && prep.enabled) {
    const zoom = Math.max(1, Math.min(2.5, prep.cropZoom || 1));
    ctx.save();
    ctx.translate(w / 2, h / 2);
    if (prep.rotateDeg) {
      ctx.rotate((prep.rotateDeg * Math.PI) / 180);
    }
    ctx.scale((prep.flipH ? -1 : 1) * zoom, (prep.flipV ? -1 : 1) * zoom);
    const drawW = rotated ? h : w;
    const drawH = rotated ? w : h;
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  } else {
    ctx.drawImage(img, 0, 0, w, h);
  }

  const imgData = ctx.getImageData(0, 0, w, h);
  if (prep && prep.enabled) {
    if (prep.removeBg) {
      cleanBackgroundBorderFlood(imgData.data, w, h);
    }
    if (prep.contrastBoost) {
      applyContrastStretchRgba(imgData.data);
    }
  }
  return { data: imgData.data, width: w, height: h };
}

/**
 * Automatically determines the clearest mode, threshold, detail, invert, and stroke budget
 * for any sketch or photo based on its luminance distribution and ink density.
 */
export function autoTuneVectorizeOptions(
  imgData: Uint8ClampedArray,
  w: number,
  h: number
): VectorizeOptions {
  const total = Math.max(1, w * h);
  let lightCount = 0;
  let midCount = 0;
  let darkCount = 0;
  let minLum = 255;
  let maxLum = 0;

  for (let i = 0; i < total; i++) {
    const r = imgData[i * 4];
    const g = imgData[i * 4 + 1];
    const b = imgData[i * 4 + 2];
    const a = imgData[i * 4 + 3] / 255;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) * a + 255 * (1 - a);
    if (lum < minLum) minLum = lum;
    if (lum > maxLum) maxLum = lum;
  }

  const span = Math.max(25, maxLum - minLum);
  for (let i = 0; i < total; i++) {
    const r = imgData[i * 4];
    const g = imgData[i * 4 + 1];
    const b = imgData[i * 4 + 2];
    const a = imgData[i * 4 + 3] / 255;
    const raw = (0.299 * r + 0.587 * g + 0.114 * b) * a + 255 * (1 - a);
    const norm = ((raw - minLum) / span) * 255;
    if (norm > 195) lightCount++;
    else if (norm < 115) darkCount++;
    else midCount++;
  }

  const lightRatio = lightCount / total;
  const darkRatio = darkCount / total;
  const midRatio = midCount / total;

  // Dark background with bright strokes -> auto-invert for clean tracing
  if (darkRatio > 0.58 && lightRatio > 0.015 && midRatio < 0.34) {
    return {
      mode: 'line-art',
      threshold: 176,
      detail: 5,
      invert: true,
      maxStrokes: 2200,
    };
  }

  // Light-background line art or ink sketch
  if (lightRatio > 0.34 && midRatio < 0.52) {
    if (darkRatio > 0.15) {
      // Very dense engraving / cross-hatched artwork: keep threshold crisp to prevent blobs
      return {
        mode: 'line-art',
        threshold: 152,
        detail: 5,
        invert: false,
        maxStrokes: 2600,
      };
    }
    if (darkRatio < 0.055) {
      // Ultra-thin linework / technical blueprints: lift threshold so thin lines stay solid
      return {
        mode: 'line-art',
        threshold: 196,
        detail: 5,
        invert: false,
        maxStrokes: 1900,
      };
    }
    return {
      mode: 'line-art',
      threshold: 176,
      detail: 5,
      invert: false,
      maxStrokes: 2200,
    };
  }

  // Full-tone photograph or shaded portrait
  return {
    mode: 'photo-xdog',
    threshold: 172,
    detail: 5,
    invert: false,
    maxStrokes: 2400,
  };
}

export function autoTuneImageElement(img: HTMLImageElement): VectorizeOptions {
  const natW = img.naturalWidth || img.width || 300;
  const natH = img.naturalHeight || img.height || 300;
  const scale = Math.min(220 / Math.max(1, natW), 220 / Math.max(1, natH));
  const w = Math.max(48, Math.round(natW * scale));
  const h = Math.max(48, Math.round(natH * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d');
  if (!ctx) {
    return {
      mode: 'line-art',
      threshold: 176,
      detail: 5,
      invert: false,
      maxStrokes: 2200,
    };
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  return autoTuneVectorizeOptions(imgData.data, w, h);
}

export function vectorizeCanvasSource(
  sourceCanvas: HTMLCanvasElement,
  options: VectorizeOptions
): VectorizeResult {
  const buf = extractResizedRgba(sourceCanvas, options.detail);
  if (!buf) return { strokes: [], totalPoints: 0, estimatedSeconds: 0 };
  return vectorizeRgbaBuffer(buf.data, buf.width, buf.height, options);
}

export function vectorizeImageElement(
  img: HTMLImageElement,
  options: VectorizeOptions,
  prep?: ImagePrepOptions
): VectorizeResult {
  const buf = extractImageElementRgba(img, options.detail, prep);
  if (!buf) return { strokes: [], totalPoints: 0, estimatedSeconds: 0 };
  return vectorizeRgbaBuffer(buf.data, buf.width, buf.height, options);
}

export function vectorizeTextToStrokes(
  text: string,
  options: { bold: boolean; fontFamily: 'sans' | 'serif' | 'mono'; filled: boolean; detail: number }
): VectorizeResult {
  const clean = text.trim();
  if (!clean) return { strokes: [], totalPoints: 0, estimatedSeconds: 0 };

  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { strokes: [], totalPoints: 0, estimatedSeconds: 0 };

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const lines = clean.split('\n').slice(0, 4);
  const longest = Math.max(...lines.map((l) => l.length), 1);
  const fontSize = Math.max(42, Math.min(130, Math.floor(520 / Math.max(3, longest * 0.65))));
  const family =
    options.fontFamily === 'serif'
      ? 'Georgia, serif'
      : options.fontFamily === 'mono'
        ? '"JetBrains Mono", monospace'
        : '"Plus Jakarta Sans", "Noto Sans Arabic", sans-serif';

  ctx.font = `${options.bold ? '700' : '500'} ${fontSize}px ${family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lineHeight = fontSize * 1.25;
  const startY = canvas.height / 2 - ((lines.length - 1) * lineHeight) / 2;

  lines.forEach((line, idx) => {
    const y = startY + idx * lineHeight;
    if (options.filled) {
      ctx.fillStyle = '#000000';
      ctx.fillText(line, canvas.width / 2, y, canvas.width - 40);
    } else {
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 4;
      ctx.strokeText(line, canvas.width / 2, y, canvas.width - 40);
    }
  });

  return vectorizeCanvasSource(canvas, {
    mode: options.filled ? 'sketch-hatch' : 'line-art',
    threshold: 185,
    detail: options.detail,
    invert: false,
    maxStrokes: 1000,
  });
}

export function strokeLength(stroke: Stroke): number {
  let len = 0;
  for (let i = 1; i < stroke.length; i++) {
    len += Math.hypot(stroke[i][0] - stroke[i - 1][0], stroke[i][1] - stroke[i - 1][1]);
  }
  return len;
}

export function summarizeStrokes(strokes: Stroke[], speedFactor = 1): VectorizeResult {
  let totalPoints = 0;
  let totalLen = 0;
  for (const s of strokes) {
    totalPoints += s.length;
    totalLen += strokeLength(s);
  }
  const estimatedSeconds = Math.max(
    1,
    Math.round(((totalLen * 0.9 + strokes.length * 0.022) / Math.max(0.4, speedFactor)) * 10) / 10
  );
  return { strokes, totalPoints, estimatedSeconds };
}
