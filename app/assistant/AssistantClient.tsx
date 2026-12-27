"use client";

import { useRouter } from "next/navigation";
import LabChat from "@/components/lab/LabChat";

export default function AssistantClient({ owner }: { owner: string }) {
  const router = useRouter();
  return <LabChat alone owner={owner} pageId={null} place={null} onClose={() => router.push("/home")} />;
}
