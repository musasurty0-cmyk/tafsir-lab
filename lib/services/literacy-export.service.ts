/**
 * Export: everything the reader has put into a literacy workspace, theirs to
 * keep. JSON with a schema version and stable ids, so it can be imported
 * later; Markdown for reading. The vendored book texts are referenced by
 * their refs and provenance, not copied.
 */

import { db } from "@/lib/db";
import { gate } from "@/lib/services/literacy.service";
import { parsePlan } from "@/lib/literacy/plan";
import { timelineOrder } from "@/lib/services/literacy-review.service";
import { surahNames } from "@/lib/services/literacy-quran.service";
import { heldFor, topicName } from "@/lib/services/literacy-topics.service";
import { textFor, primeRefs } from "@/lib/literacy/content";
import { loadBook, BOOK_IDS } from "@/lib/literacy/books";

export const EXPORT_SCHEMA = 1;

export async function exportJson(workspaceId: string, userId: string) {
  const g = await gate(workspaceId, userId);
  const [planRow, resources, items] = await Promise.all([
    db.litPlan.findUnique({ where: { workspaceId }, select: { plan: true } }),
    db.litResource.findMany({ where: { workspaceId } }),
    db.litItem.findMany({ where: { workspaceId } }),
  ]);
  const ids = items.map((i) => i.id);
  const [links, mine, cards, events, adhkar] = await Promise.all([
    db.litLink.findMany({ where: { workspaceId } }),
    db.litUserItem.findMany({ where: { userId, itemId: { in: ids } } }),
    db.litCard.findMany({ where: { workspaceId } }),
    db.litEvent.findMany({ where: { userId, workspaceId }, orderBy: { at: "asc" } }),
    db.litAdhkarDay.findMany({ where: { userId } }),
  ]);
  const reviews = await db.litReview.findMany({ where: { userId, cardId: { in: cards.map((c) => c.id) } } });
  return {
    schema: EXPORT_SCHEMA,
    exportedAt: new Date().toISOString(),
    workspace: { id: g.workspace.id, name: g.workspace.name, kind: g.workspace.kind },
    provenance: Object.fromEntries(BOOK_IDS.map((b) => [b, loadBook(b).provenance])),
    plan: parsePlan(planRow?.plan ?? null),
    resources, items, links, myItems: mine, cards, reviews, events, adhkarDays: adhkar,
  };
}

export async function exportMarkdown(workspaceId: string, userId: string): Promise<string> {
  const g = await gate(workspaceId, userId);
  const [planRow, items, names, order] = await Promise.all([
    db.litPlan.findUnique({ where: { workspaceId }, select: { plan: true } }),
    db.litItem.findMany({ where: { workspaceId }, orderBy: { createdAt: "asc" } }),
    surahNames(),
    timelineOrder(workspaceId),
  ]);
  const plan = parsePlan(planRow?.plan ?? null);
  const f = (x: unknown) => (x ?? {}) as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const out: string[] = [`# ${g.workspace.name}`, "", `Exported ${new Date().toISOString().slice(0, 10)}.`, ""];

  if (plan.blocks.length) {
    out.push("## Plan", "");
    for (const b of plan.blocks) out.push(`- Weeks ${b.from}–${b.to}: ${b.project}${b.habits ? ` (alongside ${b.habits})` : ""}`);
    for (const goal of plan.goals) out.push(`- Aim: ${goal.label}: ${goal.target}`);
    out.push("");
  }

  const surahs = items.filter((i) => i.type === "surah" && s(f(i.fields).objective)).sort((a, b) => Number(a.ref.split(":")[1]) - Number(b.ref.split(":")[1]));
  if (surahs.length) {
    out.push("## Qurʾān overviews", "");
    for (const it of surahs) {
      const n = Number(it.ref.split(":")[1]); const x = f(it.fields);
      out.push(`### ${n}. Sūrat ${names.find((y) => y.n === n)?.name ?? n}`, "", `**Objective.** ${s(x.objective)}`, "");
      for (const d of (x.structure as { from: number; to: number; label: string }[] | undefined) ?? []) out.push(`- ${d.from}–${d.to}: ${d.label}`);
      for (const k of (x.keyAyat as { ayah: number; note: string }[] | undefined) ?? []) out.push(`- Key āyah ${n}:${k.ayah}${k.note ? `: ${k.note}` : ""}`);
      if (s(x.context)) out.push("", `**Context.** ${s(x.context)}`);
      if (s(x.reflections)) out.push("", `**Reflections.** ${s(x.reflections)}`);
      if (s(x.sources)) out.push("", `Source: ${s(x.sources)}`);
      out.push("");
    }
  }

  const events = items.filter((i) => i.type === "event");
  const written = order.filter((e) => { const it = events.find((x) => x.ref === e.ref); const x = f(it?.fields); return ["what", "why", "followed", "significance"].some((k) => s(x[k])); });
  if (written.length) {
    out.push("## Seerah and history", "");
    for (const e of written) {
      const x = f(events.find((it) => it.ref === e.ref)?.fields);
      out.push(`### ${e.title}`, "");
      for (const [k, label] of [["what", "What happened"], ["why", "Why"], ["followed", "What followed"], ["significance", "Why it matters"]] as const) {
        if (s(x[k])) out.push(`**${label}.** ${s(x[k])}`, "");
      }
      for (const a of (x.accounts as { text: string; source: string }[] | undefined) ?? []) out.push(`- Another account: ${a.text}${a.source ? ` (${a.source})` : ""}`);
      if (s(x.sources)) out.push(`Source: ${s(x.sources)}`, "");
    }
  }

  const people = items.filter((i) => i.type === "person");
  if (people.length) {
    out.push("## People", "");
    for (const p of people) { const x = f(p.fields); out.push(`- **${s(x.name)}**${s(x.role) ? `: ${s(x.role)}` : ""}${s(x.why) ? `. ${s(x.why)}` : ""}`); }
    out.push("");
  }

  const topics = items.filter((i) => i.type === "topic");
  if (topics.length) {
    out.push("## Themes and situations", "");
    for (const t of topics) {
      const held = await heldFor(workspaceId, t.id, false);
      out.push(`### ${topicName(t.fields)}${f(t.fields).kind === "situation" ? " (situation)" : ""}`, "");
      if (s(f(t.fields).summary)) out.push(s(f(t.fields).summary), "");
      for (const h of held) out.push(`- ${h.kind}: ${h.ref}`);
      out.push("");
    }
  }

  const hadith = items.filter((i) => (i.type === "hadith" || i.type === "dua") && (s(f(i.fields).meaning) || s(f(i.fields).topic)));
  await primeRefs(hadith.map((h) => h.ref)).catch(() => {});
  if (hadith.length) {
    out.push("## Hadith and duʿāʾ: your notes", "");
    for (const h of hadith) {
      const t = textFor(h.ref); const x = f(h.fields);
      out.push(`- **${t?.source ?? h.ref}**${s(x.topic) ? ` (${s(x.topic)})` : ""}${s(x.meaning) ? `: ${s(x.meaning)}` : ""}`);
    }
    out.push("");
  }

  const captures = items.filter((i) => i.type === "capture");
  if (captures.length) {
    out.push("## Captured", "");
    for (const c of captures) out.push(`- ${s(f(c.fields).text)}${c.status === "pending" ? " (not yet checked)" : ""}`);
    out.push("");
  }
  return out.join("\n");
}
