import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));

const raw = (id: string, book = "b1") => ({
  id, url: `https://qaf.ai/en/p/${id}`, turathUrl: `https://app.turath.io/book/1?page=${id}`,
  text: "نص", pages: [{ vol: "4", page: 233 }, { vol: "4", page: 234 }],
  book: { id: book, title: "Fayd al-Qadir" }, author: { name: "Abd al-Rauf al-Munawi" },
});
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "X-Request-Id": "r1" } });

type Seen = { url: string; body: Record<string, unknown> | null; auth: string | null };
let seen: Seen[];
let answer: (s: Seen) => Response;
let Q: typeof import("@/lib/qaf");

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("QAF_API_KEY", " test-key ");
  seen = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const s = {
      url, body: init.body ? JSON.parse(String(init.body)) : null,
      auth: new Headers(init.headers).get("authorization"),
    };
    seen.push(s);
    return answer(s);
  });
  Q = await import("@/lib/qaf");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("searchQaf", () => {
  it("returns passages with a citation a reader can follow", async () => {
    answer = () => json(200, { results: [raw("p1")] });
    const r = await Q.searchQaf({ query: "  الصبر   عند الصدمة " });
    expect(r.passages[0].sourceName).toBe("Fayd al-Qadir, Abd al-Rauf al-Munawi, vol. 4, p. 233");
    expect(r.within).toBeUndefined();
    expect(seen).toHaveLength(1);
    expect(seen[0].auth).toBe("Bearer test-key");
    // A field Qaf does not define is refused with a 422, so nothing extra goes.
    expect(seen[0].body).toEqual({
      query: "الصبر عند الصدمة", limit: 12, filters: { deathYearAH: { lt: 1400 } },
    });
  });

  it("limits the search to a scholar who was named", async () => {
    answer = (s) => s.url.includes("/catalog/")
      ? json(200, { candidates: [{ type: "author", id: 202, label: "Ibn Hajar al-Asqalani", matchScore: 1 }] })
      : json(200, { results: [raw("p1")] });
    const r = await Q.searchQaf({ query: "النية", author: "Ibn Hajar" });
    // Somebody the reader named is searched whenever they lived.
    expect(seen.at(-1)!.body!.filters).toEqual({ authorIds: [202] });
    expect(r.within).toBe("Ibn Hajar al-Asqalani");
  });

  it("does not mistake a similar name for the scholar", async () => {
    answer = (s) => s.url.includes("/catalog/")
      ? json(200, { candidates: [{ type: "author", id: 9, label: "Somebody Else", matchScore: 0.38 }] })
      : json(200, { results: [raw("p1")] });
    const r = await Q.searchQaf({ query: "النية", author: "Ibn Hajar" });
    expect(seen.at(-1)!.body!.filters).toEqual({ deathYearAH: { lt: 1400 } });
    expect(r.within).toBeUndefined();
  });

  it("searches everything, and does not claim otherwise, when the scholar's books have nothing", async () => {
    answer = (s) => s.url.includes("/catalog/")
      ? json(200, { candidates: [{ type: "author", id: 202, label: "Ibn Hajar", matchScore: 1 }] })
      : json(200, { results: (s.body?.filters as { authorIds?: unknown }).authorIds ? [] : [raw("p1")] });
    const r = await Q.searchQaf({ query: "النية", author: "Ibn Hajar" });
    expect(r.passages).toHaveLength(1);
    expect(r.within).toBeUndefined();
  });

  it("limits the search to the kind of book chosen", async () => {
    answer = () => json(200, { results: [raw("p1")] });
    await Q.searchQaf({ query: "القلب", scope: Q.asScope("arabic") });
    expect(seen[0].body!.filters).toMatchObject({ genres: Q.SCOPES.arabic });
    expect(Q.asScope("constructor")).toBeUndefined();
  });

  it("ignores a book that is not by the scholar named", async () => {
    answer = (s) => s.url.includes("type=book")
      ? json(200, { candidates: [{ type: "book", id: "b9", label: "Another", authorId: 7, matchScore: 1 }] })
      : s.url.includes("type=author")
        ? json(200, { candidates: [{ type: "author", id: 202, label: "Ibn Hajar", matchScore: 1 }] })
        : json(200, { results: [raw("p1")] });
    await Q.searchQaf({ query: "النية", author: "Ibn Hajar", book: "Something" });
    expect(seen.at(-1)!.body!.filters).toEqual({ authorIds: [202] });
  });

  it("stops asking once the week is used up", async () => {
    answer = () => json(429, { data: { reason: "week", retryAfter: 90000 } });
    await expect(Q.searchQaf({ query: "أ" })).rejects.toMatchObject({ problem: "week" });
    await expect(Q.searchQaf({ query: "ب" })).rejects.toMatchObject({ problem: "week" });
    expect(seen).toHaveLength(1);
  });

  it("does not retry a refused key", async () => {
    answer = () => json(401, { code: "UNAUTHORIZED" });
    const err = await Q.searchQaf({ query: "أ" }).catch((e: unknown) => e);
    expect(err).toMatchObject({ problem: "key" });
    expect(String(err)).not.toContain("test-key");
    expect(seen).toHaveLength(1);
  });

  it("drops a link that is not https", () => {
    expect(Q.toPassage({ ...raw("p1"), url: "javascript:alert(1)" }).url).toBe("");
  });
});

describe("chooseMix", () => {
  const q = (...books: string[]) => books.map((b, i) => Q.toPassage(raw(`p${i}`, b)));
  it("shares evenly when a verse has its own tafsīr", () => {
    const m = Q.chooseMix(q("a", "b", "c", "d"), [1, 2, 3, 4], { room: 6, within: false });
    expect([m.qaf.length, m.own.length]).toEqual([3, 3]);
  });
  it("gives Qaf every place when there is no verse", () => {
    expect(Q.chooseMix(q("a", "b", "c", "d", "e", "f", "g"), [], { room: 6, within: false }).qaf).toHaveLength(6);
  });
  it("keeps one book from crowding out the rest, unless it was asked for", () => {
    const many = q("a", "a", "a", "a", "b");
    expect(Q.chooseMix(many, [], { room: 6, within: false }).qaf).toHaveLength(3);
    expect(Q.chooseMix(many, [], { room: 6, within: true }).qaf).toHaveLength(5);
  });
  it("does not fill a named scholar's empty places with somebody else", () => {
    expect(Q.chooseMix(q("a"), [1, 2, 3], { room: 6, within: true }).own).toEqual([1, 2]);
  });
  it("is the verse's own tafsīr alone when Qaf gave nothing", () => {
    expect(Q.chooseMix([], [1, 2, 3, 4, 5, 6, 7], { room: 4, within: false }).own).toEqual([1, 2, 3, 4]);
  });
});
