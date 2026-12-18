import { describe, expect, it } from "vitest";
import { DEFAULT_FACE_COLOR_MAP } from "../src/lib/defaultFaceColors";
import {
  createCubeStateFromStickerColors,
  createSolvedCubeState,
  cubeStateToStickerColorGrid,
  type CubeState,
} from "../src/analyzer/cubeState";
import {
  applyAlgorithmForRecognition,
  applyInverseAlgorithmForRecognition,
  recognizeOll,
  recognizePll,
} from "../src/analyzer/lastLayerRecognition";
import { getLearningCasesByCategory } from "../src/learn/learningData";
import { parseAlgorithm } from "../src/learn/moveNotation";

// Registered algorithms may contain cube rotations (x/y/z) or slice/wide moves (M, Uw). The analyzer
// models centers as fixed, so after such an algorithm the pieces must be turned back; otherwise the
// first two layers look broken and the next step (PLL after OLL) cannot be recognized.

// Whole-cube rotations as turns that move the pieces (x/y/z only change the viewpoint in this engine).
const ROTATIONS: string[][] = [
  [],
  ["Rw", "L'"],
  ["Rw'", "L"],
  ["Rw2", "L2"],
  ["Uw", "D'"],
  ["Uw'", "D"],
  ["Uw2", "D2"],
  ["Fw", "B'"],
  ["Fw'", "B"],
  ["Fw2", "B2"],
];

const solved = createSolvedCubeState(DEFAULT_FACE_COLOR_MAP);

function firstTwoLayersHome(state: CubeState): boolean {
  return state.pieces
    .filter((piece) => !piece.stickers.some((sticker) => sticker.face === "U"))
    .every((piece) => piece.stickers.every((sticker) => sticker.color === state.faceColorMap[sticker.face]));
}

// The case as it appears on a real cube after F2L: apply the inverse algorithm, then turn the cube so
// that the first two layers are home again.
function caseState(algorithm: string): CubeState | null {
  const moves = parseAlgorithm(algorithm).moves;
  const raw = applyInverseAlgorithmForRecognition(solved, moves);
  for (const first of ROTATIONS) {
    for (const second of ROTATIONS) {
      const candidate = applyAlgorithmForRecognition(raw, [...first, ...second]);
      if (firstTwoLayersHome(candidate)) {
        return candidate;
      }
    }
  }
  // The inverse of an algorithm that mixes viewpoint rotations and slice moves (x' z' ... M') cannot be
  // rebuilt this way; that case is covered by the fixed real state below.
  return null;
}

function isSolved(state: CubeState): boolean {
  const grid = cubeStateToStickerColorGrid(state);
  return Object.values(grid).every((face) => new Set(face).size === 1);
}

describe("OLL/PLL の手順の後、キューブの向きが元に戻る", () => {
  const ollCases = getLearningCasesByCategory("oll");
  const pllCases = getLearningCasesByCategory("pll");

  it("実際のスクランブルで止まった OLL（x' z' と M' を含む）の後に、PLL まで進んでそろう", () => {
    // F2L done after "L' F2 U R2 D' L F R2 B U L' D2 F' L B' U' L2 D' F' U2 R' B U2 F2 D2" (white cross).
    // Before the fix the OLL left every piece turned and PLL said the OLL was not done.
    const toColors = (text: string) =>
      [...text].map((letter) => ({ y: "yellow", w: "white", b: "blue", g: "green", r: "red", o: "orange" })[letter]!);
    const built = createCubeStateFromStickerColors(
      {
        U: toColors("yyboyryyg"),
        D: toColors("wwwwwwwww"),
        F: toColors("obybbbbbb"),
        B: toColors("ygogggggg"),
        R: toColors("ryrrrrrrr"),
        L: toColors("bygoooooo"),
      } as never,
      DEFAULT_FACE_COLOR_MAP,
    );
    expect(built.errors).toEqual([]);
    const oll = recognizeOll(built.state!, "white", "D", ollCases);
    expect(oll.ok).toBe(true);
    if (!oll.ok) return;
    expect(oll.recognition.algorithm).toContain("M'");
    expect(firstTwoLayersHome(oll.recognition.stateAfter)).toBe(true);
    expect(new Set(cubeStateToStickerColorGrid(oll.recognition.stateAfter).U)).toEqual(new Set(["yellow"]));
    const pll = recognizePll(oll.recognition.stateAfter, "D", pllCases);
    expect(pll.ok).toBe(true);
    if (!pll.ok) return;
    expect(isSolved(pll.recognition.stateAfter)).toBe(true);
  });

  it.each(ollCases.map((caseItem) => [caseItem.title, caseItem.algorithm] as const))(
    "OLL %s の後も黄色が上・向きが元のまま",
    (_title, algorithm) => {
      const state = caseState(algorithm);
      if (!state) return;
      const result = recognizeOll(state, "white", "D", ollCases);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(firstTwoLayersHome(result.recognition.stateAfter)).toBe(true);
      const grid = cubeStateToStickerColorGrid(result.recognition.stateAfter);
      expect(new Set(grid.U)).toEqual(new Set(["yellow"]));
      expect(recognizePll(result.recognition.stateAfter, "D", pllCases).ok).toBe(true);
    },
  );

  it.each(pllCases.map((caseItem) => [caseItem.title, caseItem.algorithm] as const))(
    "PLL %s の後にそろい、向きが元のまま",
    (_title, algorithm) => {
      const state = caseState(algorithm);
      expect(state).not.toBeNull();
      if (!state) return;
      const result = recognizePll(state, "D", pllCases);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(isSolved(result.recognition.stateAfter)).toBe(true);
    },
  );
});
