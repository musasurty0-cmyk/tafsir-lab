"use client";

/**
 * Protein synthesis you can mutate. A DNA template strand is transcribed
 * into mRNA, read in codons from the first AUG, with tRNA anticodons and the
 * amino acids, until a stop codon. Tap a base to change it, or insert or
 * delete one, and see what the mutation does.
 */

import { useState } from "react";

const BASES = ["U", "C", "A", "G"];
/* The standard genetic code, indexed 16·first + 4·second + third, bases in the order U C A G. */
const CODE = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG";
const NAME: Record<string, string> = { F: "Phe", L: "Leu", S: "Ser", Y: "Tyr", C: "Cys", W: "Trp", P: "Pro", H: "His", Q: "Gln", R: "Arg", I: "Ile", M: "Met", T: "Thr", N: "Asn", K: "Lys", V: "Val", A: "Ala", D: "Asp", E: "Glu", G: "Gly" };
export const aminoAcid = (codon: string) => CODE[16 * BASES.indexOf(codon[0]) + 4 * BASES.indexOf(codon[1]) + BASES.indexOf(codon[2])];
const PAIR_RNA: Record<string, string> = { A: "U", T: "A", C: "G", G: "C" };
const START = "TACGGATTTCCAAGTCTCATT"; // → AUG CCU AAA GGU UCA GAG UAA

export default function Transcribe() {
  const [dna, setDna] = useState(START);
  const [sel, setSel] = useState<number | null>(null);
  const mrna = [...dna].map((b) => PAIR_RNA[b]).join("");
  const start = mrna.indexOf("AUG");
  const codons: string[] = [];
  if (start >= 0) for (let i = start; i + 3 <= mrna.length; i += 3) { codons.push(mrna.slice(i, i + 3)); if (aminoAcid(mrna.slice(i, i + 3)) === "*") break; }
  const stopped = codons.length && aminoAcid(codons[codons.length - 1]) === "*";
  const chain = codons.filter((c) => aminoAcid(c) !== "*").map((c) => NAME[aminoAcid(c)]);
  const cycle = (i: number) => { const order = "ATCG"; setDna(dna.slice(0, i) + order[(order.indexOf(dna[i]) + 1) % 4] + dna.slice(i + 1)); };
  const reset = dna === START;
  return (
    <div className="ax-lab">
      <div className="ax-seq">
        <p className="ax-seq-k">DNA template (antisense) strand <small>tap a base to change it</small></p>
        <div className="ax-seq-row">{[...dna].map((b, i) => <button key={i} type="button" className="ax-base" data-b={b} aria-pressed={sel === i} onClick={() => { cycle(i); setSel(i); }}>{b}</button>)}</div>
        <p className="ax-seq-k">mRNA <small>complementary to the template, with U for T</small></p>
        <div className="ax-seq-row">{[...mrna].map((b, i) => <span key={i} className="ax-base ax-base--r" data-b={b} data-codon={start >= 0 && i >= start && i < start + codons.length * 3 ? ((i - start) / 3 | 0) % 2 : undefined}>{b}</span>)}</div>
        <p className="ax-seq-k">Codons, tRNA anticodons and amino acids</p>
        <div className="ax-codons">
          {codons.map((c, i) => {
            const aa = aminoAcid(c);
            return <div key={i} className="ax-codon" data-stop={aa === "*" || undefined}><b>{c}</b><span>{[...c].map((b) => ({ A: "U", U: "A", C: "G", G: "C" })[b]).join("")}</span><i>{aa === "*" ? "stop" : NAME[aa]}</i></div>;
          })}
          {start < 0 && <p className="ax-note" style={{ margin: 0 }}>No start codon (AUG) in the mRNA, so nothing is translated.</p>}
        </div>
      </div>
      <div className="ax-lab-read">
        <span>Polypeptide: <b>{chain.length ? chain.join("–") : "none"}</b>{start >= 0 && !stopped ? " (no stop codon reached: it runs off the end)" : ""}.</span>
      </div>
      <div className="ax-lab-row">
        <button type="button" className="ax-quiet" onClick={() => setDna(dna.slice(0, 7) + "G" + dna.slice(7))}>Insert a base</button>
        <button type="button" className="ax-quiet" onClick={() => setDna(dna.slice(0, 7) + dna.slice(8))}>Delete a base</button>
        <button type="button" className="ax-quiet" onClick={() => setDna(dna.slice(0, 5) + "C" + dna.slice(6))}>A silent substitution</button>
        {!reset && <button type="button" className="ax-quiet" onClick={() => { setDna(START); setSel(null); }}>Back to the original</button>}
      </div>
    </div>
  );
}
