import { describe, expect, it } from "vitest";
import { check, readNumber, sameExpression, checkIntegral, readFormula } from "./check";

describe("numbers", () => {
  it("reads fractions, standard form and typed powers of ten", () => {
    expect(readNumber("1/4")).toBe(0.25);
    expect(readNumber("6.02e23")).toBeCloseTo(6.02e23);
    expect(readNumber("6.02 × 10^23")).toBeCloseTo(6.02e23);
    expect(readNumber("2.5x10^-1")).toBeCloseTo(0.25);
    expect(readNumber("−3")).toBe(-3);
    expect(readNumber("abc")).toBeNull();
  });
  it("accepts an answer to the significant figures asked for", () => {
    expect(check("0.0833", { kind: "number", value: 1 / 12, sf: 3 }).result).toBe("correct");
    expect(check("0.08", { kind: "number", value: 1 / 12, sf: 3 }).result).toBe("wrong");
    expect(check("0.0834", { kind: "number", value: 1 / 12, sf: 3 }).result).toBe("correct");
  });
  it("checks units only when asked, and says when they're missing", () => {
    expect(check("2.4 dm3", { kind: "number", value: 2.4, sf: 3, units: ["dm3", "dm³"] }).result).toBe("correct");
    expect(check("2.4 cm3", { kind: "number", value: 2.4, sf: 3, units: ["dm3", "dm³"] }).result).toBe("wrong");
    expect(check("2.40", { kind: "number", value: 2.4, sf: 3, units: ["dm3"] }).note).toMatch(/units/);
  });
  it("calls an unreadable answer unreadable, not wrong", () => {
    expect(check("two", { kind: "number", value: 2 }).result).toBe("unreadable");
  });
});

describe("expressions", () => {
  it("equivalent forms are equal", () => {
    expect(sameExpression("6x^2 - 4/x^3", "6*x^2 - 4*x^(-3)").result).toBe("correct");
    expect(sameExpression("2x(x+3)", "2x^2+6x").result).toBe("correct");
    expect(sameExpression("y = 3x - 2", "3x-2").result).toBe("correct");
    expect(sameExpression("3/(2sqrt(x))", "1.5x^(-1/2)").result).toBe("correct");
  });
  it("different ones are not", () => {
    expect(sameExpression("6x^2 + 4/x^3", "6x^2 - 4/x^3").result).toBe("wrong");
  });
  it("integrals need the right derivative and + c", () => {
    expect(checkIntegral("x^3 + 2x + c", "3x^2 + 2").result).toBe("correct");
    expect(checkIntegral("x^3 + 2x", "3x^2 + 2").note).toMatch(/\+ c/);
    expect(checkIntegral("x^3 + x + c", "3x^2 + 2").result).toBe("wrong");
  });
});

describe("sets, formulae, points", () => {
  it("roots in any order", () => {
    expect(check("x = -3, x = 2", { kind: "set", values: [2, -3] }).result).toBe("correct");
    expect(check("2", { kind: "set", values: [2, -3] }).note).toMatch(/2 values/);
  });
  it("formulae by their element counts", () => {
    expect(readFormula("C2H4O")?.get("C")).toBe(2);
    expect(check("OC2H4", { kind: "formula", value: "C2H4O" }).result).toBe("correct");
    expect(check("CH2O", { kind: "formula", value: "C2H4O" }).result).toBe("wrong");
    expect(check("C₂H₄O", { kind: "formula", value: "C2H4O" }).result).toBe("correct");
  });
  it("a point", () => {
    expect(check("(2, -1)", { kind: "point", x: 2, y: -1 }).result).toBe("correct");
  });
});
