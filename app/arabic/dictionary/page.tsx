import { Suspense } from "react";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import Dictionary from "@/components/arabic-course/Dictionary";

export default async function DictionaryPage() {
  const { userId } = await getSession();
  const ws = await Learner.words(userId);
  const known = ws.flatMap((w) => [w.itemId, ...(w.quran ? [`q:${w.quran}`] : [])]);
  return <Suspense><Dictionary known={known} /></Suspense>;
}
