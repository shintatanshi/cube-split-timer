import { describe, expect, it } from "vitest";
import { DEFAULT_FACE_COLOR_MAP } from "../src/lib/defaultFaceColors";
import { generateScramble } from "../src/lib/scramble";
import {
  applyAlgorithm,
  createCubeStateFromStickerColors,
  createSolvedCubeState,
  cubeStateToStickerColorGrid,
  type CubeStickerColorGrid,
} from "../src/analyzer/cubeState";

// 色パレットの入力: 色の枚数やピースの組み合わせが正しくても、実際のキューブでは作れない形
// （エッジ1つだけの裏返し・コーナー1つだけのねじれ・2つだけの入れ替え）は弾く。

const solved = createSolvedCubeState(DEFAULT_FACE_COLOR_MAP);

function gridFor(scramble: string): CubeStickerColorGrid {
  return cubeStateToStickerColorGrid(applyAlgorithm(solved, scramble.split(" ")));
}

function copy(grid: CubeStickerColorGrid): CubeStickerColorGrid {
  return Object.fromEntries(Object.entries(grid).map(([face, colors]) => [face, [...colors]])) as CubeStickerColorGrid;
}

// 展開図の番号（0〜8）: U は奥→手前、側面は上→下・左→右。UF エッジ = U7 と F1、UR エッジ = U5 と R1、
// UFR コーナー = U8・F2・R0。
const SCRAMBLE = "D2 F2 U' B2 R2 U F2 L2 U' R2 U2 F' L' D B' R F2 D' L U'";

describe("色パレットの入力で、実際に作れない形を弾く", () => {
  it("そろった状態と、ランダムな100個のスクランブルは通る", () => {
    expect(createCubeStateFromStickerColors(cubeStateToStickerColorGrid(solved), DEFAULT_FACE_COLOR_MAP).errors).toEqual([]);

    for (let index = 0; index < 100; index += 1) {
      const scramble = generateScramble(25);
      const result = createCubeStateFromStickerColors(gridFor(scramble), DEFAULT_FACE_COLOR_MAP);
      expect(result.errors, scramble).toEqual([]);
      expect(result.state).not.toBeNull();
    }
  });

  it("エッジ1つだけの裏返しを弾く", () => {
    const grid = copy(gridFor(SCRAMBLE));
    [grid.U[7], grid.F[1]] = [grid.F[1], grid.U[7]];
    const result = createCubeStateFromStickerColors(grid, DEFAULT_FACE_COLOR_MAP);
    expect(result.state).toBeNull();
    expect(result.errors.join()).toContain("エッジが1つだけ裏返し");
  });

  it("コーナー1つだけのねじれを弾く", () => {
    const grid = copy(gridFor(SCRAMBLE));
    [grid.U[8], grid.F[2], grid.R[0]] = [grid.R[0], grid.U[8], grid.F[2]];
    const result = createCubeStateFromStickerColors(grid, DEFAULT_FACE_COLOR_MAP);
    expect(result.state).toBeNull();
    expect(result.errors.join()).toContain("コーナーが1つだけねじれ");
  });

  it("2つのエッジだけの入れ替えを弾く", () => {
    const grid = copy(gridFor(SCRAMBLE));
    [grid.U[7], grid.U[5]] = [grid.U[5], grid.U[7]];
    [grid.F[1], grid.R[1]] = [grid.R[1], grid.F[1]];
    const result = createCubeStateFromStickerColors(grid, DEFAULT_FACE_COLOR_MAP);
    expect(result.state).toBeNull();
    expect(result.errors.join()).toContain("2つのピースだけが入れ替わって");
  });

  it("エッジ2つの裏返しと、2組の入れ替えは実際に作れるので通る", () => {
    const flipped = copy(gridFor(SCRAMBLE));
    [flipped.U[7], flipped.F[1]] = [flipped.F[1], flipped.U[7]];
    [flipped.U[5], flipped.R[1]] = [flipped.R[1], flipped.U[5]];
    expect(createCubeStateFromStickerColors(flipped, DEFAULT_FACE_COLOR_MAP).errors).toEqual([]);

    const swapped = copy(gridFor(SCRAMBLE));
    [swapped.U[7], swapped.U[5]] = [swapped.U[5], swapped.U[7]];
    [swapped.F[1], swapped.R[1]] = [swapped.R[1], swapped.F[1]];
    [swapped.U[8], swapped.U[6]] = [swapped.U[6], swapped.U[8]];
    [swapped.F[2], swapped.L[2]] = [swapped.L[2], swapped.F[2]];
    [swapped.R[0], swapped.F[0]] = [swapped.F[0], swapped.R[0]];
    const result = createCubeStateFromStickerColors(swapped, DEFAULT_FACE_COLOR_MAP);
    expect(result.errors.join()).not.toContain("2つのピースだけが入れ替わって");
  });
});
