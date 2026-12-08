package com.weplay.autodraw;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.content.Context;
import android.graphics.Path;
import android.graphics.Point;
import android.graphics.Rect;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Display;
import android.view.WindowManager;
import android.view.WindowMetrics;
import android.view.accessibility.AccessibilityEvent;
import java.lang.ref.WeakReference;
import java.util.List;

public class AutoDrawAccessibilityService extends AccessibilityService {
    public interface StatusListener {
        void onProgressChanged(boolean drawing, boolean paused, int current, int total);
    }

    private static WeakReference<AutoDrawAccessibilityService> instanceRef = new WeakReference<>(null);
    private static WeakReference<StatusListener> listenerRef = new WeakReference<>(null);

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private List<List<AutoDrawStore.PointFNorm>> activeStrokes;
    private int strokeCursor = 0;
    private int pointCursor = 0;
    private float drawOriginX = 0f;
    private float drawOriginY = 0f;
    private float drawSize = 600f;
    private volatile long runToken = 0L;
    private volatile boolean isFingerDown = false;
    private float lastTouchX = 0f;
    private float lastTouchY = 0f;
    private long lastNotifyMs = 0L;
    private double timerPxPerMs = 0.0;
    private long timerDelayMs = -1L;

    public static void setStatusListener(StatusListener listener) {
        listenerRef = new WeakReference<>(listener);
    }

    public static boolean isServiceConnected() {
        return instanceRef.get() != null;
    }

    public static boolean startAutoDraw(Context ctx) {
        AutoDrawAccessibilityService svc = instanceRef.get();
        if (svc == null) return false;
        svc.beginDrawing(ctx.getApplicationContext());
        return true;
    }

    public static void togglePause() {
        AutoDrawAccessibilityService svc = instanceRef.get();
        if (svc == null || !AutoDrawStore.isDrawing) return;
        AutoDrawStore.isPaused = !AutoDrawStore.isPaused;
        svc.notifyListener(true);
        if (!AutoDrawStore.isPaused) {
            svc.dispatchNextSegment(svc.runToken);
        }
    }

    public static void stopAutoDraw() {
        AutoDrawAccessibilityService svc = instanceRef.get();
        if (svc != null) {
            svc.haltDrawing();
        } else {
            AutoDrawStore.isDrawing = false;
            AutoDrawStore.isPaused = false;
            AutoDrawStore.currentStrokeIndex = 0;
        }
    }

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        instanceRef = new WeakReference<>(this);
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        // Only gesture injection is used.
    }

    @Override
    public void onInterrupt() {
        haltDrawing();
    }

    @Override
    public void onDestroy() {
        haltDrawing();
        instanceRef.clear();
        super.onDestroy();
    }

    private void beginDrawing(Context ctx) {
        List<List<AutoDrawStore.PointFNorm>> loaded = AutoDrawStore.loadStrokes(ctx);
        if (loaded.isEmpty()) {
            AutoDrawStore.isDrawing = false;
            AutoDrawStore.isPaused = false;
            AutoDrawStore.currentStrokeIndex = 0;
            AutoDrawStore.totalStrokeCount = 0;
            notifyListener(true);
            return;
        }

        mainHandler.removeCallbacksAndMessages(null);
        Point screen = getRealScreenSize(ctx);
        AutoDrawStore.BoxBounds bounds = AutoDrawStore.getBounds(ctx);
        float margin = 8f;
        float boxLeft = bounds.left * screen.x + margin;
        float boxTop = bounds.top * screen.y + margin;
        float boxWidth = Math.max(40f, bounds.width * screen.x - margin * 2f);
        float boxHeight = Math.max(40f, bounds.height * screen.y - margin * 2f);

        drawSize = Math.min(boxWidth, boxHeight);
        drawOriginX = boxLeft + (boxWidth - drawSize) / 2f;
        drawOriginY = boxTop + (boxHeight - drawSize) / 2f;

        runToken++;
        activeStrokes = loaded;
        strokeCursor = 0;
        pointCursor = 0;
        isFingerDown = false;

        int timerSec = AutoDrawStore.getRoundTimerSec(ctx);
        if (timerSec > 0) {
            double totalPx = 0.0;
            for (List<AutoDrawStore.PointFNorm> st : loaded) {
                for (int i = 1; i < st.size(); i++) {
                    float dx = (st.get(i).x - st.get(i - 1).x) * drawSize;
                    float dy = (st.get(i).y - st.get(i - 1).y) * drawSize;
                    totalPx += Math.hypot(dx, dy);
                }
            }
            long budgetMs = Math.max(4000L, timerSec * 920L - loaded.size() * 6L);
            timerPxPerMs = Math.max(1.2, totalPx / Math.max(1.0, (double) budgetMs));
            timerDelayMs = loaded.size() > 600 ? 4L : 8L;
        } else {
            timerPxPerMs = 0.0;
            timerDelayMs = -1L;
        }

        AutoDrawStore.isDrawing = true;
        AutoDrawStore.isPaused = false;
        AutoDrawStore.currentStrokeIndex = 0;
        AutoDrawStore.totalStrokeCount = loaded.size();
        notifyListener(true);

        final long token = runToken;
        mainHandler.postDelayed(() -> dispatchNextSegment(token), 120);
    }

    private void haltDrawing() {
        runToken++;
        mainHandler.removeCallbacksAndMessages(null);
        activeStrokes = null;
        strokeCursor = 0;
        pointCursor = 0;
        AutoDrawStore.isDrawing = false;
        AutoDrawStore.isPaused = false;
        AutoDrawStore.currentStrokeIndex = 0;

        // Immediately release held finger if a multi-chunk continuation gesture was active
        if (isFingerDown && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            isFingerDown = false;
            try {
                Path liftPath = new Path();
                liftPath.moveTo(lastTouchX, lastTouchY);
                liftPath.lineTo(lastTouchX, lastTouchY);
                GestureDescription.StrokeDescription liftStroke =
                    new GestureDescription.StrokeDescription(liftPath, 0, 1L, false);
                GestureDescription liftGesture = new GestureDescription.Builder()
                    .addStroke(liftStroke)
                    .build();
                dispatchGesture(liftGesture, null, null);
            } catch (Exception ignored) {
            }
        } else {
            isFingerDown = false;
        }

        notifyListener(true);
    }

    private void dispatchNextSegment(final long token) {
        if (token != runToken || !AutoDrawStore.isDrawing || AutoDrawStore.isPaused) return;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) {
            haltDrawing();
            return;
        }
        if (activeStrokes == null || strokeCursor >= activeStrokes.size()) {
            isFingerDown = false;
            AutoDrawStore.isDrawing = false;
            AutoDrawStore.isPaused = false;
            AutoDrawStore.currentStrokeIndex = AutoDrawStore.totalStrokeCount;
            notifyListener(true);
            return;
        }

        List<AutoDrawStore.PointFNorm> stroke = activeStrokes.get(strokeCursor);
        if (stroke.size() < 2 || pointCursor >= stroke.size() - 1) {
            strokeCursor++;
            pointCursor = 0;
            isFingerDown = false;
            AutoDrawStore.currentStrokeIndex = Math.min(strokeCursor, AutoDrawStore.totalStrokeCount);
            notifyListener(false);
            mainHandler.postDelayed(() -> dispatchNextSegment(token), getBetweenStrokesDelayMs());
            return;
        }

        // Smaller chunk size ensures Stop commands take effect nearly instantaneously (<140ms)
        int maxPointsPerChunk = 22;
        int endIdx = Math.min(stroke.size() - 1, pointCursor + maxPointsPerChunk);
        boolean willContinue = endIdx < stroke.size() - 1;

        Path path = new Path();
        AutoDrawStore.PointFNorm p0 = stroke.get(pointCursor);
        float startX = mapX(p0.x);
        float startY = mapY(p0.y);
        path.moveTo(startX, startY);

        double pixelDistance = 0.0;
        float prevX = startX;
        float prevY = startY;
        int movedPoints = 0;

        for (int i = pointCursor + 1; i <= endIdx; i++) {
            AutoDrawStore.PointFNorm pi = stroke.get(i);
            float nx = mapX(pi.x);
            float ny = mapY(pi.y);
            float segDist = (float) Math.hypot(nx - prevX, ny - prevY);
            if (segDist >= 1.2f) {
                if (movedPoints == 0) {
                    path.lineTo(nx, ny);
                } else {
                    float midX = (prevX + nx) * 0.5f;
                    float midY = (prevY + ny) * 0.5f;
                    path.quadTo(prevX, prevY, midX, midY);
                }
                pixelDistance += segDist;
                prevX = nx;
                prevY = ny;
                movedPoints++;
            }
        }
        if (movedPoints == 0) {
            float dotX = Math.min(drawOriginX + drawSize, startX + 2.5f);
            float dotY = Math.min(drawOriginY + drawSize, startY + 0.5f);
            path.lineTo(dotX, dotY);
            prevX = dotX;
            prevY = dotY;
            pixelDistance = 2.6;
        } else if (movedPoints > 1) {
            path.lineTo(prevX, prevY);
        }

        lastTouchX = prevX;
        lastTouchY = prevY;
        isFingerDown = willContinue;

        long durationMs = computeDurationMs(pixelDistance, movedPoints);
        GestureDescription.StrokeDescription strokeDesc =
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new GestureDescription.StrokeDescription(path, 0, durationMs, willContinue)
                : new GestureDescription.StrokeDescription(path, 0, durationMs);

        GestureDescription gesture = new GestureDescription.Builder()
            .addStroke(strokeDesc)
            .build();

        pointCursor = endIdx;
        if (!willContinue) {
            strokeCursor++;
            pointCursor = 0;
        }

        boolean dispatched = dispatchGesture(gesture, new GestureResultCallback() {
            @Override
            public void onCompleted(GestureDescription gestureDescription) {
                if (token != runToken || !AutoDrawStore.isDrawing) return;
                boolean finished = !willContinue && strokeCursor >= AutoDrawStore.totalStrokeCount;
                AutoDrawStore.currentStrokeIndex = Math.min(strokeCursor, AutoDrawStore.totalStrokeCount);
                notifyListener(finished);
                if (willContinue) {
                    mainHandler.post(() -> dispatchNextSegment(token));
                } else {
                    long delay = getBetweenStrokesDelayMs();
                    if (delay <= 0L) {
                        mainHandler.post(() -> dispatchNextSegment(token));
                    } else {
                        mainHandler.postDelayed(() -> dispatchNextSegment(token), delay);
                    }
                }
            }

            @Override
            public void onCancelled(GestureDescription gestureDescription) {
                isFingerDown = false;
                if (token != runToken || !AutoDrawStore.isDrawing) return;
                mainHandler.postDelayed(() -> dispatchNextSegment(token), 45L);
            }
        }, mainHandler);

        if (!dispatched) {
            isFingerDown = false;
            if (token == runToken && AutoDrawStore.isDrawing) {
                mainHandler.postDelayed(() -> dispatchNextSegment(token), 60L);
            }
        }
    }

    private float mapX(float normX) {
        return Math.max(drawOriginX, Math.min(drawOriginX + drawSize, drawOriginX + normX * drawSize));
    }

    private float mapY(float normY) {
        return Math.max(drawOriginY, Math.min(drawOriginY + drawSize, drawOriginY + normY * drawSize));
    }

    private long computeDurationMs(double pxDistance, int segments) {
        if (timerPxPerMs > 0.0) {
            long computed = Math.round(pxDistance / timerPxPerMs) + segments;
            return Math.max(14L, Math.min(180L, computed));
        }
        int speedMode = AutoDrawStore.getSpeedMode(this);
        double pxPerMs = speedMode == 2 ? 2.8 : (speedMode == 1 ? 1.65 : 0.95);
        long minMs = speedMode == 2 ? 22L : (speedMode == 1 ? 34L : 60L);
        long maxMs = speedMode == 2 ? 150L : (speedMode == 1 ? 180L : 240L);
        long computed = Math.round(pxDistance / pxPerMs) + segments * 2L;
        return Math.max(minMs, Math.min(maxMs, computed));
    }

    private long getBetweenStrokesDelayMs() {
        if (timerDelayMs >= 0L) {
            return timerDelayMs;
        }
        int speedMode = AutoDrawStore.getSpeedMode(this);
        if (speedMode == 2) return 8L;
        if (speedMode == 1) return 16L;
        return 36L;
    }

    private void notifyListener(boolean force) {
        long now = SystemClock.uptimeMillis();
        if (!force && now - lastNotifyMs < 150L) {
            return;
        }
        lastNotifyMs = now;
        StatusListener l = listenerRef.get();
        if (l != null) {
            mainHandler.post(() -> l.onProgressChanged(
                AutoDrawStore.isDrawing,
                AutoDrawStore.isPaused,
                AutoDrawStore.currentStrokeIndex,
                AutoDrawStore.totalStrokeCount
            ));
        }
    }

    @SuppressWarnings("deprecation")
    private static Point getRealScreenSize(Context ctx) {
        WindowManager wm = (WindowManager) ctx.getSystemService(Context.WINDOW_SERVICE);
        Point pt = new Point(1080, 2400);
        if (wm == null) return pt;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowMetrics metrics = wm.getCurrentWindowMetrics();
            Rect b = metrics.getBounds();
            pt.x = b.width();
            pt.y = b.height();
        } else {
            Display display = wm.getDefaultDisplay();
            if (display != null) {
                display.getRealSize(pt);
            }
        }
        return pt;
    }
}
