/**
 * Checking typed answers, deterministically.
 *
 *   number      "0.25", "1/4", "2.5 × 10^-1", "6.02e23"; to a tolerance, or
 *               to a stated number of significant figures. Units are
 *               checked when the answer must carry them.
 *   expression  "6x^2 - 4/x^3": equal to the answer when mathjs simplifies
 *               the difference to 0; if it can't, equal at many points is
 *               accepted and said to be a numerical check.
 *   set         several numbers, any order ("2, -3")
 *   formula     a chemical formula, by its element counts ("C2H4O" = "OC2H4")
 *   point       a coordinate pair "(2, -1)"
 *
 * An answer the checker can't read is "unreadable", never wrong, so a typo
 * in the format doesn't count against what the student knows.
 */

import { create, all, type MathNode } from "mathjs";

const math = create(all, {});

export type Expected =
  | { kind: "number"; value: number; sf?: number; tol?: number; units?: string[] }
  | { kind: "expression"; value: string; variable?: string; constant?: boolean }
  | { kind: "set"; values: number[]; tol?: number }
  | { kind: "formula"; value: string }
  | { kind: "point"; x: number; y: number; tol?: number };

export type Verdict = { result: "correct" | "wrong" | "unreadable"; note?: string; method?: "exact" | "symbolic" | "numerical" };

/** Normalise what people type: ×, ·, −, superscripts, "x10^", spaces in numbers. */
export function normalise(s: string): string {
  const sup: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-" };
  return s
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (m) => "^(" + [...m].map((c) => sup[c]).join("") + ")")
    .replace(/[−–]/g, "-")
    .replace(/[×·]/g, "*")
    .replace(/√\s*\(/g, "sqrt(")
    .replace(/√\s*([0-9a-z.]+)/gi, "sqrt($1)")
    .replace(/π/g, "pi")
    .replace(/\*\*/g, "^")
    .trim();
}

/** A number as typed: fractions, standard form, a leading sign; null if it isn't one. */
export function readNumber(raw: string): number | null {
  let s = raw.replace(/(\d)\s*[xX×*]\s*10\s*\^\s*\(?\s*([-−]?\d+)\s*\)?/, "$1e$2");
  s = normalise(s).replace(/,(?=\d{3}\b)/g, "").replace(/\s+/g, "");
  s = s.replace(/(\d)\*?10\^\(?(-?\d+)\)?/i, "$1e$2").replace(/^10\^\(?(-?\d+)\)?$/, "1e$1");
  if (!/^[-+]?[\d.]+(e[-+]?\d+)?(\/[-+]?[\d.]+(e[-+]?\d+)?)?$/i.test(s) && !/^[-+()\d./*^e sqrtpi]+$/i.test(s)) return null;
  try {
    const v = math.evaluate(s);
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  } catch { return null; }
}

const sigRound = (x: number, sf: number) => (x === 0 ? 0 : Number(x.toPrecision(sf)));

function checkNumber(raw: string, e: Extract<Expected, { kind: "number" }>): Verdict {
  let s = raw.trim();
  let unitNote: string | undefined;
  if (e.units?.length) {
    const unit = e.units.find((u) => s.toLowerCase().replace(/\s+/g, " ").endsWith(u.toLowerCase()));
    if (unit) s = s.slice(0, s.length - unit.length).trim();
    else if (/\s[a-zµ°%][\w\s/^⁻¹²³-]*$/i.test(s) && readNumber(s.replace(/\s[a-zµ°%][\w\s/^⁻¹²³-]*$/i, "")) != null) return { result: "wrong", note: `The units should be ${e.units[0]}.` };
    else unitNote = `Give the units too: ${e.units[0]}.`;
  }
  const v = readNumber(s);
  if (v == null) return { result: "unreadable", note: "That isn't a number this can read. Try 0.25, 1/4 or 2.5 × 10^-1." };
  let ok: boolean;
  if (e.sf) ok = sigRound(v, e.sf) === sigRound(e.value, e.sf) || Math.abs(v - e.value) <= Math.abs(e.value) * 10 ** (1 - e.sf) / 2;
  else ok = Math.abs(v - e.value) <= (e.tol ?? Math.max(1e-9, Math.abs(e.value) * 1e-6));
  if (ok && unitNote) return { result: "correct", note: unitNote, method: "exact" };
  return ok ? { result: "correct", method: "exact" } : { result: "wrong" };
}

function parseExpr(raw: string): MathNode | null {
  const s = normalise(raw)
    .replace(/^(dy\/dx|f'\(x\)|f′\(x\))\s*=\s*/i, "").replace(/^[a-z]\s*=\s*/i, "")
    .replace(/ln\s*\(/g, "log(")
    /* "2x(x+3)", "(x+1)(x-2)", "3(x+1)": multiplication, not a function call (functions have longer names). */
    .replace(/(\d|\))\s*\(/g, "$1*(")
    .replace(/(^|[^a-z])([a-z])\s*\(/gi, "$1$2*(");
  if (!s) return null;
  try { return math.parse(s); } catch { return null; }
}

/** Does `a` equal `b` as functions of x? Symbolically if possible, else at many points. */
export function sameExpression(a: string, b: string, variable = "x"): Verdict {
  const A = parseExpr(a), B = parseExpr(b);
  if (!A) return { result: "unreadable", note: "That expression couldn't be read. Write powers with ^, e.g. 3x^2 - 4/x^3." };
  if (!B) return { result: "unreadable" };
  try {
    const d = math.simplify(new math.OperatorNode("-", "subtract", [A, B]));
    if (d.toString() === "0") return { result: "correct", method: "symbolic" };
  } catch { /* fall through to points */ }
  const fa = A.compile(), fb = B.compile();
  let tried = 0, agree = 0;
  for (let k = 0; k < 24; k++) {
    const x = 0.37 + k * 0.61 * (k % 2 ? -1 : 1);
    try {
      const va = fa.evaluate({ [variable]: x, e: Math.E, pi: Math.PI }), vb = fb.evaluate({ [variable]: x, e: Math.E, pi: Math.PI });
      if (typeof va !== "number" || typeof vb !== "number" || !Number.isFinite(va) || !Number.isFinite(vb)) continue;
      tried++;
      if (Math.abs(va - vb) <= 1e-7 * Math.max(1, Math.abs(vb))) agree++;
    } catch { /* skip that point */ }
  }
  if (tried >= 8 && agree === tried) return { result: "correct", method: "numerical", note: "Checked by value at many points." };
  return tried >= 8 ? { result: "wrong" } : { result: "unreadable", note: "That expression couldn't be checked." };
}

/** An integral: right when its derivative is the integrand, and it has + c. */
export function checkIntegral(raw: string, integrand: string, variable = "x"): Verdict {
  const hasC = /\+\s*c\b|\+\s*C\b/.test(raw);
  const body = raw.replace(/\+\s*[cC]\b/, "");
  const A = parseExpr(body);
  if (!A) return { result: "unreadable", note: "That expression couldn't be read." };
  let deriv: string;
  try { deriv = math.derivative(A, variable).toString(); } catch { return { result: "unreadable" }; }
  const v = sameExpression(deriv, integrand, variable);
  if (v.result !== "correct") return v;
  return hasC ? v : { result: "wrong", note: "Right apart from the constant: add + c." };
}

export function readFormula(raw: string): Map<string, number> | null {
  const s = raw.replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080)).replace(/\s+/g, "");
  if (!/^([A-Z][a-z]?\d*)+$/.test(s)) return null;
  const m = new Map<string, number>();
  for (const [, el, n] of s.matchAll(/([A-Z][a-z]?)(\d*)/g)) m.set(el, (m.get(el) ?? 0) + (n ? Number(n) : 1));
  return m;
}

export function check(raw: string, e: Expected): Verdict {
  if (!raw.trim()) return { result: "unreadable", note: "Type an answer first." };
  switch (e.kind) {
    case "number": return checkNumber(raw, e);
    case "expression": return e.constant ? checkIntegral(raw, e.value, e.variable) : sameExpression(raw, e.value, e.variable);
    case "set": {
      const parts = normalise(raw).replace(/[a-z]\s*=\s*/gi, "").split(/\s*(?:,|;|\bor\b|\band\b)\s*/i).filter(Boolean);
      const vals = parts.map(readNumber);
      if (vals.some((v) => v == null)) return { result: "unreadable", note: "List the values separated by commas, e.g. 2, -3." };
      const tol = e.tol ?? 1e-6;
      const want = [...e.values].sort((a, b) => a - b), got = (vals as number[]).sort((a, b) => a - b);
      if (got.length !== want.length) return { result: "wrong", note: `There ${want.length === 1 ? "is 1 value" : `are ${want.length} values`}.` };
      return got.every((v, i) => Math.abs(v - want[i]) <= tol * Math.max(1, Math.abs(want[i]))) ? { result: "correct", method: "exact" } : { result: "wrong" };
    }
    case "formula": {
      const a = readFormula(raw), b = readFormula(e.value);
      if (!a) return { result: "unreadable", note: "Write the formula with symbols and numbers, e.g. C2H4O." };
      if (!b) return { result: "unreadable" };
      const same = a.size === b.size && [...b].every(([k, v]) => a.get(k) === v);
      return same ? { result: "correct", method: "exact" } : { result: "wrong" };
    }
    case "point": {
      const nums = normalise(raw).replace(/[()]/g, "").split(/\s*,\s*/).map(readNumber);
      if (nums.length !== 2 || nums.some((v) => v == null)) return { result: "unreadable", note: "Write the point as (x, y)." };
      const tol = e.tol ?? 1e-6;
      return Math.abs(nums[0]! - e.x) <= tol && Math.abs(nums[1]! - e.y) <= tol ? { result: "correct", method: "exact" } : { result: "wrong" };
    }
  }
}
