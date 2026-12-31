"use client";

/** /library: the shelf on its own page. A book opens at /library/<book>. */

import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import type { SidebarUser } from "@/components/AppSidebar";
import LibraryShelf from "@/components/library/LibraryShelf";
import { pushWithSplash } from "@/lib/nav-splash";

export default function LibraryClient({ user }: { user: SidebarUser | null }) {
  const router = useRouter();
  return (
    <AppShell user={user} title="Library." sub="Whole books of tafsīr, sūrah by sūrah. Four are read aloud, and the words being read follow along.">
      <div className="lib">
        <LibraryShelf onOpen={(id, place) => pushWithSplash(router, `/library/${id}${place ? `?s=${place.surah}` : ""}`)} />
      </div>
    </AppShell>
  );
}
