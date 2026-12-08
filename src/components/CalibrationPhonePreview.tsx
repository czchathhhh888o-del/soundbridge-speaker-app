import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  GripHorizontal,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Square,
  Upload,
  X,
} from 'lucide-react';
import type { Stroke } from '../lib/strokeVectorizer';
import type { FloatingScale } from './FeatureToolboxPanel';
import { COPY } from '../lib/i18n';
import { BrandMark } from './BrandMark';

interface CalibrationPhonePreviewProps {
  strokes: Stroke[];
  strokeColors?: string[];
  multiColorEnabled: boolean;
  roundTimerSec: number;
  isPlaying: boolean;
  isPaused: boolean;
  progressStroke: number;
  progressPointRatio: number;
  penColor: string;
  speedMode: number;
  hudScale: FloatingScale;
  onChangeHudScale: (scale: FloatingScale) => void;
  hudOpacity: number;
  hudCompact: boolean;
  onChangeHudCompact: (compact: boolean) => void;
  onCycleSpeed: () => void;
  onPlayPause: () => void;
  onStop: () => void;
}

function drawSmoothStrokePath(
  ctx: CanvasRenderingContext2D,
  s: Stroke,
  size: number,
  maxPoints?: number,
  interpPoint?: [number, number] | null
) {
  const limit = maxPoints !== undefined ? Math.min(s.length, maxPoints) : s.length;
  if (limit < 1) return;

  ctx.beginPath();
  ctx.moveTo(s[0][0] * size, s[0][1] * size);

  if (limit === 2 && !interpPoint) {
    ctx.lineTo(s[1][0] * size, s[1][1] * size);
  } else {
    for (let i = 1; i < limit - 1; i++) {
      const cx = s[i][0] * size;
      const cy = s[i][1] * size;
      const nx = s[i + 1][0] * size;
      const ny = s[i + 1][1] * size;
      ctx.quadraticCurveTo(cx, cy, (cx + nx) * 0.5, (cy + ny) * 0.5);
    }
    if (limit >= 2) {
      const last = s[limit - 1];
      ctx.lineTo(last[0] * size, last[1] * size);
    }
    if (interpPoint) {
      ctx.lineTo(interpPoint[0] * size, interpPoint[1] * size);
    }
  }
  ctx.stroke();
}

export const CalibrationPhonePreview: React.FC<CalibrationPhonePreviewProps> = ({
  strokes,
  strokeColors,
  multiColorEnabled,
  roundTimerSec,
  isPlaying,
  isPaused,
  progressStroke,
  progressPointRatio,
  penColor,
  speedMode,
  hudScale,
  onChangeHudScale,
  hudOpacity,
  hudCompact,
  onChangeHudCompact,
  onCycleSpeed,
  onPlayPause,
  onStop,
}) => {
  const t = COPY;
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const [customBgUrl, setCustomBgUrl] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ghostBufferRef = useRef<HTMLCanvasElement | null>(null);
  const completedBufferRef = useRef<HTMLCanvasElement | null>(null);
  const drawnCountRef = useRef<number>(0);

  // Adjustable floating Start/Stop on-screen widget state (movable anywhere over canvas)
  const [hudPos, setHudPos] = useState<{ x: number; y: number }>({ x: 14, y: 14 });
  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const handleUploadScreenshot = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setCustomBgUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
  };

  // Pre-render ghost guide canvas only when strokes change
  useEffect(() => {
    const size = 720;
    if (!ghostBufferRef.current) {
      ghostBufferRef.current = document.createElement('canvas');
      ghostBufferRef.current.width = size;
      ghostBufferRef.current.height = size;
    }
    if (!completedBufferRef.current) {
      completedBufferRef.current = document.createElement('canvas');
      completedBufferRef.current.width = size;
      completedBufferRef.current.height = size;
    }

    const gCtx = ghostBufferRef.current.getContext('2d');
    if (gCtx) {
      gCtx.clearRect(0, 0, size, size);
      gCtx.strokeStyle = 'rgba(100, 116, 139, 0.2)';
      gCtx.lineWidth = 1.4;
      gCtx.lineCap = 'round';
      gCtx.lineJoin = 'round';
      gCtx.setLineDash([4, 4]);
      for (let i = 0; i < strokes.length; i++) {
        if (strokes[i].length >= 2) {
          drawSmoothStrokePath(gCtx, strokes[i], size);
        }
      }
      gCtx.setLineDash([]);
    }

    const cCtx = completedBufferRef.current.getContext('2d');
    if (cCtx) {
      cCtx.clearRect(0, 0, size, size);
    }
    drawnCountRef.current = 0;
  }, [strokes]);

  useEffect(() => {
    const buf = completedBufferRef.current;
    if (!buf) return;
    const cCtx = buf.getContext('2d');
    if (cCtx) {
      cCtx.clearRect(0, 0, buf.width, buf.height);
    }
    drawnCountRef.current = 0;
  }, [penColor, isPlaying, multiColorEnabled, strokeColors]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ghostBuf = ghostBufferRef.current;
    const compBuf = completedBufferRef.current;
    if (!canvas || !ghostBuf || !compBuf) return;

    const ctx = canvas.getContext('2d');
    const cCtx = compBuf.getContext('2d');
    if (!ctx || !cCtx) return;

    const size = canvas.width;
    const targetLimit = isPlaying ? Math.min(strokes.length, progressStroke) : strokes.length;

    if (targetLimit < drawnCountRef.current) {
      cCtx.clearRect(0, 0, size, size);
      drawnCountRef.current = 0;
    }

    if (targetLimit > drawnCountRef.current) {
      cCtx.lineWidth = 2.1;
      cCtx.lineCap = 'round';
      cCtx.lineJoin = 'round';
      for (let i = drawnCountRef.current; i < targetLimit; i++) {
        if (strokes[i].length >= 2) {
          cCtx.strokeStyle =
            multiColorEnabled && strokeColors?.[i] ? strokeColors[i] : penColor;
          drawSmoothStrokePath(cCtx, strokes[i], size);
        }
      }
      drawnCountRef.current = targetLimit;
    }

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(ghostBuf, 0, 0, size, size);
    ctx.drawImage(compBuf, 0, 0, size, size);

    if (isPlaying && progressStroke < strokes.length) {
      const cur = strokes[progressStroke];
      if (cur && cur.length >= 2) {
        const totalSegs = cur.length - 1;
        const exactSeg = Math.max(0, Math.min(totalSegs, progressPointRatio * totalSegs));
        const fullPts = Math.floor(exactSeg);
        const frac = exactSeg - fullPts;
        let activePt: [number, number];
        let interp: [number, number] | null = null;

        if (fullPts < totalSegs) {
          const a = cur[fullPts];
          const b = cur[fullPts + 1];
          interp = [a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac];
          activePt = interp;
        } else {
          activePt = cur[cur.length - 1];
        }

        const activeStrokeColor =
          multiColorEnabled && strokeColors?.[progressStroke]
            ? strokeColors[progressStroke]
            : penColor;

        ctx.strokeStyle = activeStrokeColor;
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        drawSmoothStrokePath(ctx, cur, size, fullPts + 1, interp);

        ctx.beginPath();
        ctx.arc(activePt[0] * size, activePt[1] * size, 8, 0, Math.PI * 2);
        ctx.fillStyle = activeStrokeColor === '#0F172A' ? '#2563EB' : activeStrokeColor;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
      }
    }
  }, [
    strokes,
    strokeColors,
    multiColorEnabled,
    isPlaying,
    progressStroke,
    progressPointRatio,
    penColor,
  ]);

  const handleHudPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button[data-no-drag="true"]')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      moved: false,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: hudPos.x,
      origY: hudPos.y,
    };
  };

  const handleHudPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragStateRef.current;
    const stage = stageRef.current;
    if (!d || !d.active || !stage) return;

    const dx = e.clientX - d.startClientX;
    const dy = e.clientY - d.startClientY;
    if (Math.hypot(dx, dy) > 4) {
      d.moved = true;
    }

    const maxX = Math.max(8, stage.clientWidth - e.currentTarget.offsetWidth - 8);
    const maxY = Math.max(8, stage.clientHeight - e.currentTarget.offsetHeight - 8);
    setHudPos({
      x: Math.max(8, Math.min(maxX, d.origX + dx)),
      y: Math.max(8, Math.min(maxY, d.origY + dy)),
    });
  };

  const handleHudPointerUp = () => {
    if (dragStateRef.current) {
      dragStateRef.current.active = false;
    }
  };

  const handleFloatingIconAction = () => {
    if (dragStateRef.current?.moved) return;
    if (isPlaying) {
      onStop();
    } else {
      onPlayPause();
    }
  };

  const speedLabel = speedMode === 2 ? t.speedFast : speedMode === 1 ? t.speedMed : t.speedSlow;
  const badgeScaleClass =
    hudScale === 'sm' ? 'scale-90' : hudScale === 'lg' ? 'scale-110' : 'scale-100';
  const progressPct =
    strokes.length > 0 ? Math.round((Math.min(progressStroke, strokes.length) / strokes.length) * 100) : 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900">{t.previewTitle}</h2>
            {roundTimerSec > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-[#2563EB] text-[11px] font-semibold">
                <Clock className="w-3 h-3" />
                <span>{roundTimerSec}s Sync</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">{t.previewHint}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={bgInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadScreenshot}
            className="hidden"
          />
          {customBgUrl ? (
            <button
              type="button"
              onClick={() => {
                URL.revokeObjectURL(customBgUrl);
                setCustomBgUrl(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t.clearBg}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => bgInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{t.testBg}</span>
            </button>
          )}
        </div>
      </div>

      {/* Hardware-accelerated 60fps Canvas + Movable On-Screen Start/Stop Widget */}
      <div
        ref={stageRef}
        className="relative w-full aspect-square rounded-xl border border-slate-300 bg-white overflow-hidden select-none"
      >
        {/* Subtle Drafting Corner Crosshairs */}
        <span className="pointer-events-none absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-[#2563EB]/60" />
        <span className="pointer-events-none absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-[#2563EB]/60" />
        <span className="pointer-events-none absolute bottom-2 left-2 w-3 h-3 border-b-2 border-l-2 border-[#2563EB]/60" />
        <span className="pointer-events-none absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-[#2563EB]/60" />

        {customBgUrl && (
          <img
            src={customBgUrl}
            alt="Custom canvas backdrop"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-contain opacity-30 pointer-events-none"
          />
        )}

        <canvas
          ref={canvasRef}
          width={720}
          height={720}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />

        {/* Adjustable On-Screen Floating Start/Stop Controller (Draggable Anywhere) */}
        <div
          onPointerDown={handleHudPointerDown}
          onPointerMove={handleHudPointerMove}
          onPointerUp={handleHudPointerUp}
          style={{
            transform: `translate3d(${hudPos.x}px, ${hudPos.y}px, 0)`,
            opacity: Math.max(0.4, Math.min(1, hudOpacity / 100)),
          }}
          className={`absolute top-0 left-0 z-10 origin-top-left transition-transform duration-75 touch-none cursor-grab active:cursor-grabbing ${badgeScaleClass}`}
        >
          {hudCompact ? (
            <div className="flex items-center gap-1 rounded-xl bg-[#0F172A]/95 border border-slate-700 p-1 shadow-lg">
              <button
                type="button"
                onClick={handleFloatingIconAction}
                disabled={strokes.length === 0}
                title={isPlaying ? 'Stop Drawing Immediately' : 'Start Drawing'}
                className={`flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-lg text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                  isPlaying
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                }`}
              >
                <BrandMark className="w-5 h-5 shrink-0" />
                {isPlaying ? (
                  <>
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop {progressPct}%</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 fill-current" />
                    <span>Start</span>
                  </>
                )}
              </button>
              <button
                type="button"
                data-no-drag="true"
                onClick={() => onChangeHudCompact(false)}
                title="Expand floating toolbar"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5 rounded-xl bg-[#0F172A]/95 border border-slate-700 p-2 shadow-lg min-w-[208px]">
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                <div className="flex items-center gap-1.5 font-semibold text-white">
                  <GripHorizontal className="w-3.5 h-3.5 text-slate-400" />
                  <BrandMark className="w-4 h-4" />
                  <span>{isPlaying ? `CZ ${progressPct}%` : 'CZ Control'}</span>
                </div>
                <div className="flex items-center gap-1">
                  {(['sm', 'md', 'lg'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      data-no-drag="true"
                      onClick={() => onChangeHudScale(sz)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase cursor-pointer ${
                        hudScale === sz
                          ? 'bg-[#2563EB] text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                  <button
                    type="button"
                    data-no-drag="true"
                    onClick={() => onChangeHudCompact(true)}
                    title="Collapse to icon"
                    className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <Minimize2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-no-drag="true"
                  onClick={onPlayPause}
                  disabled={strokes.length === 0}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  {isPlaying && !isPaused ? (
                    <>
                      <Pause className="w-3 h-3" />
                      <span>{t.ctaPause}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current" />
                      <span>{isPlaying && isPaused ? t.ctaResume : 'Start'}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  data-no-drag="true"
                  onClick={onStop}
                  disabled={!isPlaying}
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Preview Playback Controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPlayPause}
          disabled={strokes.length === 0}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg bg-[#0F172A] hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
        >
          {isPlaying && !isPaused ? (
            <>
              <Pause className="w-3.5 h-3.5" />
              <span>{t.ctaPause}</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              <span>{t.testPreview}</span>
            </>
          )}
        </button>
        <button
          type="button"
          onClick={onStop}
          disabled={!isPlaying}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
        >
          <Square className="w-3.5 h-3.5 fill-current" />
          <span>{t.ctaStop}</span>
        </button>
        <button
          type="button"
          onClick={onCycleSpeed}
          className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap shrink-0"
        >
          {roundTimerSec > 0 ? `${roundTimerSec}s` : speedLabel}
        </button>
      </div>
    </div>
  );
};
