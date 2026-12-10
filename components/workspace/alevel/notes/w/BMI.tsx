"use client";

/** BMI and waist-to-hip ratio, with the categories and what they can't tell you. */

import { useState } from "react";

export default function BMI() {
  const [m, setM] = useState(70), [h, setH] = useState(175), [waist, setWaist] = useState(80), [hip, setHip] = useState(95), [sex, setSex] = useState<"m" | "f">("m");
  const bmi = m / (h / 100) ** 2;
  const cat = bmi < 18.5 ? "underweight" : bmi < 25 ? "a healthy weight" : bmi < 30 ? "overweight" : "obese";
  const whr = waist / hip, limit = sex === "m" ? 0.9 : 0.85;
  return (
    <div className="ax-lab">
      <div className="ax-sliders">
        <label className="ax-field">Mass: {m} kg<input type="range" min={40} max={140} value={m} onChange={(e) => setM(Number(e.target.value))} /></label>
        <label className="ax-field">Height: {h} cm<input type="range" min={140} max={205} value={h} onChange={(e) => setH(Number(e.target.value))} /></label>
        <label className="ax-field">Waist: {waist} cm<input type="range" min={55} max={140} value={waist} onChange={(e) => setWaist(Number(e.target.value))} /></label>
        <label className="ax-field">Hips: {hip} cm<input type="range" min={70} max={150} value={hip} onChange={(e) => setHip(Number(e.target.value))} /></label>
      </div>
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Sex" style={{ maxWidth: 260 }}>
        <button type="button" role="radio" aria-checked={sex === "m"} className="ax-choice" onClick={() => setSex("m")}>Male</button>
        <button type="button" role="radio" aria-checked={sex === "f"} className="ax-choice" onClick={() => setSex("f")}>Female</button>
      </div>
      <div className="ax-bmi">
        {[[0, 18.5, "under"], [18.5, 25, "healthy"], [25, 30, "over"], [30, 45, "obese"]].map(([a, b, l]) => <span key={l as string} style={{ flex: (b as number) - (a as number) }} data-on={bmi >= (a as number) && bmi < (b as number) || undefined}>{l}</span>)}
        <i style={{ left: `${Math.min(100, Math.max(0, ((bmi - 10) / 35) * 100))}%` }} />
      </div>
      <div className="ax-lab-read">
        <span>BMI = {m} ÷ {(h / 100).toFixed(2)}² = <b>{bmi.toFixed(1)}</b>: {cat}.</span>
        <span>Waist-to-hip ratio = {waist} ÷ {hip} = <b>{whr.toFixed(2)}</b>: {whr > limit ? `above ${limit}, a raised risk of heart disease (fat around the middle).` : `at or below ${limit}, lower risk.`}</span>
      </div>
    </div>
  );
}
