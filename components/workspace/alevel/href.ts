/** Where each place of an A-level workspace lives. Shared by server and client components. */

export type ALSection = "today" | "learn" | "curriculum" | "flashcards" | "lab" | "progress" | "settings";

export const alHref = (workspaceId: string, s: ALSection) =>
  s === "today" ? `/workspaces/${workspaceId}` : `/workspaces/${workspaceId}/alevel/${s}`;
