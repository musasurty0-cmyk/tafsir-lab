"use client";

/** Mitosis with two pairs of chromosomes (four in total), stage by stage. */

import { useState } from "react";

const STAGES = [
  { n: "Interphase", d: "The cell grows and replicates its DNA. Chromosomes are long and thin (not visible as separate threads)." },
  { n: "Prophase", d: "Chromosomes condense: each is two sister chromatids joined at a centromere. The nuclear envelope breaks down; spindle fibres form from the centrioles." },
  { n: "Metaphase", d: "Chromosomes line up along the equator, each attached to spindle fibres by its centromere." },
  { n: "Anaphase", d: "Centromeres split. Sister chromatids are pulled to opposite poles, centromere first." },
  { n: "Telophase", d: "The chromatids (now chromosomes) reach the poles; a nuclear envelope forms round each set." },
  { n: "Cytokinesis", d: "The cytoplasm divides: two genetically identical diploid cells." },
];
const COL = ["#3a6db5", "#c4553a"]; // two homologous pairs: blue long, red short

function X({ x, y, c, len, split = 0, angle = 0 }: { x: number; y: number; c: string; len: number; split?: number; angle?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <line x1={-3 - split} y1={-len} x2={-3 - split} y2={len} stroke={c} strokeWidth="5" strokeLinecap="round" />
      <line x1={3 + split} y1={-len} x2={3 + split} y2={len} stroke={c} strokeWidth="5" strokeLinecap="round" />
      {!split && <circle cx="0" cy="0" r="4" fill="var(--ax-text)" />}
    </g>
  );
}

export default function Mitosis() {
  const [i, setI] = useState(0);
  const chroms = [[COL[0], 22], [COL[0], 22], [COL[1], 13], [COL[1], 13]] as const;
  const W = 560, H = 230, cx = 280, cy = 115;
  return (
    <div className="ax-lab">
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label={STAGES[i].n}>
        {i < 5 ? <ellipse cx={cx} cy={cy} rx="200" ry="100" className="ax-org ax-org--cyto" /> : <><ellipse cx={cx - 110} cy={cy} rx="100" ry="90" className="ax-org ax-org--cyto" /><ellipse cx={cx + 110} cy={cy} rx="100" ry="90" className="ax-org ax-org--cyto" /></>}
        {(i === 0 || i === 1) && <circle cx={cx} cy={cy} r="62" className="ax-org ax-org--nuc" strokeDasharray={i === 1 ? "6 6" : undefined} />}
        {i === 0 && <path d={`M${cx - 40} ${cy - 10} q20 -30 40 0 t40 10 M${cx - 30} ${cy + 20} q20 20 50 0 t30 -20`} className="ax-org-line ax-org-line--thin" />}
        {(i >= 2 && i <= 3) && <>{[-1, 1].map((s) => <circle key={s} cx={cx + s * 170} cy={cy} r="6" className="ax-org-dot" />)}</>}
        {(i === 2 || i === 3) && chroms.map((_, k) => { const y = cy - 66 + k * 44; return <g key={k}><line x1={cx - 170} y1={cy} x2={i === 2 ? cx - 8 : cx - 120} y2={y} className="ax-spindle" /><line x1={cx + 170} y1={cy} x2={i === 2 ? cx + 8 : cx + 120} y2={y} className="ax-spindle" /></g>; })}
        {i === 1 && chroms.map(([c, l], k) => <X key={k} x={cx - 30 + (k % 2) * 44 - (k > 1 ? 10 : 0)} y={cy - 18 + (k > 1 ? 34 : 0)} c={c} len={l * 0.8} angle={[20, -35, 60, -10][k]} />)}
        {i === 2 && chroms.map(([c, l], k) => <X key={k} x={cx} y={cy - 66 + k * 44} c={c} len={l * 0.7} angle={90} />)}
        {i === 3 && chroms.flatMap(([c, l], k) => [-1, 1].map((s) => <line key={`${k}${s}`} x1={cx + s * 120} y1={cy - 66 + k * 44 - l * 0.6} x2={cx + s * 120} y2={cy - 66 + k * 44 + l * 0.6} transform={`rotate(90 ${cx + s * 120} ${cy - 66 + k * 44})`} stroke={c} strokeWidth="5" strokeLinecap="round" />))}
        {i >= 4 && [-1, 1].map((s) => (
          <g key={s}>
            {i === 4 && <circle cx={cx + s * 120} cy={cy} r="50" className="ax-org ax-org--nuc" />}
            {i === 5 && <circle cx={cx + s * 110} cy={cy} r="50" className="ax-org ax-org--nuc" />}
            {chroms.map(([c, l], k) => <line key={k} x1={cx + s * (i === 4 ? 120 : 110) - 24 + k * 16} y1={cy - l * 0.8} x2={cx + s * (i === 4 ? 120 : 110) - 24 + k * 16} y2={cy + l * 0.8} stroke={c} strokeWidth="5" strokeLinecap="round" />)}
          </g>
        ))}
      </svg>
      <div className="ax-lab-read"><span data-now><b>{STAGES[i].n}.</b> {STAGES[i].d}</span></div>
      <div className="ax-lab-row">
        <button type="button" className="ax-quiet" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
        {i < STAGES.length - 1 ? <button type="button" className="ax-btn ax-btn--ink" onClick={() => setI(i + 1)}>Next: {STAGES[i + 1].n}</button> : <button type="button" className="ax-quiet" onClick={() => setI(0)}>From the start</button>}
      </div>
    </div>
  );
}
