import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import * as Learner from "@/lib/services/arabic-course/learner";
import * as Content from "@/lib/services/arabic-course/content";
import SettingsForm from "@/components/arabic-course/SettingsForm";

export default async function SettingsPage() {
  const { userId } = await getSession();
  const [s, bms, words, cat, lex] = await Promise.all([
    Learner.settings(userId), db.arBookmark.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
    db.arWord.findMany({ where: { userId, bookmarked: true, removedAt: null } }), Content.catalog(), Content.lexicon(),
  ]);
  const list = [
    ...bms.map((b) => {
      if (b.kind === "lesson") { const l = cat.lessons.find((x) => x.id === b.ref); return { kind: "lesson", ref: b.ref, label: l?.titleEn ?? b.ref, href: `/arabic/lessons/${b.ref}` }; }
      if (b.kind === "rule") { const r = cat.rules.find((x) => x.id === b.ref); return { kind: "rule", ref: b.ref, label: r?.titleEn ?? b.ref, href: `/arabic/bank/grammar/rules/${b.ref}` }; }
      return { kind: b.kind, ref: b.ref, label: b.ref, href: `/arabic/books/${b.ref}` };
    }),
    ...words.map((w) => ({ kind: "word", ref: w.itemId, label: `${lex.get(w.itemId)?.lemma ?? w.itemId} · ${lex.get(w.itemId)?.gloss ?? ""}`, href: `/arabic/bank/vocabulary/${encodeURIComponent(w.itemId)}` })),
  ];
  return <SettingsForm initial={s} bookmarks={list} />;
}
