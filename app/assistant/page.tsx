/**
 * /assistant: Lab AI on a page of its own.
 */

export const dynamic = "force-dynamic";

import { getSession } from "@/lib/session";
import AssistantClient from "./AssistantClient";

export default async function AssistantRoute() {
  const { userId } = await getSession();
  return <AssistantClient owner={userId} />;
}
