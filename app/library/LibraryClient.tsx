"use client";

/** /library: the shelf on its own page. A book opens at /library/<book>. */

import { useRouter } from "next/navigation";
import AppShell, { type ShellStreak } from "@/components/AppShell";
import type { SidebarUser } from "@/components/AppSidebar";
import LibraryShelf from "@/components/library/LibraryShelf";
import { pushWithSplash } from "@/lib/nav-splash";

export default function LibraryClient({ user, streak }: { user: SidebarUser | null; streak: ShellStreak }) {
  const router = useRouter();
  return (
    <AppShell user={user} streak={streak}>
      <main className="lib">
        <header className="lib-head">
          <h1>Library.</h1>
          <p>Whole books of tafsīr, sūrah by sūrah. al-Muyassar and al-Mukhtaṣar are read aloud, and the āyah being explained follows along.</p>
        </header>
        <LibraryShelf onOpen={(id, place) => pushWithSplash(router, `/library/${id}${place ? `?s=${place.surah}` : ""}`)} />
      </main>
    </AppShell>
  );
}
