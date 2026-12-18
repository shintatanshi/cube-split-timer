import { describe, expect, it } from "vitest";
import { generateScramble } from "../src/lib/scramble";

const AXIS_BY_FACE: Record<string, "ud" | "rl" | "fb"> = {
  U: "ud",
  D: "ud",
  R: "rl",
  L: "rl",
  F: "fb",
  B: "fb",
};

describe("generateScramble", () => {
  it("generates 20 moves by default", () => {
    const moves = generateScramble().split(" ");
    expect(moves).toHaveLength(20);
  });

  it("respects custom scramble lengths including 0", () => {
    expect(generateScramble(0)).toBe("");
    expect(generateScramble(1).split(" ")).toHaveLength(1);
    expect(generateScramble(25).split(" ")).toHaveLength(25);
  });

  it("outputs only valid 3x3 face and suffix notation", () => {
    const moves = generateScramble(20).split(" ");
    for (const move of moves) {
      expect(move).toMatch(/^[UDRLFB](?:'|2)?$/);
    }
  });

  it("never repeats the same face consecutively across 1,000 scrambles", () => {
    for (let i = 0; i < 1000; i += 1) {
      const moves = generateScramble().split(" ");
      expect(moves).toHaveLength(20);
      for (let j = 1; j < moves.length; j += 1) {
        expect(moves[j][0]).not.toBe(moves[j - 1][0]);
      }
    }
  });

  it("never places consecutive moves on the same axis across 1,000 scrambles", () => {
    for (let i = 0; i < 1000; i += 1) {
      const moves = generateScramble().split(" ");
      for (let j = 1; j < moves.length; j += 1) {
        const prevAxis = AXIS_BY_FACE[moves[j - 1][0]];
        const currAxis = AXIS_BY_FACE[moves[j][0]];
        expect(currAxis).toBeDefined();
        expect(currAxis).not.toBe(prevAxis);
      }
    }
  });
});
