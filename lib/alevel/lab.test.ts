import { describe, expect, it } from "vitest";
import { MOLECULES, dipole, newTitration, endPoint, concordant, settle, rateConstants, enzymeRate } from "./lab";

const mol = (id: string) => MOLECULES.find((m) => m.id === id)!;

describe("molecular polarity", () => {
  it("symmetrical molecules with polar bonds are not polar", () => {
    for (const id of ["CO2", "BF3", "CCl4", "SF6", "PCl5", "BeCl2", "XeF4"]) expect(dipole(mol(id)).polar, id).toBe(false);
  });
  it("asymmetric ones are", () => {
    for (const id of ["H2O", "NH3", "CHCl3"]) expect(dipole(mol(id)).polar, id).toBe(true);
  });
  it("CH4 is non-polar: small bond dipoles cancel", () => expect(dipole(mol("CH4")).polar).toBe(false));
});

describe("titration", () => {
  it("the end point gives back the acid's concentration", () => {
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 20; i++) {
      const s = newTitration(rand);
      const v = endPoint(s);
      expect(v).toBeGreaterThan(17.5);
      expect(v).toBeLessThan(26.5);
      const back = (s.baseConc * v / 1000) / s.ratio / (s.aliquot / 1000);
      expect(back).toBeCloseTo(s.acidConc, 6);
    }
  });
  it("finds concordant titres within 0.10 cm³", () => {
    expect(concordant([23.4, 22.85, 22.90, 23.1])).toEqual([22.85, 22.9]);
    expect(concordant([22.0, 22.5])).toEqual([]);
  });
});

describe("equilibrium", () => {
  const start = { A: 1, B: 1, C: 0, T: 400, catalyst: false };
  const eq = settle(start);
  it("settles where the rates are equal, and Kc = kf/kr", () => {
    const { Kc } = rateConstants(400, false);
    expect(eq.C / (eq.A * eq.B)).toBeCloseTo(Kc, 1);
  });
  it("adding A shifts it right", () => {
    const after = settle({ ...eq, A: eq.A + 0.5 });
    expect(after.C).toBeGreaterThan(eq.C);
  });
  it("heating an exothermic reaction shifts it left and lowers Kc", () => {
    expect(rateConstants(450, false).Kc).toBeLessThan(rateConstants(400, false).Kc);
    expect(settle({ ...eq, T: 450 }).C).toBeLessThan(eq.C);
  });
  it("more pressure (half the volume) shifts it towards fewer moles of gas", () => {
    const squeezed = settle({ ...eq, A: eq.A * 2, B: eq.B * 2, C: eq.C * 2 });
    expect(squeezed.C / (squeezed.A + squeezed.B + squeezed.C)).toBeGreaterThan(eq.C / (eq.A + eq.B + eq.C));
  });
  it("a catalyst speeds both directions and leaves Kc alone", () => {
    const a = rateConstants(400, false), b = rateConstants(400, true);
    expect(b.kf).toBeGreaterThan(a.kf);
    expect(b.Kc / a.Kc).toBeCloseTo(1, 9);
  });
});

describe("enzymes", () => {
  it("rate roughly doubles every 10 °C below the optimum, then falls", () => {
    expect(enzymeRate(30) / enzymeRate(20)).toBeGreaterThan(1.8);
    expect(enzymeRate(30) / enzymeRate(20)).toBeLessThan(2.1);
    expect(enzymeRate(60)).toBeLessThan(enzymeRate(40));
  });
});
