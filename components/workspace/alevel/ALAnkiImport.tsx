"use client";

/**
 * Importing an Anki deck (.apkg, or a whole collection .colpkg). The file is
 * read here in the browser: the zip, the SQLite collection (sql.js), the
 * images (made smaller and kept inside the cards). Only newer Anki's packed
 * pieces go to the server, which unpacks them and keeps nothing. Then the
 * cards are sent in batches; a deck imported twice adds only what is new.
 */

import { useState } from "react";
import { listZip } from "@/lib/alevel/zip-bytes";
import { isZstd, mediaListFromJson, mediaListFromProto, readCollection, type AnkiCard } from "@/lib/alevel/anki";

type Result = { added: number; already: number; skipped: number; decks: number; images: number; missingImages: number; sounds: boolean };

const MAX_IMAGE = 3_000_000;
const BATCH_BYTES = 2_500_000;

async function shrink(bytes: Uint8Array, name: string): Promise<string | null> {
  const type = /\.png$/i.test(name) ? "image/png" : /\.gif$/i.test(name) ? "image/gif" : /\.webp$/i.test(name) ? "image/webp" : "image/jpeg";
  try {
    const bmp = await createImageBitmap(new Blob([bytes as BlobPart], { type }));
    const scale = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * scale)); canvas.height = Math.max(1, Math.round(bmp.height * scale));
    const g = canvas.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const webp = canvas.toDataURL("image/webp", 0.8);
    return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.82);
  } catch { return null; }
}

export default function ALAnkiImport({ workspaceId, onImported }: { workspaceId: string; onImported: () => void }) {
  const base = `/api/workspaces/${workspaceId}/alevel`;
  const [status, setStatus] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function unpack(bytes: Uint8Array): Promise<Uint8Array> {
    if (!isZstd(bytes)) return bytes;
    const res = await fetch(`${base}/anki/unpack`, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: bytes as BodyInit });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Part of the deck couldn't be unpacked.");
    return new Uint8Array(await res.arrayBuffer());
  }

  async function run(file: File) {
    setBusy(true); setError(null); setResult(null);
    try {
      setStatus("Opening the file…");
      const zip = listZip(await file.arrayBuffer());
      const name = ["collection.anki21b", "collection.anki21", "collection.anki2"].find((n) => zip.has(n));
      if (!name) throw new Error("That isn't an Anki export: there's no collection inside.");
      const raw = await unpack(await zip.get(name)!.read());

      setStatus("Reading the cards…");
      const initSqlJs = (await import("sql.js")).default;
      const SQL = await initSqlJs({ locateFile: () => "/alevel/sql-wasm.wasm" });
      const db = new SQL.Database(raw);
      const col = readCollection(db);
      db.close();
      if (!col.cards.length) throw new Error("No cards were found in that file.");

      /* Images: the ones the cards use, made smaller and kept inside them. */
      const mediaEntry = zip.get("media");
      const mediaRaw = mediaEntry ? await mediaEntry.read() : new Uint8Array();
      const list = isZstd(mediaRaw) ? mediaListFromProto(await unpack(mediaRaw)) : mediaListFromJson(new TextDecoder().decode(mediaRaw));
      const images = new Map<string, string>();
      let missing = 0, n = 0;
      for (const m of col.media) {
        n++;
        setStatus(`Images ${n} of ${col.media.size}…`);
        const entry = list.get(m) ?? list.get(decodeURIComponent(m));
        const z = entry ? zip.get(entry) : undefined;
        if (!z || z.size > MAX_IMAGE * 4) { missing++; continue; }
        const bytes = await unpack(await z.read());
        if (bytes.length > MAX_IMAGE) { missing++; continue; }
        const url = await shrink(bytes, m);
        if (url) images.set(m, url); else missing++;
      }
      const withImages = (html: string) => html.replace(/(<img[^>]+src=["']?)([^"'>]+)(["']?)/gi, (all, a: string, src: string, b: string) => {
        const url = images.get(src) ?? images.get(decodeURIComponent(src));
        return url ? `${a}${url}${b}` : "";
      });
      const sounds = col.cards.some((c) => /\[sound:/.test(c.front + c.back));

      /* Send, deck by deck, in batches small enough for one request. */
      const byDeck = new Map<string, AnkiCard[]>();
      for (const c of col.cards) byDeck.set(c.deck, [...(byDeck.get(c.deck) ?? []), c]);
      const total: Result = { added: 0, already: 0, skipped: col.skipped, decks: byDeck.size, images: images.size, missingImages: missing, sounds };
      let sent = 0;
      for (const [deck, cards] of byDeck) {
        let batch: object[] = [], size = 0;
        const flush = async () => {
          if (!batch.length) return;
          const res = await fetch(`${base}/cards/import`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ deck, created: col.created, cards: batch }) });
          const j = await res.json();
          if (!res.ok) throw new Error(j.error ?? "Part of the import didn't save.");
          total.added += j.added; total.already += j.already; total.skipped += j.skipped;
          sent += batch.length; batch = []; size = 0;
          setStatus(`Saved ${sent} of ${col.cards.length} cards…`);
        };
        for (const c of cards) {
          const item = { ...c, front: withImages(c.front), back: withImages(c.back) };
          const len = item.front.length + item.back.length + 300;
          if (batch.length && (size + len > BATCH_BYTES || batch.length >= 400)) await flush();
          batch.push(item); size += len;
        }
        await flush();
      }
      setResult(total); setStatus(null); onImported();
    } catch (e) {
      setError((e as Error).message); setStatus(null);
    } finally { setBusy(false); }
  }

  return (
    <section className="ax-section">
      <div className="ax-section-head"><h2 className="ax-h2">Import from Anki</h2></div>
      <p className="ax-note" style={{ marginTop: 0 }}>
        An exported deck (.apkg) or collection (.colpkg). Cards, decks, tags, images and where each card is in its schedule come across; sounds and the review-by-review history don&apos;t. Card templates never run as code.
      </p>
      <label className="ax-btn ax-btn--ink ax-file-pick" aria-disabled={busy || undefined}>
        {busy ? "Importing…" : "Choose a file"}
        <input type="file" accept=".apkg,.colpkg" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void run(f); }} />
      </label>
      {status && <p className="ax-note" aria-live="polite">{status}</p>}
      {error && <p className="ax-error" role="alert">{error}</p>}
      {result && (
        <p className="ax-note" aria-live="polite">
          {result.added} cards added{result.already ? `, ${result.already} already here` : ""} across {result.decks} {result.decks === 1 ? "deck" : "decks"}.
          {result.images ? ` ${result.images} images kept.` : ""}{result.missingImages ? ` ${result.missingImages} images couldn't be read.` : ""}
          {result.skipped ? ` ${result.skipped} cards skipped (empty or unreadable).` : ""}{result.sounds ? " Sounds were left out." : ""}
        </p>
      )}
    </section>
  );
}
