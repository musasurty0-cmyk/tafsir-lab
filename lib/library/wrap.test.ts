import { describe, expect, it } from "vitest";
import { chunkParas, cleanBookHtml, forTranslation, headingInEnglish, splitBlocks, wrapWords, needsEnglish, unvowelled } from "./wrap";

describe("wrapWords (stored Library books)", () => {
  it("numbers commentary words in order and leaves quoted āyāt and notes alone", () => {
    const { html, words } = wrapWords(
      '<h4>غريب الكلمات</h4><p>قال تعالى: <span class="q">﴿ٱللَّهُ ٱلصَّمَدُ﴾</span> أي السيد</p><div class="fn"><p>يُنظر: تفسير ابن جرير</p></div>',
    );
    expect(words).toEqual(["غريب", "الكلمات", "قال", "تعالى:", "أي", "السيد"]);
    expect(html).toContain('<span class="lr-w" data-w="0">غريب</span>');
    expect(html).toContain('<span class="lr-w" data-w="5">السيد</span>');
    expect(html).toContain('<span class="q">﴿ٱللَّهُ ٱلصَّمَدُ﴾</span>');
    expect(html).toContain("<p>يُنظر: تفسير ابن جرير</p>");
  });

  it("drops any tag it does not expect, attributes and all", () => {
    const { html } = wrapWords('<p>نص<img src=x onerror="alert(1)"><script>alert(2)</script><a href="javascript:x">رابط</a></p>');
    expect(html).not.toMatch(/<img|<script|<a |onerror|javascript:/);
    expect(html).toContain("نص");
  });

  it("cleaning keeps the allowed tags and drops the rest", () => {
    expect(cleanBookHtml('<p>نص<img src=x onerror="a()"><span class="q">﴿ق﴾</span></p>')).toBe('<p>نص<span class="q">﴿ق﴾</span></p>');
  });

  it("gives the gloss the unescaped word", () => {
    const { words } = wrapWords("<p>أ&amp;ب</p>");
    expect(words).toEqual(["أ&ب"]);
  });

  it("splits a passage into its top-level blocks", () => {
    const b = splitBlocks('<h4>غريب الكلمات</h4><p>أ <span class="q">﴿ق﴾</span> ب</p><div class="fn"><p>يُنظر</p></div>');
    expect(b.map((x) => x.kind)).toEqual(["h4", "p", "fn"]);
    expect(b[1].html).toBe('أ <span class="q">﴿ق﴾</span> ب');
    expect(b[2].html).toBe("<p>يُنظر</p>");
    expect(headingInEnglish(b[0].html)).toBe("Uncommon words");
  });

  it("takes the āyāt out of a paragraph before it is translated", () => {
    const t = forTranslation('قال تعالى: <span class="q">﴿ٱللَّهُ ٱلصَّمَدُ﴾</span> أي: <span class="lr-w" data-w="3">السيد</span>');
    expect(t.text).toBe("قال تعالى: ⟦1⟧ أي: السيد");
    expect(t.quotes).toEqual(["﴿ٱللَّهُ ٱلصَّمَدُ﴾"]);
  });

  it("groups paragraphs into requests the same way every time", () => {
    expect(chunkParas([200, 300, 2100, 50, 50])).toEqual([[0, 1], [2, 4]]);
    expect(chunkParas([2395, 10])).toEqual([[0, 0], [1, 1]]);
    expect(chunkParas(new Array(10).fill(10))).toEqual([[0, 7], [8, 9]]);
  });
});

describe("needsEnglish", () => {
  it("sends paragraphs and the headings that have no fixed English", () => {
    const b = splitBlocks('<h4>شَرْحُ الـمُفْرَدَاتِ:</h4><p>نص</p><h4>إيجازُ الحَذْفِ فِي <span class="q">﴿بِسۡمِ﴾</span>:</h4><div class="fn"><p>(1) مصدر</p></div>');
    expect(b.map(needsEnglish)).toEqual([false, true, true, false]);
    expect(headingInEnglish(b[0].html)).toBe("The words explained");
  });
  it("drops only the vowel marks", () => expect(unvowelled("الـمَدْحُ ⟦1⟧ (2)")).toBe("المدح ⟦1⟧ (2)"));
});
