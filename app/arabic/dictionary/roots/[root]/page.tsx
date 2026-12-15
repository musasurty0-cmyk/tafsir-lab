import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import RootView from "@/components/arabic-course/RootView";
import { getSession } from "@/lib/session";
import * as Dict from "@/lib/services/arabic-course/dictionary";

export default async function RootPage({ params }: { params: Promise<{ root: string }> }) {
  const { root } = await params;
  const { userId } = await getSession();
  const f = await Dict.rootFamily(userId, decodeURIComponent(root));
  if (!f) notFound();
  return (
    <div className="ac-page">
      <header className="ac-top">
        <Link transitionTypes={["nav-back"]} href="/arabic/dictionary" className="ac-circle" aria-label="Back"><ChevronLeft /></Link>
        <div className="ac-top__title"><b>Dictionary</b></div><span />
      </header>
      <RootView root={f.root} total={f.total} verbs={f.verbs} nouns={f.nouns} />
    </div>
  );
}
