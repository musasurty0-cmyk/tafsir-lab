import { describe, expect, it } from "vitest";
import { cleanBookHtml, wrapWords } from "./wrap";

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
});
