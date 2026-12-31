/**
 * /contact — reach the team.
 */

export const dynamic = "force-dynamic";

import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import ContactClient from "./ContactClient";

export default async function ContactRoute() {
  const { userId } = await getSession();

  const user = await db.user.findUnique({ where: { id: userId }, select: { name: true, email: true, avatarUrl: true } });

  return (
    <ContactClient
      user={user ? { name: user.name, avatarUrl: user.avatarUrl } : null}
      email={user?.email ?? ""}
    />
  );
}
