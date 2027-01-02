import { describe, expect, it } from "vitest";
import { partOf } from "./text";
import { bookById, inEnglish } from "./books";

describe("a long sūrah in parts", () => {
  const parts = [{ from: 1, to: 7 }, { from: 8, to: 20 }, { from: 21, to: 21 }];
  it("finds the part an āyah is in", () => {
    expect([1, 7, 8, 20, 21, 99].map((a) => partOf(parts, a))).toEqual([0, 0, 1, 1, 2, 2]);
  });
  it("offers English only for the sūrahs that have been written", () => {
    const b = bookById("balaghi")!;
    expect(inEnglish(b, 1)).toBe(true);
    expect(inEnglish(b, 2)).toBe(false);
    expect(inEnglish(bookById("muharrar")!, 2)).toBe(true);
  });
});
