import type { ReactNode } from "react";
import type { Metadata } from "next";
import "@/components/arabic-course/arabic.css";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import Shell from "@/components/arabic-course/Shell";

export const metadata: Metadata = { title: "Arabic · TafsirLab" };
export const dynamic = "force-dynamic";

export default async function ArabicLayout({ children }: { children: ReactNode }) {
  const { userId } = await getSession();
  const s = await Learner.settings(userId);
  return <Shell fontScale={s.prefs.fontScale} lineHeight={s.prefs.lineHeight}>{children}</Shell>;
}
