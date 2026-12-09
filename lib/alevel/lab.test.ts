import { describe, expect, it } from "vitest";
import { MOLECULES, dipole, newTitration, endPoint, concordant } from "./lab";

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
