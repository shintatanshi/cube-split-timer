// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import { render, act, fireEvent, cleanup, screen } from "@testing-library/react";
import App from "../src/App";
import type { CfopSplitSolveRecord, SolveMode, SolveRecord } from "../src/types";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
window.scrollTo = (() => {}) as unknown as typeof window.scrollTo;

const SOLVES_STORAGE_KEY = "cubeSplitTimer.solves.v1";
const INSPECTION_STORAGE_KEY = "cubeSplitTimer.inspection.v1";

const spaceDown = () =>
  act(() => {
    fireEvent.keyDown(window, { code: "Space", key: " " });
  });

const spaceUp = () =>
  act(() => {
    fireEvent.keyUp(window, { code: "Space", key: " " });
  });

const escapeDown = () =>
  act(() => {
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
  });

const wait = (ms: number) =>
  act(async () => {
    vi.advanceTimersByTime(ms);
  });

function dispatchPointer(
  target: EventTarget,
  type: "pointerdown" | "pointermove" | "pointerup" | "pointercancel",
  options: {
    isPrimary?: boolean;
    pointerType?: "touch" | "mouse" | "pen";
    pointerId?: number;
    clientX?: number;
    clientY?: number;
    button?: number;
  } = {},
): void {
  const {
    isPrimary = true,
    pointerType = "touch",
    pointerId = 1,
    clientX = 100,
    clientY = 100,
    button = 0,
  } = options;

  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX,
    clientY,
    button,
  });

  Object.defineProperty(event, "isPrimary", { value: isPrimary, configurable: true });
  Object.defineProperty(event, "pointerType", { value: pointerType, configurable: true });
  Object.defineProperty(event, "pointerId", { value: pointerId, configurable: true });

  act(() => {
    fireEvent(target, event);
  });
}

function getStoredSolves(): SolveRecord[] {
  return JSON.parse(localStorage.getItem(SOLVES_STORAGE_KEY) ?? "[]") as SolveRecord[];
}

function getTimerButton(container: HTMLElement): HTMLButtonElement {
  const button = container.querySelector<HTMLButtonElement>("button.timer-button");

  if (!button) {
    throw new Error("計測ボタン (button.timer-button) が見つかりません");
  }

  return button;
}

function getTimerDisplayText(container: HTMLElement): string {
  const display = container.querySelector(".timer-button .timer-time");

  return display?.textContent?.trim() ?? "";
}

function selectTimerMode(mode: SolveMode, label: string): void {
  const selectControl = screen.queryByLabelText("計測モード");

  if (selectControl instanceof HTMLSelectElement) {
    act(() => {
      fireEvent.change(selectControl, { target: { value: mode } });
    });
    return;
  }

  const button = screen.getByRole("button", { name: label });
  act(() => {
    fireEvent.click(button);
  });
}

async function renderTimerApp(options: { inspectionEnabled?: boolean } = {}) {
  if (options.inspectionEnabled) {
    localStorage.setItem(INSPECTION_STORAGE_KEY, "true");
  }

  const view = render(<App />);
  await wait(1000);
  return view;
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "performance",
      "Date",
    ],
  });
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("タイマー画面の現在の挙動", () => {
  test("1. スペースを 400ms 押して離すと準備完了にならず計測が始まらない", async () => {
    const { container } = await renderTimerApp();

    spaceDown();
    expect(getTimerButton(container).classList.contains("timer-button-holding")).toBe(true);
    expect(getTimerButton(container).classList.contains("timer-button-ready")).toBe(false);

    await wait(400);
    expect(getTimerButton(container).classList.contains("timer-button-holding")).toBe(true);
    expect(getTimerButton(container).classList.contains("timer-button-ready")).toBe(false);

    spaceUp();
    await wait(500);

    expect(screen.queryByLabelText("計測中")).toBeNull();
    expect(getTimerButton(container).classList.contains("timer-button-ready")).toBe(false);
    expect(getStoredSolves()).toHaveLength(0);
  });

  test("2. 500ms 以上長押しで ready になり、離して開始、12345ms 後に停止して通常記録が 1 件保存される", async () => {
    const { container } = await renderTimerApp();

    spaceDown();
    expect(getTimerButton(container).classList.contains("timer-button-holding")).toBe(true);

    await wait(500);
    expect(getTimerButton(container).classList.contains("timer-button-ready")).toBe(true);

    spaceUp();
    expect(screen.getByLabelText("計測中")).not.toBeNull();

    await wait(12345);
    spaceDown();
    spaceUp();

    expect(screen.queryByLabelText("計測中")).toBeNull();
    expect(getTimerDisplayText(container)).toBe("12.345");

    const solves = getStoredSolves();
    expect(solves).toHaveLength(1);
    expect(solves[0].totalTime).toBe(12345);
    expect(solves[0].penalty).toBe("none");
    expect(solves[0].mode).toBe("normal");
    expect(solves[0].deletedAt).toBeNull();
  });

  test("3. 止めた直後にもう一度スペースを押しても二重に記録されない", async () => {
    await renderTimerApp();

    spaceDown();
    await wait(500);
    spaceUp();
    await wait(3000);

    spaceDown();
    spaceDown();
    spaceUp();

    await wait(50);
    spaceDown();
    spaceUp();

    expect(screen.queryByLabelText("計測中")).toBeNull();
    const solves = getStoredSolves();
    expect(solves).toHaveLength(1);
    expect(solves[0].totalTime).toBe(3000);
  });

  test("4. 計測中、前の入力から 200ms 未満の押下は無視されて止まらない", async () => {
    await renderTimerApp();

    spaceDown();
    await wait(500);
    spaceUp();
    expect(screen.getByLabelText("計測中")).not.toBeNull();

    await wait(100);
    spaceDown();
    spaceUp();

    expect(screen.getByLabelText("計測中")).not.toBeNull();
    expect(getStoredSolves()).toHaveLength(0);

    await wait(150);
    spaceDown();
    spaceUp();

    expect(screen.queryByLabelText("計測中")).toBeNull();
    const solves = getStoredSolves();
    expect(solves).toHaveLength(1);
    expect(solves[0].totalTime).toBe(250);
  });

  test("5. 長押しの途中で Escape を押すと準備が取り消されて計測が始まらない", async () => {
    const { container } = await renderTimerApp();

    spaceDown();
    await wait(300);
    expect(getTimerButton(container).classList.contains("timer-button-holding")).toBe(true);

    escapeDown();
    expect(getTimerButton(container).classList.contains("timer-button-holding")).toBe(false);
    expect(getTimerButton(container).classList.contains("timer-button-ready")).toBe(false);

    await wait(300);
    expect(getTimerButton(container).classList.contains("timer-button-ready")).toBe(false);

    spaceUp();
    expect(screen.queryByLabelText("計測中")).toBeNull();
    expect(getStoredSolves()).toHaveLength(0);
  });

  test("6a. インスペクション ON: 10 秒後に長押し開始すると penalty は none になる", async () => {
    const { container } = await renderTimerApp({ inspectionEnabled: true });

    spaceDown();
    spaceUp();
    expect(screen.getByLabelText("インスペクション")).not.toBeNull();

    await wait(10000);
    spaceDown();
    await wait(500);
    spaceUp();
    expect(screen.getByLabelText("計測中")).not.toBeNull();

    await wait(5000);
    spaceDown();
    spaceUp();

    expect(getTimerDisplayText(container)).toBe("5.000");
    const solves = getStoredSolves();
    expect(solves).toHaveLength(1);
    expect(solves[0].totalTime).toBe(5000);
    expect(solves[0].penalty).toBe("none");
  });

  test("6b. インスペクション ON: 16 秒後に長押し開始すると penalty は +2 になり末尾に + が表示される", async () => {
    const { container } = await renderTimerApp({ inspectionEnabled: true });

    spaceDown();
    spaceUp();
    expect(screen.getByLabelText("インスペクション")).not.toBeNull();

    await wait(16000);
    spaceDown();
    await wait(500);
    spaceUp();
    expect(screen.getByLabelText("計測中")).not.toBeNull();

    await wait(5000);
    spaceDown();
    spaceUp();

    expect(getTimerDisplayText(container)).toBe("7.000+");
    const solves = getStoredSolves();
    expect(solves).toHaveLength(1);
    expect(solves[0].totalTime).toBe(5000);
    expect(solves[0].penalty).toBe("+2");
  });

  test("6c. インスペクション ON: 18 秒後に長押し開始すると penalty は DNF になり DNF と表示される", async () => {
    const { container } = await renderTimerApp({ inspectionEnabled: true });

    spaceDown();
    spaceUp();
    expect(screen.getByLabelText("インスペクション")).not.toBeNull();

    await wait(18000);
    spaceDown();
    await wait(500);
    spaceUp();
    expect(screen.getByLabelText("計測中")).not.toBeNull();

    await wait(5000);
    spaceDown();
    spaceUp();

    expect(getTimerDisplayText(container)).toBe("DNF");
    const solves = getStoredSolves();
    expect(solves).toHaveLength(1);
    expect(solves[0].totalTime).toBe(5000);
    expect(solves[0].penalty).toBe("DNF");
  });

  test("7. インスペクション中に Escape を押すと取り消され、記録は増えない", async () => {
    const { container } = await renderTimerApp({ inspectionEnabled: true });

    spaceDown();
    spaceUp();
    expect(screen.getByLabelText("インスペクション")).not.toBeNull();

    await wait(3000);
    escapeDown();

    expect(screen.queryByLabelText("インスペクション")).toBeNull();
    expect(screen.queryByLabelText("計測中")).toBeNull();
    expect(getTimerButton(container)).not.toBeNull();
    expect(getStoredSolves()).toHaveLength(0);
  });

  test("8. CFOP Split モードで 4 回押すと各区切り時間どおりに cfop_split の記録が 1 件保存される", async () => {
    await renderTimerApp();

    selectTimerMode("cfop_split", "CFOP Split");

    spaceDown();
    await wait(500);
    spaceUp();
    expect(screen.getByLabelText("計測中")).not.toBeNull();

    // Cross
    await wait(1200);
    spaceDown();
    spaceUp();
    expect(screen.getByLabelText("計測中")).not.toBeNull();

    // F2L
    await wait(3400);
    spaceDown();
    spaceUp();
    expect(screen.getByLabelText("計測中")).not.toBeNull();

    // OLL
    await wait(2100);
    spaceDown();
    spaceUp();
    expect(screen.getByLabelText("計測中")).not.toBeNull();

    // PLL (完了・停止)
    await wait(1800);
    spaceDown();
    spaceUp();

    expect(screen.queryByLabelText("計測中")).toBeNull();

    const solves = getStoredSolves();
    expect(solves).toHaveLength(1);
    const solve = solves[0] as CfopSplitSolveRecord;
    expect(solve.mode).toBe("cfop_split");
    expect(solve.totalTime).toBe(8500);
    expect(solve.crossTime).toBe(1200);
    expect(solve.f2lTime).toBe(3400);
    expect(solve.ollTime).toBe(2100);
    expect(solve.pllTime).toBe(1800);
    expect(solve.penalty).toBe("none");
  });

  test("9. タッチのポインター長押し 600ms で開始し、タップで停止すると記録が 1 件保存される", async () => {
    const { container } = await renderTimerApp();
    const timerButton = getTimerButton(container);

    dispatchPointer(timerButton, "pointerdown", {
      isPrimary: true,
      pointerType: "touch",
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    });

    await wait(600);
    expect(getTimerButton(container).classList.contains("timer-button-ready")).toBe(true);

    dispatchPointer(timerButton, "pointerup", {
      isPrimary: true,
      pointerType: "touch",
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    });

    const runningScreen = screen.getByLabelText("計測中");
    expect(runningScreen).not.toBeNull();

    await wait(2500);
    dispatchPointer(runningScreen, "pointerdown", {
      isPrimary: true,
      pointerType: "touch",
      pointerId: 2,
      clientX: 100,
      clientY: 100,
    });
    dispatchPointer(window, "pointerup", {
      isPrimary: true,
      pointerType: "touch",
      pointerId: 2,
      clientX: 100,
      clientY: 100,
    });

    expect(screen.queryByLabelText("計測中")).toBeNull();
    const solves = getStoredSolves();
    expect(solves).toHaveLength(1);
    expect(solves[0].totalTime).toBe(2500);
    expect(solves[0].mode).toBe("normal");
    expect(solves[0].penalty).toBe("none");
  });

  test("10. pointerDown 後に縦に 20px 動かすとスクロール扱いになり計測が始まらない", async () => {
    const { container } = await renderTimerApp();
    const timerButton = getTimerButton(container);

    dispatchPointer(timerButton, "pointerdown", {
      isPrimary: true,
      pointerType: "touch",
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    });

    await wait(30);
    dispatchPointer(timerButton, "pointermove", {
      isPrimary: true,
      pointerType: "touch",
      pointerId: 1,
      clientX: 100,
      clientY: 120,
    });

    await wait(600);
    expect(getTimerButton(container).classList.contains("timer-button-holding")).toBe(false);
    expect(getTimerButton(container).classList.contains("timer-button-ready")).toBe(false);

    dispatchPointer(timerButton, "pointerup", {
      isPrimary: true,
      pointerType: "touch",
      pointerId: 1,
      clientX: 100,
      clientY: 120,
    });

    expect(screen.queryByLabelText("計測中")).toBeNull();
    expect(getStoredSolves()).toHaveLength(0);
  });

  test("11. 保存しないを押すと soft delete されて一覧から消え、元に戻すで復元される", async () => {
    await renderTimerApp();

    spaceDown();
    await wait(500);
    spaceUp();
    await wait(4567);
    spaceDown();
    spaceUp();

    expect(getStoredSolves()).toHaveLength(1);
    expect(getStoredSolves()[0].deletedAt).toBeNull();
    expect(screen.getByLabelText("最近の履歴").textContent).toContain("4.567");

    const discardButton = screen.getByRole("button", { name: "保存しない" });
    act(() => {
      fireEvent.click(discardButton);
    });

    const deletedSolves = getStoredSolves();
    expect(deletedSolves).toHaveLength(1);
    expect(deletedSolves[0].deletedAt).not.toBeNull();
    expect(screen.getByLabelText("最近の履歴").textContent).toContain("まだ履歴がありません。");
    expect(screen.getByLabelText("最近の履歴").textContent).not.toContain("4.567");

    const undoButton = screen.getByRole("button", { name: "元に戻す" });
    act(() => {
      fireEvent.click(undoButton);
    });

    const restoredSolves = getStoredSolves();
    expect(restoredSolves).toHaveLength(1);
    expect(restoredSolves[0].deletedAt).toBeNull();
    expect(restoredSolves[0].totalTime).toBe(4567);
    expect(screen.getByLabelText("最近の履歴").textContent).toContain("4.567");
    expect(screen.queryByRole("button", { name: "元に戻す" })).toBeNull();
  });
});
