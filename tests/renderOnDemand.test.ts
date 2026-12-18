import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computeFloatY,
  createRenderOnDemand,
  DEFAULT_IDLE_FLOAT_MS,
  FLOAT_SETTLE_DURATION_MS,
  shouldContinue,
} from "../src/lib/renderOnDemand";

describe("computeFloatY / shouldContinue", () => {
  const opts = {
    floatPeriodMs: 1000,
    floatAmplitude: 0.03,
    idleFloatMs: DEFAULT_IDLE_FLOAT_MS,
    animationStart: 0,
  };

  it("returns 0 and stops when there has been no activity", () => {
    expect(computeFloatY(500, null, opts)).toBe(0);
    expect(shouldContinue(500, null, opts)).toBe(false);
  });

  it("floats according to sine wave while within idleFloatMs", () => {
    const now = 1570;
    const lastActivityAt = 1000;
    const expected = Math.sin(now / opts.floatPeriodMs) * opts.floatAmplitude;

    expect(shouldContinue(now, lastActivityAt, opts)).toBe(true);
    expect(computeFloatY(now, lastActivityAt, opts)).toBeCloseTo(expected, 8);
  });

  it("smoothly damps floatY to 0 over 400ms after idleFloatMs and then stops", () => {
    const lastActivityAt = 1000;
    const settleStart = lastActivityAt + DEFAULT_IDLE_FLOAT_MS;
    const settleHalf = settleStart + FLOAT_SETTLE_DURATION_MS / 2;
    const settleEnd = settleStart + FLOAT_SETTLE_DURATION_MS;

    const baseAtHalf = Math.sin(settleHalf / opts.floatPeriodMs) * opts.floatAmplitude;
    expect(shouldContinue(settleHalf, lastActivityAt, opts)).toBe(true);
    expect(computeFloatY(settleHalf, lastActivityAt, opts)).toBeCloseTo(baseAtHalf * 0.5, 8);

    expect(shouldContinue(settleEnd, lastActivityAt, opts)).toBe(false);
    expect(computeFloatY(settleEnd, lastActivityAt, opts)).toBe(0);
    expect(shouldContinue(settleEnd + 1000, lastActivityAt, opts)).toBe(false);
    expect(computeFloatY(settleEnd + 1000, lastActivityAt, opts)).toBe(0);
  });

  it("always returns 0 and stops immediately under reduced motion", () => {
    const reducedOpts = { ...opts, reducedMotion: true };

    expect(shouldContinue(1500, 1000, reducedOpts)).toBe(false);
    expect(computeFloatY(1500, 1000, reducedOpts)).toBe(0);
  });
});

describe("createRenderOnDemand", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function setupRafMock() {
    let nextId = 1;
    const callbacks = new Map<number, FrameRequestCallback>();

    const rafMock = vi.fn((cb: FrameRequestCallback) => {
      const id = nextId++;
      callbacks.set(id, cb);
      return id;
    });
    const cafMock = vi.fn((id: number) => {
      callbacks.delete(id);
    });

    vi.stubGlobal("requestAnimationFrame", rafMock);
    vi.stubGlobal("cancelAnimationFrame", cafMock);

    const flushNextFrame = (now: number) => {
      const first = callbacks.entries().next();
      if (first.done) {
        return false;
      }
      const [id, cb] = first.value;
      callbacks.delete(id);
      cb(now);
      return true;
    };

    return { rafMock, cafMock, callbacks, flushNextFrame };
  }

  it("draws only once per frame even when requestRender is called multiple times", () => {
    const { rafMock, flushNextFrame } = setupRafMock();
    const draw = vi.fn();

    const controller = createRenderOnDemand({
      draw,
      floatPeriodMs: 980,
      floatAmplitude: 0.03,
    });

    controller.requestRender();
    controller.requestRender();

    expect(rafMock).toHaveBeenCalledTimes(1);
    expect(draw).not.toHaveBeenCalled();

    flushNextFrame(100);
    expect(draw).toHaveBeenCalledTimes(1);

    controller.dispose();
  });

  it("stops scheduling frames after idleFloatMs + 400ms settle", () => {
    const { callbacks, flushNextFrame } = setupRafMock();
    const draw = vi.fn();

    const controller = createRenderOnDemand({
      draw,
      floatPeriodMs: 980,
      floatAmplitude: 0.03,
      idleFloatMs: 4000,
    });

    controller.requestRender();
    expect(flushNextFrame(1000)).toBe(true);
    expect(callbacks.size).toBe(1);

    expect(flushNextFrame(3000)).toBe(true);
    expect(callbacks.size).toBe(1);

    expect(flushNextFrame(5200)).toBe(true);
    expect(callbacks.size).toBe(1);

    expect(flushNextFrame(5400)).toBe(true);
    expect(draw).toHaveBeenLastCalledWith(5400, 0);
    expect(callbacks.size).toBe(0);

    controller.dispose();
  });

  it("draws once with floatY = 0 and does not continue when prefers-reduced-motion is reduce", () => {
    const { callbacks, flushNextFrame } = setupRafMock();
    const draw = vi.fn();

    vi.stubGlobal("window", {
      matchMedia: vi.fn(() => ({ matches: true })),
    });

    const controller = createRenderOnDemand({
      draw,
      floatPeriodMs: 980,
      floatAmplitude: 0.03,
    });

    controller.requestRender();
    expect(flushNextFrame(250)).toBe(true);

    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw).toHaveBeenCalledWith(250, 0);
    expect(callbacks.size).toBe(0);

    controller.dispose();
  });

  it("skips drawing while document.hidden is true and renders once on visibilitychange", () => {
    const { rafMock, cafMock, callbacks, flushNextFrame } = setupRafMock();
    const draw = vi.fn();
    const listeners = new Map<string, Set<() => void>>();

    const mockDocument = {
      hidden: true,
      addEventListener: vi.fn((type: string, listener: () => void) => {
        if (!listeners.has(type)) {
          listeners.set(type, new Set());
        }
        listeners.get(type)?.add(listener);
      }),
      removeEventListener: vi.fn((type: string, listener: () => void) => {
        listeners.get(type)?.delete(listener);
      }),
    };

    vi.stubGlobal("document", mockDocument);

    const controller = createRenderOnDemand({
      draw,
      floatPeriodMs: 980,
      floatAmplitude: 0.03,
    });

    controller.requestRender();
    expect(rafMock).not.toHaveBeenCalled();
    expect(draw).not.toHaveBeenCalled();

    mockDocument.hidden = false;
    listeners.get("visibilitychange")?.forEach((listener) => listener());
    expect(rafMock).toHaveBeenCalledTimes(1);

    expect(flushNextFrame(500)).toBe(true);
    expect(draw).toHaveBeenCalledTimes(1);

    mockDocument.hidden = true;
    listeners.get("visibilitychange")?.forEach((listener) => listener());
    expect(cafMock).toHaveBeenCalledTimes(1);
    expect(callbacks.size).toBe(0);

    controller.dispose();
    expect(mockDocument.removeEventListener).toHaveBeenCalledWith(
      "visibilitychange",
      expect.any(Function),
    );
  });
});
