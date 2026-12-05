/** Where the Youth Majlis way in (/youth-majlis/join) may send someone next: only back into the portal. */
export function safeNext(n: unknown): string {
  return typeof n === "string" && /^\/youth-majlis(\/|\?|$)/.test(n) ? n.slice(0, 500) : "/youth-majlis";
}
