/**
 * Spa5kTafsirSource — fetches tafsir from the spa5k/tafsir_api static CDN.
 *
 * The dataset is a GitHub repo of pre-generated JSON served via jsDelivr:
 *   https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/{slug}/{surah}/{ayah}.json
 *   → { "text": "..." }   (some editions embed light HTML in `text`)
 *
 * The repo also publishes a whole-surah file:
 *   https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/{slug}/{surah}.json
 *   → [ { "text": "..." }, … ]   (one element per ayah, in order)
 *
 * fetchSurah uses it. Ingesting fourteen editions one verse at a time is
 * ~87,000 requests against a free CDN for data that comes back in ~1,600.
 *
 * Static files = no auth, no rate limits, immutable content — the cheapest
 * source type in the pipeline. Edition catalog lives in ../spa5k-catalog.ts.
 */

import type { FetchedEntry, ITafsirSource, Spa5kSourceConfig } from "../types";

const CDN = "https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir";
/* The same files straight from GitHub. jsDelivr refuses some files that
   exist (403: Kashani and al-Tustarī on 1:1), so a refusal there is asked
   again here before it counts as missing. */
const RAW = "https://raw.githubusercontent.com/spa5k/tafsir_api/main/tafsir";

/**
 * Immutable static files on a public CDN, so there is no quota to respect and
 * no per-verse pause to make. The pause that matters is between SURAHS, and
 * with fetchSurah that is 114 requests per edition rather than 6,236.
 */
export const RATE_LIMIT_MS = 120;

/**
 * The work has nothing on this āyah. Several editions are selections, not
 * whole commentaries (al-Qushayrī, al-Kāshānī, Kashf al-Asrār and al-Tustarī
 * in English cover some āyāt; Asbāb al-Nuzūl only those with an occasion),
 * so this is the work's shape, not a failure to load. `covered` lists the
 * āyāt of the same sūrah it does comment on.
 */
export class NotInWorkError extends Error {
  constructor(public readonly covered: number[], verseKey: string, slug: string) {
    super(`No entry for ${verseKey} in ${slug}`);
    this.name = "NotInWorkError";
  }
}

/** A file from jsDelivr, else GitHub; null when neither has it. */
async function getJson(path: string): Promise<unknown | null> {
  let lastStatus = 0;
  for (const base of [CDN, RAW]) {
    const res = await fetch(`${base}/${path}`, { headers: { Accept: "application/json" }, cache: "no-store" });
    if (res.ok) return res.json();
    lastStatus = res.status;
    if (res.status >= 500 && base === RAW) break;
  }
  if (lastStatus === 404 || lastStatus === 403) return null;
  throw new Error(`spa5k ${lastStatus} for ${path}`);
}

/** A sūrah file is a plain list (one item per āyah) or, for partial works, { ayahs: [{ ayah, text }] }. */
function surahItems(data: unknown): { ayah: number; text: string }[] {
  if (Array.isArray(data)) return data.map((it, i) => ({ ayah: i + 1, text: String((it as { text?: string })?.text ?? "") }));
  const list = (data as { ayahs?: { ayah?: number; text?: string }[] } | null)?.ayahs;
  if (Array.isArray(list)) return list.filter((it) => typeof it?.ayah === "number").map((it) => ({ ayah: it.ayah as number, text: String(it.text ?? "") }));
  throw new Error("Unexpected surah payload");
}

export class Spa5kTafsirSource implements ITafsirSource {
  constructor(private readonly config: Spa5kSourceConfig) {}

  async fetchVerse(surahNumber: number, ayahNumber: number): Promise<FetchedEntry> {
    const verseKey = `${surahNumber}:${ayahNumber}`;
    const data = await getJson(`${this.config.slug}/${surahNumber}/${ayahNumber}.json`) as { text?: string } | null;
    const raw  = (data?.text ?? "").trim();

    if (!raw) {
      // Not in the work: say which āyāt of this sūrah are.
      const whole = await getJson(`${this.config.slug}/${surahNumber}.json`).catch(() => null);
      const covered = whole ? surahItems(whole).filter((it) => it.text.trim()).map((it) => it.ayah) : [];
      throw new NotInWorkError(covered, verseKey, this.config.slug);
    }

    // Some editions carry light HTML markup in `text`; keep it as contentHtml
    // and store a stripped plain-text version alongside (same contract as the
    // quran.com source).
    const hasHtml = /<[a-z][^>]*>/i.test(raw);
    const content = hasHtml ? stripHtml(raw) : raw;

    return {
      verseKey,
      content,
      contentHtml: hasHtml ? raw : undefined,
    };
  }

  async fetchSurah(surahNumber: number): Promise<FetchedEntry[]> {
    const data = await getJson(`${this.config.slug}/${surahNumber}.json`);
    if (data === null) return [];   // the work has nothing on this sūrah

    const out: FetchedEntry[] = [];
    for (const { ayah, text } of surahItems(data)) {
      const raw = text.trim();
      // An empty verse is a gap in the edition, not a failure: skip it rather
      // than abort the surah and lose the other 285 verses.
      if (!raw) continue;
      const hasHtml = /<[a-z][^>]*>/i.test(raw);
      out.push({
        verseKey:    `${surahNumber}:${ayah}`,
        content:     hasHtml ? stripHtml(raw) : raw,
        contentHtml: hasHtml ? raw : undefined,
      });
    }
    return out;
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────

/** Minimal HTML → plain-text conversion (mirrors quran-api.source.ts). */
function stripHtml(html: string): string {
  return html
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
