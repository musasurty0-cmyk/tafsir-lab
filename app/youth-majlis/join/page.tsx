/**
 * /youth-majlis/join: the first step for someone who opens a Youth Majlis
 * link before signing in. They are asked for the Youth Majlis password, not
 * the private-beta access code (api/youth-majlis/join), then sent to sign in
 * and on to the page they were trying to reach. Public: proxy.ts lets it
 * through without a session. Someone already signed in goes straight on.
 */
import { redirect } from "next/navigation";
import Gate from "@/components/youth-majlis/Gate";
import { getSessionOrNull } from "@/lib/session";
import { safeNext } from "@/lib/youth-majlis/join";

export const dynamic = "force-dynamic";

export default async function JoinYouthMajlis({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getSessionOrNull()) redirect(next);
  return (
    <Gate
      title="Youth Majlis."
      subtitle="Enter the Youth Majlis password, then sign in."
      mark={<span className="y-mark" aria-hidden>T</span>}
      joinNext={next}
    />
  );
}
