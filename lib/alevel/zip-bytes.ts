/**
 * Read files out of a .zip in the browser, as bytes: just enough of the
 * format for Anki exports. The browser's DecompressionStream inflates; the
 * file never leaves the device (only what is read from it is sent).
 */

const EOCD = 0x06054b50, CENTRAL = 0x02014b50, LOCAL = 0x04034b50;

async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export interface ZipEntry { path: string; read: () => Promise<Uint8Array>; size: number }

export function listZip(buf: ArrayBuffer): Map<string, ZipEntry> {
  const view = new DataView(buf), bytes = new Uint8Array(buf), utf8 = new TextDecoder("utf-8");
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65_557); i--) {
    if (view.getUint32(i, true) === EOCD) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("That file isn't an Anki export (it isn't a zip).");
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const out = new Map<string, ZipEntry>();
  for (let n = 0; n < count; n++) {
    if (view.getUint32(p, true) !== CENTRAL) throw new Error("The file's index is damaged.");
    const method = view.getUint16(p + 10, true);
    const compSize = view.getUint32(p + 20, true);
    const size = view.getUint32(p + 24, true);
    const nameLen = view.getUint16(p + 28, true), extraLen = view.getUint16(p + 30, true), noteLen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const path = utf8.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + noteLen;
    if (path.endsWith("/")) continue;
    out.set(path, {
      path, size,
      read: async () => {
        if (view.getUint32(local, true) !== LOCAL) throw new Error(`Can't read ${path}.`);
        const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
        const raw = bytes.subarray(start, start + compSize);
        if (method === 0) return raw;
        if (method === 8) return inflate(raw);
        throw new Error(`${path} is packed in a way this can't read.`);
      },
    });
  }
  return out;
}
