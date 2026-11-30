/**
 * TafsirLab realtime server — one room per workspace page (room id = pageId).
 *
 * A Cloudflare Worker with one Durable Object per room, built on PartyServer.
 * It replaces the hosted PartyKit server, which shut down on 23 Oct 2026 and
 * deleted its projects; from then on every client sat at "Connecting…" then
 * "Offline". The URL shape is unchanged (/parties/main/<pageId>), because the
 * binding is named Main.
 *
 * Two kinds of connections share each room:
 *
 *   • Yjs provider connections (TipTap's YProvider) — speak binary
 *     y-protocol messages, handled by y-partyserver's YServer. The document
 *     is kept in Durable Object storage so late joiners get all of it. A room
 *     that comes up empty is seeded by the first client from the page's saved
 *     database copy (PageEditor), so nothing depends on this store surviving.
 *
 *   • App connections (lib/collab/useRoom's PartySocket) — speak JSON:
 *     presence-update / stroke-segment / stroke-complete / ping.
 *
 * And plain requests to /parties/main/<pageId>/ink: the page's handwriting,
 * which lives in the room's own storage (party/ink.ts) rather than in the
 * database.
 *
 * JSON traffic must NEVER reach Yjs provider connections (their handler
 * expects binary and chokes on strings), so connections that have spoken JSON
 * are tracked as "app" connections and presence + strokes go only to those.
 */

import { getServerByName, routePartykitRequest, type Connection, type Lobby, type WSMessage } from "partyserver";
import { YServer } from "y-partyserver";
import * as Y from "yjs";
import { jwtVerify } from "jose";
import type { IncomingMessage, PresenceData } from "./types";
import { TRASH_DAYS, ensureInk, importInk, inkStats, inkSummary, loadInk, purgeTrash, readInk, restoreTrash, saveInk, strokesOf, trashSummary, wipeInk, type InkCache } from "./ink";

/** The worker's bindings (worker-configuration.d.ts, from `wrangler types`)
 *  plus the secret shared with the Vercel app, which mints the tokens
 *  (app/api/pages/[pageId]/collab-token). Secrets are set with
 *  `wrangler secret put`, so they are not in the generated types. */
type RoomEnv = Env & { COLLAB_SECRET?: string; SESSION_SECRET?: string; FILES?: R2Bucket };

/** Durable Object storage holds values up to 2 MB; keep clear of it. */
const MAX_SNAPSHOT = 1_900_000;

/** What a connection carries across hibernation, beside y-partyserver's own keys. */
type ConnState = { tlApp?: boolean; tlPresence?: PresenceData } & Record<string, unknown>;
const stateOf = (c: Connection) => (c.state ?? {}) as ConnState;

export class TafsirRoom extends YServer {
  /* Hibernation: between messages the room sleeps and is not billed. On the
     free plan room time is a daily budget, and an awake room was charged for
     every second a tab sat open on it. Nothing may live only in memory now,
     because a sleeping room forgets it: presence and "this is an app socket"
     ride on each connection's own state (which survives), the document is
     reloaded by onLoad, and y-partyserver already keeps awareness the same
     way. Its debounced save holds the room awake until it has run. */
  static options = { hibernate: true };

  /** Live presence, by connection id: read from the connections themselves. */
  private presence(): Record<string, PresenceData> {
    const out: Record<string, PresenceData> = {};
    for (const c of this.getConnections()) { const p = stateOf(c).tlPresence; if (p) out[c.id] = p; }
    return out;
  }
  /** Mark a connection as an app socket (it has sent JSON), with its presence if given. */
  private markApp(c: Connection, presence?: PresenceData) {
    c.setState((prev: unknown) => ({ ...((prev ?? {}) as ConnState), tlApp: true, ...(presence ? { tlPresence: presence } : {}) }));
  }

  // ── Yjs persistence ─────────────────────────────────────────────────────────

  async onLoad() {
    const saved = await this.ctx.storage.get<Uint8Array>("ydoc");
    if (!saved) return;
    const doc = new Y.Doc();
    Y.applyUpdate(doc, saved);
    return doc;
  }

  async onSave() {
    const update = Y.encodeStateAsUpdate(this.document);
    /* Too large to store: skip rather than fail. The page's database copy is
       the source of truth and re-seeds an empty room. */
    if (update.byteLength > MAX_SNAPSHOT) return;
    await this.ctx.storage.put("ydoc", update);
  }

  /** Send a JSON payload to every app connection (optionally excluding one). */
  private sendToApp(payload: string, excludeId?: string) {
    for (const conn of this.getConnections()) {
      if (conn.id === excludeId) continue;
      if (!stateOf(conn).tlApp) continue;
      try { conn.send(payload); } catch { /* connection mid-close */ }
    }
  }

  private presenceSyncPayload(): string {
    return JSON.stringify({
      type:     "presence-sync",
      presence: this.presence(),
    });
  }

  // ── Ink (party/ink.ts) ─────────────────────────────────────────────────────

  private inkReady = false;
  /** The room's ink in memory (party/ink.ts): heads on wake, strokes (by bucket) when first needed. */
  private inkMem: InkCache | null = null;
  private txn = <T,>(fn: () => T): T => this.ctx.storage.transactionSync(fn);
  private inkSql() {
    const sql = this.ctx.storage.sql;
    if (!this.inkReady) { ensureInk(sql); this.inkReady = true; }
    return sql;
  }
  private inkCache(): InkCache {
    return this.inkMem ??= loadInk(this.inkSql());
  }

  /** GET/POST /parties/main/<pageId>/ink — reached only through inkGate, which
   *  verified the token and set who is asking. */
  async onRequest(req: Request): Promise<Response> {
    if (!new URL(req.url).pathname.endsWith("/ink")) return new Response("Not found", { status: 404 });
    const me = {
      uid:      req.headers.get("x-tl-uid") ?? "",
      name:     req.headers.get("x-tl-name") ?? "",
      canWrite: req.headers.get("x-tl-write") === "1",
      canvasWrite: req.headers.get("x-tl-canvas") !== "0",
    };
    if (!me.uid) return new Response("Unauthorised", { status: 401 });
    const sql = this.inkSql();
    if (req.method === "GET") {
      const q = new URL(req.url).searchParams;
      // ?surface=canvas&mp=<Mushaf page>, or ?surface=editor: only that part of the page's ink.
      const surface = q.get("surface");
      const mp = q.get("mp");
      const scope = surface === "canvas" || surface === "editor"
        ? { surface: surface as "canvas" | "editor", ...(mp !== null && /^-?\d+$/.test(mp) ? { mushafPage: Number(mp) } : {}) }
        : undefined;
      return readInk(sql, this.inkCache(), me, q.get("mine"), q.get("others"), this.txn, scope);
    }
    if (req.method === "POST") {
      let body: unknown;
      try { body = JSON.parse(await req.text()); } catch { return new Response("Bad JSON", { status: 400 }); }
      // All of one save, or none of it.
      const cache = this.inkCache();
      let res: Response;
      try {
        strokesOf(sql, cache, this.txn);   // loaded (and moved to buckets) before the save's own transaction
        res = this.ctx.storage.transactionSync(() => saveInk(sql, cache, me, body));
      } catch (e) {
        this.inkMem = null;   // storage rolled back; the copy may not have, so read it again
        throw e;
      }
      if (cache.trashed) await this.armTrashPurge(cache);
      return res;
    }
    return new Response("Method not allowed", { status: 405 });
  }

  /** Admin (the app, via /ink-admin): replace an author's ink with a copy. */
  /**
   * Admin: forget the live document, so the next person to open the page
   * seeds it from the database copy (PageEditor seeds an empty room). For
   * when the app rewrites a page's saved text, e.g. tidying a paste. Refused
   * while anyone is connected: emptying a document under an open editor
   * would show it blank, and its next save would write that to the database.
   */
  async docReset(): Promise<"reset" | "busy"> {
    if ([...this.getConnections()].length > 0) return "busy";
    this.document.transact(() => {
      const fragment = this.document.getXmlFragment("default");
      if (fragment.length) fragment.delete(0, fragment.length);
    });
    await this.ctx.storage.delete("ydoc");
    return "reset";
  }

  async inkImport(author: string, name: string, updated: number, strokes: { id: string; surface?: string }[]): Promise<number> {
    const sql = this.inkSql();
    const cache = this.inkCache();
    try {
      strokesOf(sql, cache, this.txn);
      return this.ctx.storage.transactionSync(() => importInk(sql, cache, author, name, updated, strokes));
    }
    catch (e) { this.inkMem = null; throw e; }
  }
  /** Admin: remove one author's ink, or all of it (a deleted page). Into the bin, not gone (party/ink.ts). */
  async inkWipe(author?: string): Promise<void> {
    const sql = this.inkSql();
    const cache = this.inkCache();
    try { this.ctx.storage.transactionSync(() => wipeInk(sql, cache, author)); }
    catch (e) { this.inkMem = null; throw e; }
    if (cache.trashed) await this.armTrashPurge(cache);
  }
  /** Admin: what is in the bin, counts only. */
  async inkTrash() {
    return trashSummary(this.inkSql());
  }
  /** Admin: put strokes from the bin back (an author's, removed since a time, for a reason). */
  async inkRestore(opts: { author?: string; since?: number; why?: string }) {
    const sql = this.inkSql();
    const cache = this.inkCache();
    try {
      strokesOf(sql, cache, this.txn);
      return this.ctx.storage.transactionSync(() => restoreTrash(sql, cache, opts));
    } catch (e) { this.inkMem = null; throw e; }
  }

  /* The bin's clear-out. One alarm per room, set when something first goes
     in and re-set for the next item due; a room that is never opened again
     (a deleted page) still wakes once to empty it. */
  private async armTrashPurge(cache: InkCache): Promise<void> {
    cache.trashed = false;
    try {
      if ((await this.ctx.storage.getAlarm()) === null) {
        await this.ctx.storage.setAlarm(Date.now() + (TRASH_DAYS + 1) * 86_400_000);
      }
    } catch (e) { console.error("[ink] could not set the bin's alarm", e); }
  }
  async onAlarm(): Promise<void> {
    const next = purgeTrash(this.inkSql());
    if (next !== null) await this.ctx.storage.setAlarm(next);
  }
  /** Admin: aggregate numbers only (party/ink.ts inkStats). */
  async inkStats() {
    return inkStats(this.inkSql(), this.inkCache(), this.txn);
  }
  /** Admin: what is stored, to check a copy. */
  async inkSummary() {
    return inkSummary(this.inkSql(), this.inkCache(), this.txn);
  }

  // ── Incoming messages ───────────────────────────────────────────────────────

  onMessage(sender: Connection, message: WSMessage) {
    // Binary = Yjs sync and awareness; "__YPS:" strings are YServer's own.
    if (typeof message !== "string" || message.startsWith("__YPS:")) {
      this.handleMessage(sender, message);
      return;
    }

    let msg: IncomingMessage;
    try {
      msg = JSON.parse(message) as IncomingMessage;
    } catch {
      return; // ignore malformed messages
    }

    // Any JSON message marks this connection as an app socket.
    const isNewAppConn = !stateOf(sender).tlApp;

    // Heartbeat: the client pings periodically so it can detect a silently
    // dropped (half-open) connection when no pong comes back.
    if (msg.type === "ping") {
      if (isNewAppConn) this.markApp(sender);
      try { sender.send(JSON.stringify({ type: "pong" })); } catch { /* ignore */ }
      return;
    }

    if (msg.type === "presence-update") {
      this.markApp(sender, msg.data);
      // Full map to everyone (including sender — confirms registration).
      this.sendToApp(this.presenceSyncPayload());
      return;
    }

    // A first-time app socket that opened with a stroke still deserves the
    // current presence map.
    if (isNewAppConn) {
      this.markApp(sender);
      try { sender.send(this.presenceSyncPayload()); } catch { /* ignore */ }
    }

    if (msg.type === "stroke-segment" || msg.type === "stroke-complete") {
      // Relay strokes to all other app peers, tagged with the sender's
      // connection id so receivers can track per-peer in-progress strokes.
      this.sendToApp(JSON.stringify({ ...msg, connectionId: sender.id }), sender.id);
    }
  }

  // ── Connection close ────────────────────────────────────────────────────────

  onClose(conn: Connection, code: number, reason: string, wasClean: boolean) {
    super.onClose(conn, code, reason, wasClean); // drops its Yjs awareness
    // A closed connection is no longer listed, so it drops out of presence by itself.
    if (stateOf(conn).tlPresence) {
      this.sendToApp(JSON.stringify({ type: "presence-leave", connectionId: conn.id }));
    }
  }
}

/**
 * Connection gate. Runs before the socket upgrades, so an unauthorised peer
 * never reaches the room and never joins the Yjs document.
 *
 * The client attaches a `?token=` minted by /api/pages/[pageId]/collab-token,
 * which only issues one after a workspace-membership check. It must verify
 * against the shared secret AND name this room, so a token for one page
 * cannot be replayed against another.
 *
 * Fails CLOSED: no secret configured, or a token that is missing, invalid,
 * expired or for another room, and the connection is refused.
 */
async function gate(req: Request, lobby: Lobby, env: RoomEnv): Promise<Response | void> {
  const deny = (why: string) => new Response(why, { status: 401 });
  const secret = env.COLLAB_SECRET || env.SESSION_SECRET;
  if (!secret) return deny("collab secret not configured");

  const token = new URL(req.url).searchParams.get("token");
  if (!token) return deny("missing token");
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
    if (payload.room !== lobby.name) return deny("token is for a different page");
  } catch {
    return deny("invalid or expired token");
  }
}

/**
 * Ink request gate. The browser reads and saves a page's ink here directly,
 * with the same short-lived token the live connection uses (minted after a
 * workspace-membership check). Verified here, then who is asking travels to
 * the room in headers this sets, never ones the caller sent. Only /ink is
 * open to plain requests; anything else is refused.
 */
async function inkGate(req: Request, lobby: Lobby, env: RoomEnv): Promise<Response | Request> {
  if (!new URL(req.url).pathname.endsWith("/ink")) return new Response("Not found", { status: 404 });
  const secret = env.COLLAB_SECRET || env.SESSION_SECRET;
  if (!secret) return new Response("collab secret not configured", { status: 401 });
  const token = new URL(req.url).searchParams.get("token");
  if (!token) return new Response("missing token", { status: 401 });
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
    if (payload.room !== lobby.name || typeof payload.uid !== "string") return new Response("token is for a different page", { status: 401 });
    const headers = new Headers(req.headers);
    for (const k of ["x-tl-uid", "x-tl-name", "x-tl-write", "x-tl-canvas"]) headers.delete(k);
    headers.set("x-tl-uid", payload.uid);
    headers.set("x-tl-name", typeof payload.name === "string" ? payload.name : "");
    // Every member writes (workspaces.service capabilitiesFor: writeContent).
    headers.set("x-tl-write", ["owner", "admin", "member"].includes(String(payload.role)) ? "1" : "0");
    // With private boards, the shared board's Mushaf ink is the admins' alone.
    headers.set("x-tl-canvas", payload.canvasWrite === false ? "0" : "1");
    return new Request(req, { headers });
  } catch {
    return new Response("invalid or expired token", { status: 401 });
  }
}

/** The app's own origins, which may read ink from the browser. */
const INK_ORIGINS = /^(https:\/\/(www\.)?tafsir-lab\.com|https:\/\/tafsir-[a-z0-9-]+\.vercel\.app|http:\/\/localhost:\d+)$/;
function withCors(res: Response, origin: string | null): Response {
  if (!origin || !INK_ORIGINS.test(origin)) return res;
  const out = new Response(res.body, res);
  out.headers.set("Access-Control-Allow-Origin", origin);
  out.headers.set("Vary", "Origin");
  return out;
}

/**
 * POST /ink-admin — the app's own operations on ink, signed with the shared
 * secret and an `admin: "ink"` claim (a page token cannot do this):
 *   { op: "wipe",    pages: string[], author?: string }  a deleted page, workspace or account
 *   { op: "import",  page, author, name, updated, strokes }  the copy from the database
 *   { op: "summary", pages: string[] }  what is stored, to check the copy
 *   { op: "doc-reset", pages: string[] }  forget the live text, to re-seed from the database
 *   { op: "ids",     pages: string[] }  each room's Durable Object id (to read usage reports)
 *   { op: "trash",   pages: string[] }  what each room's recycle bin holds, counts only
 *   { op: "restore", page, author?, since?, why? }  put erased or wiped ink back
 */
async function inkAdmin(req: Request, env: RoomEnv): Promise<Response> {
  const secret = env.COLLAB_SECRET || env.SESSION_SECRET;
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  if (!secret || !token) return new Response("Unauthorised", { status: 401 });
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
    if (payload.admin !== "ink") return new Response("Forbidden", { status: 403 });
  } catch {
    return new Response("invalid or expired token", { status: 401 });
  }
  const b = await req.json() as {
    op?: string; pages?: string[]; page?: string; author?: string; name?: string; updated?: number; since?: number; why?: string;
    strokes?: { id: string; surface?: string }[];
  };
  const room = (id: string) => getServerByName(env.Main, id);
  if (b.op === "wipe" && Array.isArray(b.pages)) {
    for (const id of b.pages) await (await room(id)).inkWipe(b.author || undefined);
    return Response.json({ ok: true, pages: b.pages.length });
  }
  if (b.op === "import" && b.page && b.author && Array.isArray(b.strokes)) {
    const n = await (await room(b.page)).inkImport(b.author, b.name ?? "", Number(b.updated) || Date.now(), b.strokes);
    return Response.json({ ok: true, strokes: n });
  }
  if (b.op === "doc-reset" && Array.isArray(b.pages)) {
    const out: Record<string, string> = {};
    for (const id of b.pages) out[id] = await (await room(id)).docReset();
    return Response.json(out);
  }
  // Which Durable Object holds each room: Cloudflare's usage reports only give
  // object ids, and this is the only way to put a page name to one. Read-only.
  if (b.op === "ids" && Array.isArray(b.pages)) {
    return Response.json(Object.fromEntries(b.pages.slice(0, 2000).map((id) => [id, env.Main.idFromName(id).toString()])));
  }
  if (b.op === "stats" && typeof b.page === "string") {
    return Response.json(await (await room(b.page)).inkStats());
  }
  // The bin (party/ink.ts): counts only, and putting strokes back.
  if (b.op === "trash" && Array.isArray(b.pages)) {
    const out: Record<string, unknown> = {};
    for (const id of b.pages) out[id] = await (await room(id)).inkTrash();
    return Response.json(out);
  }
  if (b.op === "restore" && typeof b.page === "string") {
    return Response.json(await (await room(b.page)).inkRestore({ author: b.author || undefined, since: Number(b.since) || 0, why: b.why || undefined }));
  }
  if (b.op === "summary" && Array.isArray(b.pages)) {
    const out: Record<string, unknown> = {};
    for (const id of b.pages) out[id] = await (await room(id)).inkSummary();
    return Response.json(out);
  }
  return new Response("Bad request", { status: 400 });
}

/**
 * GET /media/<name> — a public file for the website (the launch page's film).
 *
 * From the same R2 bucket as the private papers, but only keys under
 * "public/" can be reached here, and nothing else in the bucket can. R2 has
 * no egress charge, which is why the film is not served from the app (Vercel
 * bandwidth) or the repository. Byte ranges are honoured so a video starts
 * playing at once and can be scrubbed.
 */
async function serveMedia(req: Request, env: RoomEnv, name: string): Promise<Response> {
  if (!env.FILES) return new Response("Not available", { status: 503 });
  const key = `public/${name}`;
  const headers = new Headers({
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=86400",
    "Access-Control-Allow-Origin": "*",
    "X-Content-Type-Options": "nosniff",
  });
  // A miss says so to any origin too: without the header the browser reports a CORS failure, not a 404.
  const missing = () => new Response("Not found", { status: 404, headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" } });
  if (req.method === "HEAD") {
    const head = await env.FILES.head(key);
    if (!head) return missing();
    head.writeHttpMetadata(headers);
    headers.set("ETag", head.httpEtag);
    headers.set("Content-Length", String(head.size));
    return new Response(null, { headers });
  }
  const wantsRange = req.headers.has("Range");
  const obj = await env.FILES.get(key, wantsRange ? { range: req.headers } : undefined);
  if (!obj) return missing();
  obj.writeHttpMetadata(headers);
  headers.set("ETag", obj.httpEtag);
  const r = obj.range as { offset?: number; length?: number; suffix?: number } | undefined;
  if (wantsRange && r) {
    const offset = r.suffix != null ? obj.size - r.suffix : r.offset ?? 0;
    const length = r.suffix != null ? r.suffix : r.length ?? obj.size - offset;
    headers.set("Content-Range", `bytes ${offset}-${offset + length - 1}/${obj.size}`);
    headers.set("Content-Length", String(length));
    return new Response(obj.body, { status: 206, headers });
  }
  headers.set("Content-Length", String(obj.size));
  return new Response(obj.body, { headers });
}

/**
 * GET /files/<key>?token=… — a private file (the /dunya A-level papers).
 *
 * The bucket is not public. The Vercel app, after its own password check,
 * signs a token naming exactly one key for a couple of minutes, with the same
 * secret the realtime tokens use; this checks it and streams the file. A
 * token for one file cannot fetch another, and an old link stops working.
 */
async function serveFile(req: Request, env: RoomEnv, key: string): Promise<Response> {
  const secret = env.COLLAB_SECRET || env.SESSION_SECRET;
  if (!secret || !env.FILES) return new Response("Not available", { status: 503 });
  const token = new URL(req.url).searchParams.get("token");
  if (!token) return new Response("Missing token", { status: 401 });
  let name = key.split("/").pop() ?? "file.pdf";
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
    if (payload.file !== key) return new Response("Token is for another file", { status: 403 });
    // The app names the file for whoever saves it ("Biology Test 08 - Enzymes.pdf").
    if (typeof payload.name === "string" && payload.name) name = payload.name.slice(0, 150);
  } catch {
    return new Response("Invalid or expired link", { status: 401 });
  }
  const obj = await env.FILES.get(key);
  if (!obj) return new Response("Not found", { status: 404 });
  const download = new URL(req.url).searchParams.get("download") === "1";
  const ascii = name.replace(/[^\x20-\x7e]/g, "").replace(/["\\]/g, "") || "file.pdf";
  return new Response(obj.body, {
    headers: {
      "Content-Type": obj.httpMetadata?.contentType ?? "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/* Prep packs for the Youth Majlis, uploaded by an organiser straight from
   the browser: a PDF can be bigger than the app's 4.5 MB request limit, so
   it never passes through Vercel. The app signs a token naming one key under
   "youth-majlis/" and the most bytes it may hold, for ten minutes. */
const PACK_PREFIX = "youth-majlis/";
const PACK_MAX = 50 * 1024 * 1024;

async function uploadFile(req: Request, env: RoomEnv, key: string): Promise<Response> {
  const secret = env.COLLAB_SECRET || env.SESSION_SECRET;
  if (!secret || !env.FILES) return new Response("Not available", { status: 503 });
  if (!key.startsWith(PACK_PREFIX)) return new Response("Forbidden", { status: 403 });
  const token = new URL(req.url).searchParams.get("token");
  if (!token) return new Response("Missing token", { status: 401 });
  let max = 0;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
    if (payload.upload !== key) return new Response("Token is for another file", { status: 403 });
    max = Math.min(PACK_MAX, Number(payload.max) || 0);
  } catch {
    return new Response("Invalid or expired link", { status: 401 });
  }
  // Refused before reading the body, so an oversized upload costs nothing.
  const length = Number(req.headers.get("Content-Length"));
  if (!length || length > max) return new Response("Too large", { status: 413 });
  const body = await req.arrayBuffer();
  if (body.byteLength > max) return new Response("Too large", { status: 413 });
  const head = new Uint8Array(body, 0, Math.min(5, body.byteLength));
  if (String.fromCharCode(...head) !== "%PDF-") return new Response("Not a PDF", { status: 415 });
  await env.FILES.put(key, body, { httpMetadata: { contentType: "application/pdf" } });
  return Response.json({ ok: true, bytes: body.byteLength });
}

/** POST /files-admin: the app checking or removing prep packs it uploaded ({ op, keys }). */
async function filesAdmin(req: Request, env: RoomEnv): Promise<Response> {
  const secret = env.COLLAB_SECRET || env.SESSION_SECRET;
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  if (!secret || !token || !env.FILES) return new Response("Unauthorised", { status: 401 });
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
    if (payload.admin !== "files") return new Response("Forbidden", { status: 403 });
  } catch {
    return new Response("invalid or expired token", { status: 401 });
  }
  const b = await req.json() as { op?: string; keys?: unknown };
  const keys = Array.isArray(b.keys) ? b.keys.filter((k): k is string => typeof k === "string" && k.startsWith(PACK_PREFIX)).slice(0, 100) : [];
  if (b.op === "head") {
    const out: Record<string, number | null> = {};
    for (const k of keys) out[k] = (await env.FILES.head(k))?.size ?? null;
    return Response.json(out);
  }
  if (b.op === "delete") {
    if (keys.length) await env.FILES.delete(keys);
    return Response.json({ ok: true, deleted: keys.length });
  }
  return new Response("Bad request", { status: 400 });
}

export default {
  async fetch(req: Request, env: RoomEnv): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === "GET" && url.pathname.startsWith("/files/")) {
      const key = decodeURIComponent(url.pathname.slice("/files/".length));
      if (!/^[a-z0-9][a-z0-9/_.-]{0,200}$/.test(key) || key.includes("..")) return new Response("Bad key", { status: 400 });
      return serveFile(req, env, key);
    }
    if (req.method === "POST" && url.pathname === "/ink-admin") return inkAdmin(req, env);
    if (req.method === "POST" && url.pathname === "/files-admin") return filesAdmin(req, env);
    if (url.pathname.startsWith("/upload/")) {
      const origin = req.headers.get("Origin");
      if (req.method === "OPTIONS") {
        return withCors(new Response(null, { status: 204, headers: {
          "Access-Control-Allow-Methods": "PUT, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
        } }), origin);
      }
      const key = decodeURIComponent(url.pathname.slice("/upload/".length));
      if (req.method !== "PUT" || !/^[a-z0-9][a-z0-9/_.-]{0,200}$/.test(key) || key.includes("..")) {
        return withCors(new Response("Bad request", { status: 400 }), origin);
      }
      return withCors(await uploadFile(req, env, key), origin);
    }
    if ((req.method === "GET" || req.method === "HEAD") && url.pathname.startsWith("/media/")) {
      const name = decodeURIComponent(url.pathname.slice("/media/".length));
      // Up to five folders deep (library/<book>/times/<sūrah>.json), each part plain.
      if (!/^[a-z0-9][a-z0-9._-]{0,80}(\/[a-z0-9][a-z0-9._-]{0,80}){0,4}$/.test(name) || name.includes("..")) return new Response("Bad name", { status: 400 });
      return serveMedia(req, env, name);
    }

    const origin = req.headers.get("Origin");
    const isInk = url.pathname.endsWith("/ink");
    // Reads are plain GETs and saves are text/plain POSTs (no preflight, so a
    // save sent as the tab closes still goes), but answer one if it comes.
    if (isInk && req.method === "OPTIONS") {
      return withCors(new Response(null, { status: 204, headers: {
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400",
      } }), origin);
    }
    const res = (await routePartykitRequest(req, env, {
      onBeforeConnect: (r, lobby) => gate(r, lobby, env),
      onBeforeRequest: (r, lobby) => inkGate(r, lobby, env),
    })) ?? new Response("Not found", { status: 404 });
    return isInk ? withCors(res, origin) : res;
  },
} satisfies ExportedHandler<RoomEnv>;
