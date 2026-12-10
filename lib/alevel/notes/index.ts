/**
 * The notes, keyed by objective id (one spec point each), with an optional
 * introduction per page (lib/alevel/spec.ts). Written for this app, in the
 * format described in ./parse.ts; parsed once per server instance.
 */

import { parse, type Block } from "./parse";
import { FILES } from "./files";

export interface NoteFile { intros?: Record<string, string>; points: Record<string, string> }
export type { Block };

const points = new Map<string, string>(), intros = new Map<string, string>();
for (const f of FILES) {
  /* Several files may add to one point (e.g. textbook sections the first notes didn't cover): they're joined in order. */
  for (const [k, v] of Object.entries(f.points)) points.set(k, points.has(k) ? `${points.get(k)}\n\n${v}` : v);
  for (const [k, v] of Object.entries(f.intros ?? {})) intros.set(k, v);
}
const cache = new Map<string, Block[]>();
function blocks(key: string, src: string | undefined): Block[] | null {
  if (!src) return null;
  const hit = cache.get(key);
  if (hit) return hit;
  const b = parse(src);
  cache.set(key, b);
  return b;
}

export const hasNotes = (objectiveId: string) => points.has(objectiveId);
export const notesFor = (objectiveId: string) => blocks(`p:${objectiveId}`, points.get(objectiveId));
export const introFor = (pageKey: string) => blocks(`i:${pageKey}`, intros.get(pageKey));
/** Every source, for the format test. */
export const allSources = () => [...[...points].map(([k, v]) => [k, v] as const), ...[...intros].map(([k, v]) => [`intro ${k}`, v] as const)];
