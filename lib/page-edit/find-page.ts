/**
 * The page a request names: "go to surah naba, look for mountains described by
 * allah, and…". By its title, in code, so the wrong page is never guessed at.
 */
export interface PageRef { id: string; title: string; surah: number; workspaceId: string }

const SMALL = new Set("the a an of by in on to and for my from with is it".split(" "));
const wordsOf = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f'’ʿʾ]/g, "").toLowerCase()
  .split(/[^\p{L}]+/u).filter((w) => w && !SMALL.has(w));

const GOING = /(?<!\p{L})(?:go(?:\s+on)?\s?to|open|find|look|called|titled|named|page|sheet|notes?\s+(?:on|for|in|of))(?!\p{L})/iu;

export type PageMatch =
  | { here: true }
  | { page: PageRef }
  /** Told which would do, so they can say. */
  | { several: PageRef[]; titled: boolean }
  | { none: "surah" | "page" };

/**
 * @param surah the one the request names, if it names one
 */
export function matchPage(request: string, pages: PageRef[], currentId: string | null, surah: number | null): PageMatch {
  const current = pages.find((p) => p.id === currentId) ?? null;
  const said = ` ${wordsOf(request).join(" ")} `;
  const going = GOING.test(request);
  const inSurah = surah ? pages.filter((p) => p.surah === surah) : pages;

  let best = 0, hits: PageRef[] = [];
  if (going) for (const p of inSurah) {
    const t = wordsOf(p.title);
    if (t.length < 2 || !said.includes(` ${t.join(" ")} `)) continue;
    if (t.length > best) { best = t.length; hits = []; }
    if (t.length === best) hits.push(p);
  }
  if (hits.length) {
    if (hits.some((p) => p.id === currentId)) return { here: true };
    const near = hits.filter((p) => p.workspaceId === current?.workspaceId);
    const pool = near.length ? near : hits;
    const same = surah ? [] : pool.filter((p) => p.surah === current?.surah);
    const left = same.length ? same : pool;
    return left.length === 1 ? { page: left[0] } : { several: left, titled: true };
  }
  /* Sent to another sūrah, without a title we know. The page that is open is
     not the one they mean, and must not be changed in its place. */
  if (going && surah && surah !== current?.surah) {
    const near = inSurah.filter((p) => p.workspaceId === current?.workspaceId);
    const pool = near.length ? near : inSurah;
    return !pool.length ? { none: "surah" } : pool.length === 1 ? { page: pool[0] } : { several: pool, titled: false };
  }
  return current ? { here: true } : { none: "page" };
}
