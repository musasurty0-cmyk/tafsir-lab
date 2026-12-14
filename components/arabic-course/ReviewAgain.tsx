"use client";
/** "Go Again": the same cards once more, as practice (the schedule is not changed twice in a row). */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { api } from "./hooks";

export default function ReviewAgain({ items, direction }: { items: string[]; direction: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button className="ac-btn" disabled={busy} aria-busy={busy} onClick={async () => {
      setBusy(true);
      try {
        const r = await api<{ session: { id: string } | null }>("review/start", { mode: "practice", items, direction, size: 0 });
        if (r.session) router.push("/arabic/review"); else setBusy(false);
      } catch { setBusy(false); }
    }}>Go Again <ArrowRight size={20} /></button>
  );
}
