import { describe, expect, it } from "vitest";
import type { QafPassage } from "@/lib/qaf";
import { asksForHadith, hadithMentioning, holding, openingsIn, pastedArabic, restoreQuotes, entriesOf, matnOf, surahHadithQueries, verdictIn, withoutMarks, writeList } from "@/lib/tafsir/hadith-search";
import { calledBy } from "@/lib/tafsir/surah-called";

const p = (id: string, book: string, text: string): QafPassage =>
  ({ id, book, text, bookId: book, author: "", at: "", sourceName: book, url: "", printedUrl: "" });

const HAIR = "عَنِ ابْنِ عَبَّاسٍ قَالَ: قَالَ أَبُو بَكْرٍ: يَا رَسُولَ اللَّهِ أَرَاكَ قَدْ شِبْتَ، قَالَ: «شَيَّبَتْنِي هُودٌ، وَالْوَاقِعَةُ، وَالْمُرْسَلَاتُ، وَعَمَّ يَتَسَاءَلُونَ، وَإِذَا الشَّمْسُ كُوِّرَتْ»";
const EID = "عن ابن عباس أن النبي ﷺ كان يقرأ في العيدين بـ ﴿عم يتساءلون﴾ و﴿والشمس وضحاها﴾ في صلاته";

describe("hadithMentioning", () => {
  it("finds the sūrah by its opening words, one entry a report, best book first", () => {
    const found = hadithMentioning(78, [
      p("1", "Mirqat al-Mafatih", HAIR), p("2", "Sunan al-Tirmidhi", HAIR), p("3", "Musnad al-Bazzar", EID),
    ], 9);
    expect(found.map((f) => f.passage.id)).toEqual(["2", "3"]);
    expect(found[0].also).toEqual(["Mirqat al-Mafatih"]);
  });
  it("leaves out chapter headings, and the editor's verse numbers", () => {
    expect(hadithMentioning(78, [p("1", "Sahih al-Bukhari", "سورة ﴿عم يتساءلون﴾ قال مجاهد: ﴿لا يرجون حسابا﴾ لا يخافونه، وقال ابن عباس: ﴿وهاجا﴾ مضيئا")], 9)).toEqual([]);
    expect(hadithMentioning(11, [p("1", "Sunan Abi Dawud", "سألت أم سلمة كيف كان رسول الله يقرأ هذه الآية ﴿إنه عمل غير صالح﴾ [هود: ٤٦] فقالت قرأها كذا")], 9)).toEqual([]);
  });
  it("does not take the prophet Hūd, or the news, for a sūrah", () => {
    expect(hadithMentioning(11, [p("1", "Musnad Ahmad", "ذكر قوم هود وما أصابهم من الريح حين كذبوا نبيهم فأهلكهم الله جميعا")], 9)).toEqual([]);
    expect(hadithMentioning(78, [p("1", "Musnad Ahmad", "فلما جاءه النبأ خرج إلى الناس فحمد الله وأثنى عليه ثم قال أما بعد")], 9)).toEqual([]);
  });
  it("quotes only the report asked about from a page of several", () => {
    const [f] = hadithMentioning(78, [p("1", "Musnad al-Bazzar", `٤٨٠٧ - حدثنا فلان عن فلان في الصوم. ٤٨٠٨ - ${EID} ٤٨٠٩ - حدثنا آخر في الحجامة`)], 9);
    expect(f.excerpt).toContain("العيدين");
    expect(f.excerpt).not.toContain("الحجامة");
    expect(f.excerpt).not.toContain("الصوم");
  });
});

it("finds a pasted hadith whatever its vowels and marks", () => {
  const found = holding("شيبتني هود والواقعة والمرسلات وعم يتساءلون", [p("1", "A", HAIR), p("2", "B", EID)], 6);
  expect(found.map((f) => f.passage.id)).toEqual(["1"]);
});

it("says which sūrahs the opening words are", () => {
  expect(openingsIn(HAIR)).toEqual([{ words: "عم يتساءلون", surah: 78 }, { words: "إذا الشمس كورت", surah: 81 }]);
});

it("keeps what was said of a report's soundness with the report", () => {
  const judged = `وعن ابن عباس أن النبي ﷺ كان يقرأ في العيدين بـ ﴿عم يتساءلون﴾ [النبأ: ١] و﴿والشمس وضحاها﴾ رواه البزار وفيه أيوب بن سيار وهو ضعيف`;
  const found = hadithMentioning(78, [p("1", "Musnad al-Bazzar", EID), p("2", "Majma' al-Zawa'id", judged)], 6);
  expect(found.map((f) => [f.passage.id, f.report])).toEqual([["1", 1], ["2", 1]]);
});

it("finds the judgement in a passage, and none where there is none", () => {
  expect(verdictIn("«كَانَ يَقْرَأُ فِي الْعِيدَيْنِ» رَوَاهُ الْبَزَّارُ، وَفِيهِ أَيُّوبُ بْنُ سَيَّارٍ وَهُوَ ضَعِيفٌ")).toBe("رواه البزار، وفيه أيوب بن سيار وهو ضعيف");
  expect(verdictIn(EID)).toBeUndefined();
});

describe("restoreQuotes", () => {
  it("gives a quotation the book's own spelling, without footnote numbers", () => {
    const book = "قَالَ (٣): «شَيَّبَتْنِي هُودٌ، وَالْوَاقِعَةُ (١)، وَالْمُرْسَلَاتُ»";
    const bare = withoutMarks(book);
    expect(bare).toBe("قال: «شيبتني هود، والواقعة، والمرسلات»");
    expect(restoreQuotes("He said «شيبتني هود، والواقعة، والمرسلات» [1].", [book]))
      .toEqual({ text: "He said «شَيَّبَتْنِي هُودٌ، وَالْوَاقِعَةُ، وَالْمُرْسَلَاتُ» [1].", loose: 0 });
  });
  it("counts Arabic that is in none of the passages", () => {
    const made = "من قرأ هذه السورة دخل الجنة";
    expect(restoreQuotes(made, [HAIR])).toEqual({ text: made, loose: 1 });
  });
});

it("tells a pasted text from a question written in Arabic", () => {
  expect(pastedArabic(`The Prophet ﷺ replied, «شَيَّبَتْنِي هُودٌ وَالْوَاقِعَةُ وَالْمُرْسَلَاتُ»`)).toContain("هُودٌ");
  expect(pastedArabic("ما معنى الصبر في القرآن الكريم")).toBeNull();
  expect(pastedArabic("what does عم يتساءلون mean")).toBeNull();
  expect(pastedArabic("What are the main themes in An-Naba?")).toBeNull();
});

it("knows a question about hadith", () => {
  for (const q of ["give me all the ahadiths mentioning surah naba", "Which ḥadīth mention An-Naba?", "virtues of surah mulk"]) expect(asksForHadith(q)).toBe(true);
  expect(asksForHadith("What are the main themes in An-Naba?")).toBe(false);
});

it("has a name to search by for every sūrah", () => {
  for (let n = 1; n <= 114; n++) {
    expect(calledBy(n).titles.length, String(n)).toBeGreaterThan(0);
    expect(surahHadithQueries(n).every((x) => !x.query.includes("undefined"))).toBe(true);
  }
  expect(surahHadithQueries(78)[0].query).toBe("عم يتساءلون");
});

it("takes the report without the chain before it", () => {
  const long = "٤٨٠٨- حَدَّثنا مُحَمَّدُ بْنَ الْمُثَنَّى، قَال: حَدَّثنا أَيُّوبُ بْنُ سَيَّارٍ عَنْ يَعْقُوبَ بْنِ زَيْدٍ، عَنِ ابْنِ عَبَّاسٍ، (رضي الله عنهما)، أَنَّ النَّبيَّ ﷺ كَانَ يَقْرَأُ فِي الْعِيدَيْنِ بِـ ﴿عَمَّ يَتَسَاءَلُونَ﴾، وَ﴿وَالشَّمْسِ وضحاها﴾ .";
  const m = withoutMarks(matnOf(long, 78));
  expect(m.startsWith("عن ابن عباس")).toBe(true);
  expect(m).toContain("وضحاها");
  expect(withoutMarks(matnOf(HAIR, 78))).toContain("قال أبو بكر: يا رسول الله أراك قد شبت");
  expect(withoutMarks(matnOf(HAIR, 78))).toContain("كورت");
});

describe("writeList", () => {
  const found = hadithMentioning(78, [p("1", "Musnad al-Bazzar = al-Bahr", EID), p("2", "Sunan al-Tirmidhi", HAIR)], 6);
  async function* says(...parts: string[]) { yield* parts; }
  async function* fails(): AsyncGenerator<string> { yield "1T| The first.\n2T| half"; throw new Error("429"); }
  const all = async (en: AsyncIterable<string>, onFail = () => {}) => {
    let out = ""; for await (const x of writeList("An-Naba", 78, entriesOf(found), en, onFail)) out += x; return out;
  };
  it("puts each line of English under its own report", async () => {
    const out = await all(says("1T| The fi", "rst.\n2T| The sec", "ond."));
    expect(out.indexOf("The first.")).toBeLessThan(out.indexOf("[2]"));
    expect(out.indexOf("The second.")).toBeGreaterThan(out.indexOf("[2]"));
    expect(out).toContain("### Musnad al-Bazzar [");
  });
  it("still gives the reports when the English fails", async () => {
    let failed = false;
    const out = await all(fails(), () => { failed = true; });
    expect(failed).toBe(true);
    expect(out).toContain("[1]"); expect(out).toContain("[2]"); expect(out).toContain("The first.");
  });
});

it("never puts one report's grading over another", () => {
  const muslim = "عن أبي هريرة قال: قال رسول الله ﷺ: «احشدوا فإني سأقرأ عليكم ثلث القرآن. فقرأ ﴿قل هو الله أحد﴾ ثم دخل، فقال بعضنا لبعض: إني أرى هذا خبر جاءه من السماء»";
  const weak = "وعن جابر قال: قال رسول الله ﷺ: «﴿قل هو الله أحد﴾ تعدل ثلث القرآن». رواه البزار عن شيخه مفرج بن شجاع وهو ضعيف";
  const e = entriesOf(hadithMentioning(112, [p("1", "Sahih Muslim", muslim), p("2", "Majma' al-Zawa'id", weak)]));
  expect(e[0].book).toBe("Sahih Muslim");
  expect(e[0].verdict).toBeUndefined();
});

it("quotes a saying to its end, and turns reversed marks the right way", () => {
  const m = matnOf("عن البراء، قال: كان رجل يقرأ سورة الكهف فغشيته سحابة، فقال:»تلك السكينة نزلت للقرآن«. رواه مسلم", 18);
  expect(m).toContain("«تلك السكينة نزلت للقرآن»");
  expect(m).not.toContain("رواه");
});

it("takes a judgement only from after the report, and only a real one", () => {
  const e = (text: string) => entriesOf(hadithMentioning(56, [p("1", "Shu'ab al-Iman", text)]))[0];
  const report = "عن جابر بن سمرة قال: كان رسول الله ﷺ يقرأ في صلاة الفجر بالواقعة ونحوها من السور";
  expect(e(`حديث قطبة بن مالك حديث حسن صحيح. ${report}.`).verdict).toBeUndefined();
  expect(e(`${report}. وعن أنس قال: سمعت رجلا يذكر شيئا. رواه البزار وهو ضعيف`).verdict).toBeUndefined();
  expect(e(`${report}. ذكره الواحدي بإسناده عن مجاهد وأنه كان ينهى عن المنكر`).verdict).toBeUndefined();
  expect(e(`${report}. رواه أحمد ورجاله رجال الصحيح`).verdict?.arabic).toContain("رجاله رجال الصحيح");
});

it("does not give a report the judgement on the hadith after it", () => {
  const text = "عن ابن مسعود قال: قال رسول الله ﷺ: «من قرأ سورة الواقعة كل ليلة لم تصبه فاقة أبدا». الترمذي، عن ابن عباس قال: قال أبو بكر: يا رسول الله قد شبت. قال أبو عيسى: هذا حديث حسن غريب";
  expect(entriesOf(hadithMentioning(56, [p("1", "al-Ahkam al-Wusta", text)]))[0].verdict).toBeUndefined();
});
