"use client";

/**
 * Plan: the weeks, each run of weeks with one primary project, the six-month
 * aims, and the time budget. The reader's own plan, entered here; the app
 * only checks it holds together (no overlapping weeks, a real time zone).
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import type { Plan, PlanBlock, PlanGoal } from "@/lib/literacy/plan";
import { formatMinutes } from "@/lib/literacy/time";

const ZONES = ["Europe/London", "Europe/Paris", "Europe/Istanbul", "Asia/Riyadh", "Asia/Dubai", "Asia/Karachi", "Asia/Kuala_Lumpur", "America/New_York", "America/Chicago", "America/Los_Angeles", "Africa/Cairo", "Australia/Sydney"];

export default function LitPlanEditor({ workspaceId, plan, week, canEdit }: { workspaceId: string; plan: Plan; week: number | null; canEdit: boolean }) {
  const router = useRouter();
  const [p, setP] = useState(plan);
  const [hours, setHours] = useState(String(Math.round((plan.weeklyMinutes / 60) * 10) / 10));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const setBlock = (i: number, b: Partial<PlanBlock>) => { setSaved(false); setP({ ...p, blocks: p.blocks.map((x, j) => (j === i ? { ...x, ...b } : x)) }); };
  const setGoal = (i: number, g: Partial<PlanGoal>) => { setSaved(false); setP({ ...p, goals: p.goals.map((x, j) => (j === i ? { ...x, ...g } : x)) }); };

  function addBlock() {
    const last = p.blocks[p.blocks.length - 1];
    const from = last ? last.to + 1 : 1;
    setSaved(false);
    setP({ ...p, blocks: [...p.blocks, { from, to: from + 3, project: "", habits: last?.habits ?? "" }] });
  }

  async function save() {
    setSaving(true); setError(null); setSaved(false);
    const h = Number(hours);
    const body = { ...p, weeklyMinutes: Number.isFinite(h) ? Math.round(h * 60) : p.weeklyMinutes };
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/literacy/plan`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const d = await res.json().catch(() => ({})) as { plan?: Plan; error?: string };
      if (!res.ok || !d.plan) { setError(d.error ?? "The plan wasn’t saved."); return; }
      setP(d.plan); setSaved(true);
      router.refresh();
    } catch { setError("You seem to be offline. Try again in a moment."); }
    finally { setSaving(false); }
  }

  const ro = !canEdit;

  return (
    <div className="lit-plan">
      <h2 className="lit-h1 lit-h1--second">Plan.</h2>
      <p className="lit-lede">{week ? `You are in week ${week}.` : "Set a start date and your weeks, and Today follows them."}</p>

      <section className="lit-group">
        <h2 className="lit-h2">Time</h2>
        <div className="lit-form-grid">
          <label className="lit-field">
            <span>Week 1 starts</span>
            <input className="lit-input" type="date" value={p.startDate ?? ""} disabled={ro}
              onChange={(e) => { setSaved(false); setP({ ...p, startDate: e.target.value || null }); }} />
          </label>
          <label className="lit-field">
            <span>Hours a week</span>
            <input className="lit-input" inputMode="decimal" value={hours} disabled={ro}
              onChange={(e) => { setSaved(false); setHours(e.target.value.replace(/[^\d.]/g, "")); }} />
          </label>
          <label className="lit-field">
            <span>Review, minutes a day</span>
            <input className="lit-input" inputMode="numeric" value={p.reviewMinutes} disabled={ro}
              onChange={(e) => { setSaved(false); setP({ ...p, reviewMinutes: Number(e.target.value.replace(/\D/g, "")) || 0 }); }} />
          </label>
          <label className="lit-field">
            <span>Time zone</span>
            <input className="lit-input" list="lit-zones" value={p.timezone} disabled={ro}
              onChange={(e) => { setSaved(false); setP({ ...p, timezone: e.target.value }); }} />
            <datalist id="lit-zones">{ZONES.map((z) => <option key={z} value={z} />)}</datalist>
          </label>
        </div>
        {Number(hours) > 0 && <p className="lit-hint">{formatMinutes(Math.round(Number(hours) * 60))} a week is about {Math.round((Number(hours) * 60) / 7)} minutes a day.</p>}
      </section>

      <section className="lit-group">
        <div className="lit-section-head">
          <h2 className="lit-h2">Weeks</h2>
          {canEdit && <button type="button" className="lit-more" onClick={addBlock}><Plus size={14} aria-hidden /> Add weeks</button>}
        </div>
        {p.blocks.length === 0 && <p className="lit-empty">One project at a time: add a run of weeks for each, with the small habits that run alongside it.</p>}
        <ul className="lit-list">
          {p.blocks.map((b, i) => (
            <li key={i} className="lit-plan-row" data-now={week != null && week >= b.from && week <= b.to ? "true" : undefined}>
              <div className="lit-plan-weeks">
                <span>Weeks</span>
                <input className="lit-input lit-num" inputMode="numeric" aria-label="First week" value={b.from} disabled={ro}
                  onChange={(e) => setBlock(i, { from: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
                <span>to</span>
                <input className="lit-input lit-num" inputMode="numeric" aria-label="Last week" value={b.to} disabled={ro}
                  onChange={(e) => setBlock(i, { to: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
              </div>
              <input className="lit-input" placeholder="Primary project" aria-label="Primary project" value={b.project} disabled={ro} maxLength={200}
                onChange={(e) => setBlock(i, { project: e.target.value })} />
              <input className="lit-input" placeholder="Alongside it" aria-label="Habits alongside it" value={b.habits} disabled={ro} maxLength={200}
                onChange={(e) => setBlock(i, { habits: e.target.value })} />
              {canEdit && (
                <button type="button" className="lit-icon-btn" aria-label="Remove these weeks" title="Remove"
                  onClick={() => { setSaved(false); setP({ ...p, blocks: p.blocks.filter((_, j) => j !== i) }); }}>
                  <X size={15} aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="lit-group">
        <div className="lit-section-head">
          <h2 className="lit-h2">Aims</h2>
          {canEdit && <button type="button" className="lit-more" onClick={() => { setSaved(false); setP({ ...p, goals: [...p.goals, { label: "", target: "" }] }); }}><Plus size={14} aria-hidden /> Add an aim</button>}
        </div>
        {p.goals.length === 0 && <p className="lit-empty">What six months should add up to, in your own words: “Hadith memorised, 80 to 100”.</p>}
        <ul className="lit-list">
          {p.goals.map((g, i) => (
            <li key={i} className="lit-plan-row lit-plan-row--goal">
              <input className="lit-input" placeholder="Aim" aria-label="Aim" value={g.label} disabled={ro} maxLength={200} onChange={(e) => setGoal(i, { label: e.target.value })} />
              <input className="lit-input" placeholder="Target" aria-label="Target" value={g.target} disabled={ro} maxLength={200} onChange={(e) => setGoal(i, { target: e.target.value })} />
              {canEdit && (
                <button type="button" className="lit-icon-btn" aria-label="Remove this aim" title="Remove"
                  onClick={() => { setSaved(false); setP({ ...p, goals: p.goals.filter((_, j) => j !== i) }); }}>
                  <X size={15} aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {canEdit && (
        <div className="lit-save-bar">
          {error && <p className="lit-error" role="alert">{error}</p>}
          {saved && !error && <p className="lit-hint">Saved.</p>}
          <button type="button" className="lit-primary" onClick={() => void save()} disabled={saving}>{saving ? "Saving…" : "Save plan"}</button>
        </div>
      )}
    </div>
  );
}
