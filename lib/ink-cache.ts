/**
 * The last ink read of each Mushaf page, kept on this device, so a page with a
 * lot of handwriting shows it the moment it opens instead of after the
 * download.
 *
 * This is a picture, not a copy to edit. DrawingCanvas paints it only until
 * the server's reply for that page arrives, never merges it into the strokes
 * it saves, and so a stale picture can at worst show for a moment what has
 * since been erased elsewhere. A page of handwriting can run to several
 * megabytes, which is past what localStorage holds, so it lives in IndexedDB.
 * Everything here fails quietly: without storage the page simply waits for the
 * server, as it always did.
 */

const DB_NAME = "tl-ink-cache";
const STORE = "pages";
const KEEP = 40;                       // pages kept per device, most recent first

type Entry<S> = { key: string; at: number; strokes: S[] };

let dbp: Promise<IDBDatabase | null> | null = null;
function db(): Promise<IDBDatabase | null> {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const s = req.result.createObjectStore(STORE, { keyPath: "key" });
        s.createIndex("at", "at");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbp;
}

export const inkCacheKey = (room: string, mushafPage: number) => `${room}|canvas|${mushafPage}`;

export async function readInkCache<S>(key: string): Promise<S[] | null> {
  const d = await db();
  if (!d) return null;
  return new Promise((resolve) => {
    try {
      const req = d.transaction(STORE, "readonly").objectStore(STORE).get(key);
      req.onsuccess = () => resolve((req.result as Entry<S> | undefined)?.strokes ?? null);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

/* Writes are coalesced per key: the poll can answer every 15 seconds, and a
   page of handwriting is too large to store that often for nothing. */
const pending = new Map<string, unknown[]>();
let timer: ReturnType<typeof setTimeout> | null = null;

export function writeInkCache<S>(key: string, strokes: S[]) {
  pending.set(key, strokes as unknown[]);
  if (timer) return;
  timer = setTimeout(flush, 1500);
}

async function flush() {
  timer = null;
  const batch = [...pending.entries()];
  pending.clear();
  const d = await db();
  if (!d) return;
  try {
    const tx = d.transaction(STORE, "readwrite");
    const s = tx.objectStore(STORE);
    const now = Date.now();
    for (const [key, strokes] of batch) s.put({ key, at: now, strokes });
    // Only the most recent pages are kept.
    const keys: { key: string; at: number }[] = [];
    const cur = s.index("at").openCursor(null, "prev");
    cur.onsuccess = () => {
      const c = cur.result;
      if (!c) return;
      keys.push({ key: (c.value as Entry<unknown>).key, at: (c.value as Entry<unknown>).at });
      if (keys.length > KEEP) s.delete(c.primaryKey);
      c.continue();
    };
  } catch { /* storage full or unavailable: the page just waits for the server */ }
}
