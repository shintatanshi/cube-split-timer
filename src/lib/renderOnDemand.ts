export const DEFAULT_IDLE_FLOAT_MS = 4000;
export const FLOAT_SETTLE_DURATION_MS = 400;

export interface FloatMotionOptions {
  floatPeriodMs: number;
  floatAmplitude: number;
  idleFloatMs?: number;
  animationStart?: number;
  reducedMotion?: boolean;
}

export interface RenderOnDemandOptions {
  draw: (now: number, floatY: number) => void;
  floatPeriodMs: number;
  floatAmplitude: number;
  idleFloatMs?: number;
}

export interface RenderOnDemandController {
  requestRender: () => void;
  dispose: () => void;
}

declare global {
  interface Window {
    __cubeRenderCount?: number;
  }
}

/**
 * Returns whether the idle float/settle animation loop should schedule another frame.
 */
export function shouldContinue(
  now: number,
  lastActivityAt: number | null,
  opts: Pick<FloatMotionOptions, "idleFloatMs" | "reducedMotion">,
): boolean {
  if (opts.reducedMotion || lastActivityAt === null) {
    return false;
  }

  const idleFloatMs = Math.max(0, opts.idleFloatMs ?? DEFAULT_IDLE_FLOAT_MS);
  const idleElapsed = Math.max(0, now - lastActivityAt);
  return idleElapsed < idleFloatMs + FLOAT_SETTLE_DURATION_MS;
}

/**
 * Computes the vertical float offset, smoothly settling to 0 after idleFloatMs.
 */
export function computeFloatY(
  now: number,
  lastActivityAt: number | null,
  opts: FloatMotionOptions,
): number {
  if (opts.reducedMotion || lastActivityAt === null) {
    return 0;
  }

  const idleFloatMs = Math.max(0, opts.idleFloatMs ?? DEFAULT_IDLE_FLOAT_MS);
  const idleElapsed = Math.max(0, now - lastActivityAt);

  if (idleElapsed >= idleFloatMs + FLOAT_SETTLE_DURATION_MS) {
    return 0;
  }

  const phaseElapsed = Math.max(0, now - (opts.animationStart ?? 0));
  const baseFloatY = Math.sin(phaseElapsed / opts.floatPeriodMs) * opts.floatAmplitude;

  if (baseFloatY === 0) {
    return 0;
  }

  if (idleElapsed <= idleFloatMs) {
    return baseFloatY;
  }

  const settleProgress = (idleElapsed - idleFloatMs) / FLOAT_SETTLE_DURATION_MS;
  const settled = baseFloatY * (1 - settleProgress);
  return settled === 0 ? 0 : settled;
}

/**
 * Schedules 3D cube rendering only when requested, idling to sleep after idleFloatMs.
 */
export function createRenderOnDemand(
  options: RenderOnDemandOptions,
): RenderOnDemandController {
  const { draw, floatPeriodMs, floatAmplitude, idleFloatMs = DEFAULT_IDLE_FLOAT_MS } = options;

  let disposed = false;
  let pendingFrameId: number | null = null;
  let animationStart: number | null = null;
  let lastActivityAt: number | null = null;
  let hasPendingActivity = false;

  const reducedMotionQuery =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;

  const isReducedMotion = () => Boolean(reducedMotionQuery?.matches);
  const isDocumentHidden = () => typeof document !== "undefined" && document.hidden;

  const cancelPendingFrame = () => {
    if (pendingFrameId !== null && typeof globalThis.cancelAnimationFrame === "function") {
      globalThis.cancelAnimationFrame(pendingFrameId);
    }
    pendingFrameId = null;
  };

  const scheduleFrame = () => {
    if (
      disposed ||
      pendingFrameId !== null ||
      isDocumentHidden() ||
      typeof globalThis.requestAnimationFrame !== "function"
    ) {
      return;
    }

    pendingFrameId = globalThis.requestAnimationFrame(tick);
  };

  const tick = (now: number) => {
    pendingFrameId = null;

    if (disposed || isDocumentHidden()) {
      return;
    }

    if (animationStart === null) {
      animationStart = now;
    }

    if (hasPendingActivity) {
      lastActivityAt = now;
      hasPendingActivity = false;
    }

    const reducedMotion = isReducedMotion();
    const floatY = computeFloatY(now, lastActivityAt, {
      floatPeriodMs,
      floatAmplitude,
      idleFloatMs,
      animationStart,
      reducedMotion,
    });

    draw(now, floatY);

    if (import.meta.env.DEV && typeof window !== "undefined") {
      window.__cubeRenderCount = (window.__cubeRenderCount ?? 0) + 1;
    }

    if (
      !disposed &&
      !isDocumentHidden() &&
      pendingFrameId === null &&
      shouldContinue(now, lastActivityAt, { idleFloatMs, reducedMotion })
    ) {
      scheduleFrame();
    }
  };

  const requestRender = () => {
    if (disposed) {
      return;
    }

    hasPendingActivity = true;
    scheduleFrame();
  };

  const handleVisibilityChange = () => {
    if (disposed || typeof document === "undefined") {
      return;
    }

    if (document.hidden) {
      cancelPendingFrame();
      return;
    }

    requestRender();
  };

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }

  return {
    requestRender,
    dispose: () => {
      if (disposed) {
        return;
      }

      disposed = true;
      cancelPendingFrame();

      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
    },
  };
}
