"use client";

/**
 * The knowledge index: search a theme or a situation by any of its names,
 * in Arabic (vowels ignored), English or transliteration, and open
 * everything you have studied on it.
 */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

interface Topic { id: string; name: string; situation: boolean; held: number }

export default function LitIndexSearch({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Topic[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const req = useRef(0);
  const base = `/api/workspaces/${workspaceId}/literacy`;

  useEffect(() => {
    const id = ++req.current;
    const t = window.setTimeout(async () => {
      try {
        const res = await fetch(`${base}/topics?q=${encodeURIComponent(q.trim())}`);
        const d = await res.json() as { topics?: Topic[] };
        if (id === req.current) setHits(d.topics ?? []);
      } catch { if (id === req.current) setHits([]); }
    }, q ? 180 : 0);
    return () => window.clearTimeout(t);
  }, [q, base]);

  async function create(situation: boolean) {
    const name = q.trim();
    if (!name) return;
    setError(null);
    const res = await fetch(`${base}/topics`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, situation }) });
    const d = await res.json().catch(() => ({})) as { id?: string; error?: string };
    if (!res.ok || !d.id) { setError(d.error ?? "That wasn’t added."); return; }
    router.push(`/workspaces/${workspaceId}/literacy/knowledge/topic/${d.id}`);
  }

  const exact = hits?.some((h) => h.name.toLowerCase().split(" · ").includes(q.trim().toLowerCase()));
  return (
    <section className="lit-index">
      <label className="ar-search lit-index-search">
        <Search size={16} aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Patience, الصبر, sabr, when insulted…" aria-label="Search your themes and situations" dir="auto" />
      </label>
      {hits && hits.length > 0 && (
        <ul className="lit-list lit-index-hits">
          {hits.map((h) => (
            <li key={h.id}>
              <Link href={`/workspaces/${workspaceId}/literacy/knowledge/topic/${h.id}`} className="lit-chapter lit-index-hit">
                <span className="lit-chapter-m">{h.held} held</span>
                <span className="lit-index-name" dir="auto">{h.name}{h.situation && <em className="lit-optional"> · situation</em>}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {hits && hits.length === 0 && !q.trim() && (
        <p className="lit-empty">No themes or situations yet. Add one from any hadith, duʿāʾ or Seerah event you are studying, or type one here.</p>
      )}
      {q.trim() && !exact && (
        <div className="lit-row">
          <button type="button" className="lit-soft" onClick={() => void create(false)}>Add “{q.trim()}” as a theme</button>
          <button type="button" className="lit-soft" onClick={() => void create(true)}>Add it as a situation</button>
        </div>
      )}
      {error && <p className="lit-error" role="alert">{error}</p>}
    </section>
  );
}
