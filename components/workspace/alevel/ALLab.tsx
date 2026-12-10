"use client";

/**
 * The laboratory: interactive models and practicals, each tied to the
 * objectives it helps with. Exploring is free; the "Test yourself" parts are
 * checked by the app and count as evidence for those objectives.
 */

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { LAB } from "@/lib/alevel/lab";
import Glyph from "./Glyph";
import LabTangent from "./lab/LabTangent";
import LabShapes from "./lab/LabShapes";
import LabTitration from "./lab/LabTitration";
import LabEquilibrium from "./lab/LabEquilibrium";
import LabEnzymes from "./lab/LabEnzymes";
import { key } from "./words";

export default function ALLab({ workspaceId }: { workspaceId: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const id = params.get("m");
  const mod = LAB.find((m) => m.id === id) ?? null;
  const [saved, setSaved] = useState<number>(0);

  const onResult = useCallback(async (results: { objective: string; correct: boolean }[]) => {
    if (!mod) return;
    const res = await fetch(`/api/workspaces/${workspaceId}/alevel/lab`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ module: mod.id, results, idem: key() }),
    });
    if (res.ok) setSaved((n) => n + 1);
  }, [workspaceId, mod]);

  if (mod) {
    return (
      <div className="ax-page" data-subject={mod.subject}>
        <button type="button" className="ax-quiet" onClick={() => router.push("?")}><ArrowLeft size={15} aria-hidden /> Laboratory</button>
        <p className="ax-kicker" style={{ marginTop: 14 }}>{mod.kind === "practical" ? "Practical" : "Model"} · {mod.subject === "maths" ? "Maths" : mod.subject === "chemistry" ? "Chemistry" : "Biology"}</p>
        <h1 className="ax-h1">{mod.title}</h1>
        <p className="ax-sub">{mod.blurb}</p>
        <p className="ax-note">The theory, with notes and worked examples: {mod.learn.map((l, i) => <span key={l.page}>{i ? ", " : ""}<Link className="ax-link" href={`/workspaces/${workspaceId}/alevel/learn?s=${mod.subject}&p=${encodeURIComponent(l.page)}`}>{l.label}</Link></span>)}.</p>
        <div style={{ marginTop: 24 }}>
          {mod.id === "tangent" && <LabTangent onResult={onResult} />}
          {mod.id === "shapes" && <LabShapes onResult={onResult} />}
          {mod.id === "titration" && <LabTitration onResult={onResult} />}
          {mod.id === "equilibrium" && <LabEquilibrium onResult={onResult} />}
          {mod.id === "enzymes" && <LabEnzymes onResult={onResult} />}
        </div>
        {saved > 0 && <p className="ax-note" aria-live="polite">{saved === 1 ? "Your answer was recorded" : `${saved} answers recorded`} as evidence for this topic.</p>}
      </div>
    );
  }
  return (
    <div className="ax-page">
      <h1 className="ax-h1">Laboratory</h1>
      <p className="ax-sub">Models to explore and practicals to run. Each ends with a short test the app checks itself, which counts as evidence.</p>
      <div className="ax-courses" style={{ marginTop: 28 }}>
        {LAB.map((m) => (
          <Link key={m.id} href={`?m=${m.id}`} className="ax-course" data-subject={m.subject}>
            <div className="ax-course-art"><Glyph subject={m.subject} /></div>
            <div className="ax-course-b">
              <p className="ax-course-n">{m.title}</p>
              <p className="ax-course-s">{m.kind === "practical" ? "Practical" : "Model"}</p>
              <p className="ax-course-l" style={{ display: "block" }}>{m.blurb}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
