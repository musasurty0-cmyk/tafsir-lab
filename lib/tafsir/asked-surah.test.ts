/**
 * Lab AI answers on any subject. These hold the cases where it did not: a
 * question that shared a word with a sūrah, or said "verse", was answered from
 * inside that sūrah alone.
 */
import { describe, expect, it } from "vitest";
import { keptToSurah, listedSurah } from "@/lib/tafsir/asked-surah";
import { surahsNamed } from "@/lib/tafsir/surah-names";
import { isAsking, parsePlan } from "@/lib/tafsir/llm";

const OPEN = "An-Naba";
const said = (content: string) => [{ role: "user" as const, content }];

const ANY_SUBJECT = [
  "How do I make tawbah?", "What are the signs of Yawm al-Qiyamah?", "Is a talaq said in anger valid?",
  "How do I have ikhlas in my worship?", "Who were the Quraysh?", "What do Muslims believe about al-Qadr?",
  "Is Jumuah obligatory for travellers?", "How many rakahs is qiyam al-layl?", "When does al-Fajr end?",
  "Which verse talks about fasting?", "Which surah mentions Dhul Qarnayn?", "What is the verse of the throne about?",
  "Is this allowed: praying in shoes?", "Who was Abu Hanifa?", "What is the meaning of zakah?",
];

describe("keptToSurah", () => {
  it.each(ANY_SUBJECT)("leaves %s open, with or without the model", async (q) => {
    expect(await keptToSurah(q, [], OPEN, null)).toBeNull();
    expect(await keptToSurah(q, [], OPEN, undefined)).toBeNull();
  });
  it("keeps a question about what a sūrah contains to it", async () => {
    expect(await keptToSurah("What are the main themes in An-Naba?", [], undefined, 78)).toBe(78);
    expect(await keptToSurah("What are the main themes in An-Naba?", [], undefined, undefined)).toBe(78);
    expect(await keptToSurah("What is the message of Al-Ikhlas?", [], OPEN, 112)).toBe(112);
    expect(await keptToSurah("What are the themes of this surah?", [], OPEN, undefined)).toBe(78);
  });
  it("does not take a sūrah nobody mentioned from the model", async () => {
    expect(await keptToSurah("What are the themes of An-Naba?", [], undefined, 67)).toBeNull();
    expect(await keptToSurah("How should I be patient?", [], undefined, 103)).toBeNull();
    // It said this of the page that happened to be open.
    expect(await keptToSurah("How should I be patient when tested?", [], OPEN, 78)).toBeNull();
  });
  it("follows a question that leaves the sūrah out", async () => {
    expect(await keptToSurah("What are the main themes?", [], OPEN, 78)).toBe(78);
    expect(await keptToSurah("What are its themes?", said("When was Al-Mulk revealed?"), OPEN, 67)).toBe(67);
  });
  it("lets the model decide that a named sūrah is not the subject", async () => {
    expect(await keptToSurah("Do I recite al-Fatihah behind the imam?", [], OPEN, null)).toBeNull();
  });
  it("lets two sūrahs be compared", async () => {
    expect(await keptToSurah("Compare the themes of An-Naba and Al-Mulk", [], OPEN, 78)).toBeNull();
    expect(await keptToSurah("What is common to surahs naba and mulk?", [], OPEN, 78)).toBeNull();
  });
  it("takes 'this sūrah' as the one being talked about before the one open", async () => {
    expect(await keptToSurah("What are the themes of this surah?", said("When was Al-Mulk revealed?"), OPEN, 67)).toBe(67);
  });
});

describe("listedSurah", () => {
  it("lists the hadith that mention a sūrah", async () => {
    expect(await listedSurah("give me all the ahadiths mentioning surah naba", [], undefined)).toBe(78);
    expect(await listedSurah("Which hadith mention An-Naba?", [], OPEN)).toBe(78);
    expect(await listedSurah("Are there any hadith about this surah?", [], OPEN)).toBe(78);
    expect(await listedSurah("virtues of surah al-ikhlas", [], OPEN)).toBe(112);
    expect(await listedSurah("hadith about surah ya sin", [], OPEN)).toBe(36);
    expect(await listedSurah("hadith about surah al ikhlas", [], OPEN)).toBe(112);
  });
  it.each([
    "Hadith about tawbah", "Hadith on ikhlas", "Hadith about the verse of the throne", "Hadith about patience",
    "What hadith are there about Yawm al-Qiyamah?", "Hadith on reciting surah al-kahf on Friday",
    "Which hadith explain the mountains in An-Naba?", "Virtues of fasting this month",
  ])("searches the subject for %s", async (q) => {
    expect(await listedSurah(q, [], OPEN)).toBeNull();
  });
});

it("does not take a question for small talk", () => {
  expect(isAsking("Who was Imam al-Ghazali?")).toBe(true);
  expect(isAsking("explain the pillars of hajj")).toBe(true);
  for (const talk of ["thanks, that was helpful", "What can you do?", "who are you", "How are you?", "nice"]) {
    expect(isAsking(talk)).toBe(false);
  }
});

it("does not take Allah's name for Sūrah al-Aʿlā", async () => {
  expect(await surahsNamed("What does Allah say about patience?")).toEqual([]);
  expect(await listedSurah("Hadith about Allah", [], OPEN)).toBeNull();
  expect(await surahsNamed("themes of surah al-ala")).toEqual([{ number: 87, sure: true }]);
});

it("says which names may only be words", async () => {
  expect(await surahsNamed("How do I make tawbah?")).toEqual([{ number: 9, sure: false }]);
  expect(await surahsNamed("What is surah tawbah about?")).toEqual([{ number: 9, sure: true }]);
});

it("reads the plan's sūrah and whether the subject is modern", () => {
  expect(parsePlan("KIND: LOOKUP\nARABIC: مقاصد سورة النبأ\nSURAH: 78\nMODERN: -")).toMatchObject({ surah: 78 });
  const p = parsePlan("KIND: LOOKUP\nARABIC: التلقيح الصناعي\nSURAH: -\nMODERN: YES");
  expect(p.surah).toBeNull();
  expect(p.modern).toBe(true);
  expect(parsePlan("KIND: LOOKUP\nARABIC: الصبر").surah).toBeUndefined();
});
