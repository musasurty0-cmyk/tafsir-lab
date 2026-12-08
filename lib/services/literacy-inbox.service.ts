/**
 * Sorting the capture inbox: a line heard in a lecture becomes knowledge.
 *
 *   a hadith or duʿāʾ  → matched to its entry in a collection here, which
 *                        makes it a checked primary text (and, if wanted,
 *                        part of review); until then it stays "not yet checked"
 *   an āyah            → matched by its reference ("2:153")
 *   a name             → a person
 *   an event           → a Seerah event, in the period chosen
 *   a concept          → a theme; a situation stays a situation
 *
 * The capture is kept, marked done, with what it became, so the trail from
 * the lecture to the item is not lost.
 */

import { db } from "@/lib/db";
import { gate, LiteracyError } from "@/lib/services/literacy.service";
import { saveEvent, savePerson } from "@/lib/services/literacy-seerah.service";
import { createTopic } from "@/lib/services/literacy-topics.service";
import { setIntent } from "@/lib/services/literacy-review.service";
import { HADITHS } from "@/lib/hadith";
import { BOOK_IDS, inOrder } from "@/lib/literacy/books";
import { BOOK_TITLES } from "@/lib/literacy/content";
import { foldSearch } from "@/lib/literacy/prompts";
import { parseVerseRef } from "@/lib/literacy/quran";
import { opening } from "@/lib/literacy/words";

export interface HadithMatch { ref: string; source: string; opening: string }

/** Hadith whose Arabic contains the words searched for, ḥarakāt and letter forms ignored. */
export async function findHadith(workspaceId: string, userId: string, q: string): Promise<HadithMatch[]> {
  await gate(workspaceId, userId);
  const needle = foldSearch(q).replace(/[^ء-ي\s]/g, "").replace(/\s+/g, " ").trim();
  if (needle.length < 4) return [];
  const out: HadithMatch[] = [];
  HADITHS.forEach((h, i) => {
    if (out.length < 20 && foldSearch(h.arabic).includes(needle)) out.push({ ref: `nawawi:${i + 1}`, source: `an-Nawawī’s Forty, ${i + 1}`, opening: opening(h.arabic, 14) });
  });
  for (const b of BOOK_IDS) {
    for (const x of inOrder(b)) {
      if (out.length >= 20) break;
      if (foldSearch(x.hadith.matn).includes(needle) || foldSearch(x.hadith.sanad).includes(needle)) {
        out.push({ ref: `${b}:${x.hadith.id}`, source: `${BOOK_TITLES[b]}, ${x.hadith.n}`, opening: opening(x.hadith.matn, 14) });
      }
    }
  }
  return out;
}

async function capture(workspaceId: string, id: string) {
  const c = await db.litItem.findFirst({ where: { id, workspaceId, type: "capture" }, select: { id: true, fields: true, resourceId: true } });
  if (!c) throw new LiteracyError("That capture isn't in this workspace.", "NOT_FOUND");
  return c;
}

async function done(id: string, fields: unknown, became: string, status?: string) {
  await db.litItem.update({
    where: { id },
    data: { fields: { ...((fields ?? {}) as Record<string, unknown>), processed: true, became }, ...(status ? { status } : {}) },
  });
}

/**
 * Turn a capture into what it is. `to`: "hadith" (with `ref` of a match and
 * optional `review`), "ayah" (with `ref` like "2:153"), "person", "event"
 * (with `period`), "theme" or "situation". Returns what it became.
 */
export async function sortCapture(workspaceId: string, userId: string, captureId: string, input: unknown) {
  await gate(workspaceId, userId);
  const c = await capture(workspaceId, captureId);
  const b = (input ?? {}) as { to?: unknown; ref?: unknown; review?: unknown; period?: unknown; name?: unknown };
  const text = (((c.fields ?? {}) as { text?: string }).text ?? "").trim();
  const name = typeof b.name === "string" && b.name.trim() ? b.name.trim() : text;

  switch (b.to) {
    case "hadith": {
      const ref = typeof b.ref === "string" ? b.ref : "";
      if (!/^(nawawi|riyad|adab|bulugh):\d+$/.test(ref)) throw new LiteracyError("Choose the hadith it matches.", "INVALID");
      // Making it part of review (or not) also makes sure the item exists.
      await setIntent(workspaceId, userId, { ref, intent: b.review === true ? "familiar" : null });
      await done(c.id, c.fields, ref, "primary");
      return { became: ref };
    }
    case "ayah": {
      const v = typeof b.ref === "string" ? parseVerseRef(b.ref) : null;
      if (!v) throw new LiteracyError("Give the āyah as sūrah:āyah, like 2:153.", "INVALID");
      const ref = `ayah:${v.surah}:${v.ayah}`;
      await done(c.id, c.fields, ref, "primary");
      return { became: ref };
    }
    case "person": {
      const r = await savePerson(workspaceId, userId, { name: name.slice(0, 120) });
      await done(c.id, c.fields, `item:${r.id}`);
      return { became: `item:${r.id}` };
    }
    case "event": {
      const r = await saveEvent(workspaceId, userId, {
        ref: "new", title: name.slice(0, 200), period: b.period,
        ...(c.resourceId ? { resourceId: c.resourceId } : {}),
      });
      await done(c.id, c.fields, r.ref);
      return { became: r.ref };
    }
    case "theme":
    case "situation": {
      const r = await createTopic(workspaceId, userId, { name: name.slice(0, 120), situation: b.to === "situation" });
      await done(c.id, c.fields, `item:${r.id}`);
      return { became: `item:${r.id}` };
    }
    default:
      throw new LiteracyError("Turn it into a hadith, an āyah, a person, an event, a theme or a situation.", "INVALID");
  }
}
