/** Shared by server and client components (no "use client"). */
/** Mark the target words in an example (with text weight too, never colour alone). */
export function highlight(ar: string, target?: string[]) {
  if (!target?.length) return ar;
  const parts = ar.split(/(\s+)/);
  return parts.map((w, i) => {
    const bare = w.replace(/[.,،؟!«»]/g, "");
    return target.includes(bare) ? <mark key={i} className="ac-hl" style={{ fontWeight: 700 }}>{w}</mark> : <span key={i}>{w}</span>;
  });
}
