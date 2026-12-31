"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { TAFSIR_LANGUAGE_NAMES } from "@/lib/tafsir/spa5k-catalog";
import { sanitizeTafsirHtml } from "@/lib/sanitize-html";

const TrashIcon = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
  </svg>
);

// ── Source catalog (shared across every block on the page) ────────────────

interface SourceMeta {
  slug:     string;
  name:     string;
  language: string;
}

let sourcesCache: Promise<SourceMeta[]> | null = null;

function loadSources(): Promise<SourceMeta[]> {
  if (!sourcesCache) {
    sourcesCache = fetch("/api/tafsir/sources")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { sources?: SourceMeta[] }) => d.sources ?? [])
      .catch(() => {
        sourcesCache = null; // allow a retry on the next mount
        return [];
      });
  }
  return sourcesCache;
}

// ── Component ──────────────────────────────────────────────────────────────

/* A whole entry can be very long: Ibn Kathīr on 61:4 opens with the Sūrah's
   introduction and ran to nearly two screens in the middle of a note, burying
   the writing around it. Past this height the entry is folded, faded at the
   foot, with a control to read the rest. Not stored: it opens per reader. */
const FOLD_PX = 320;

export default function TafsirBlockView({
  node,
  updateAttributes,
  deleteNode,
  selected,
}: NodeViewProps) {
  const { verseKey, contentHtml, sourceName, sourceSlug, partial, url } = node.attrs as {
    url?:        string;
    verseKey:    string;
    contentHtml: string;
    partial:     boolean;
    sourceName:  string;
    sourceSlug?: string;
  };
  const slug = sourceSlug || "ibn-kathir-en";
  const book = slug === "book";

  const [fetching,   setFetching]   = useState(() => !contentHtml);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [retryKey,   setRetryKey]   = useState(0);
  const [html,       setHtml]       = useState(contentHtml || "");
  const [sources,    setSources]    = useState<SourceMeta[]>([]);
  const contentRef = useRef<HTMLDivElement>(null);
  const [long, setLong] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    // Fold only when there is a real amount more to read, not a line or two.
    const check = () => setLong(el.scrollHeight > FOLD_PX + 120);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [html, fetching]);

  useEffect(() => {
    let alive = true;
    loadSources().then((s) => { if (alive) setSources(s); });
    return () => { alive = false; };
  }, []);

  /* `live` matters more here than in a display-only fetch: the success path
     calls updateAttributes(), which WRITES the commentary into the document.
     switchSource() clears contentHtml to re-trigger this effect, so picking a
     second source before the first replies would persist the first source's
     text under the second source's name — and it is saved, not just shown. */
  useEffect(() => {
    if (contentHtml) return;
    let live = true;
    setFetching(true);
    setFetchError(null);

    const urlKey = verseKey.replace(":", "_");
    fetch(`/api/tafsir/${urlKey}?sources=${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.statusText)))
      .then((data) => {
        if (!live) return;
        const entry = data.entries?.[0];
        if (entry?.notInWork) {
          throw new Error(`${entry.source?.name ?? sourceName} has no commentary on ${verseKey}. It comments on some āyāt only.`);
        }
        if (!entry || entry.error || (!entry.contentHtml && !entry.content)) {
          throw new Error("No tafsir found for this verse");
        }
        const resolved = entry.contentHtml
          || String(entry.content)
              .replace(/\n{2,}/g, "</p><p>")
              .replace(/\n/g, "<br />");
        setHtml(resolved);
        /* Write back the slug the entry actually came from, not just its name.
           Storing one without the other lets the two drift apart — the header
           then names one source while the picker is set to another. */
        updateAttributes({
          contentHtml: resolved,
          sourceName:  entry.source?.name ?? sourceName,
          sourceSlug:  entry.source?.slug ?? slug,
        });
      })
      .catch((e) => { if (live) setFetchError(e instanceof Error && e.message.includes("comments on some") ? e.message : "Could not load this tafsir."); })
      .finally(() => { if (live) setFetching(false); });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verseKey, slug, retryKey]);

  function switchSource(nextSlug: string) {
    const next = sources.find((s) => s.slug === nextSlug);
    setHtml("");
    // Clearing contentHtml re-triggers the fetch effect with the new slug
    updateAttributes({
      sourceSlug:  nextSlug,
      sourceName:  next?.name ?? sourceName,
      contentHtml: "",
    });
  }

  // Group by language — English and Arabic pinned first, the rest by size.
  const byLang = new Map<string, SourceMeta[]>();
  for (const s of sources) {
    if (!byLang.has(s.language)) byLang.set(s.language, []);
    byLang.get(s.language)!.push(s);
  }
  const langGroups = [...byLang.entries()].sort((a, b) => {
    const pin = (l: string) => (l === "en" ? 0 : l === "ar" ? 1 : 2);
    return pin(a[0]) - pin(b[0]) || b[1].length - a[1].length || a[0].localeCompare(b[0]);
  });

  return (
    <NodeViewWrapper>
      <div
        className="tafsir-block-node"
        data-selected={selected ? "true" : "false"}
        contentEditable={false}
      >
        {/* Drag handle */}
        <div className="tafsir-block-drag" data-drag-handle title="Drag to reorder">
          ⠿
        </div>

        <div className="tafsir-block-inner">
          {/* Header */}
          <div className="tafsir-block-head">
            <div className="tafsir-block-meta">
              {verseKey && <span className="tafsir-block-ref">{verseKey}</span>}
              {/* A book of its own has no other tafsīr to be switched to. */}
              {book ? (
                url && /^https:\/\//.test(url)
                  ? <a className="tafsir-block-book" href={url} target="_blank" rel="noopener noreferrer" title="Open the book" dir="auto">{sourceName}</a>
                  : <span className="tafsir-block-book" dir="auto">{sourceName}</span>
              ) : sources.length > 0 ? (
                <select
                  className="tafsir-block-source-select"
                  value={slug}
                  onChange={(e) => switchSource(e.target.value)}
                  title="Change tafsir source"
                >
                  {/* A <select> whose value matches none of its options does not
                      render empty — the browser silently displays the FIRST
                      option. So a block holding al-Saʿdī sat there calling
                      itself Ibn Kathīr whenever its source was missing from the
                      catalog: still loading, deactivated since, or embedded
                      from the drawer with content supplied up front (which
                      skips the fetch that would have corrected the name).
                      Always carry an option for what this block actually holds,
                      so the control cannot misreport it. */}
                  {!sources.some((s) => s.slug === slug) && (
                    <option value={slug}>{sourceName}</option>
                  )}
                  {langGroups.map(([lang, group]) => (
                    <optgroup key={lang} label={TAFSIR_LANGUAGE_NAMES[lang] ?? lang.toUpperCase()}>
                      {group.map((s) => (
                        <option key={s.slug} value={s.slug}>{s.name}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              ) : (
                <span className="tafsir-block-source">{sourceName}</span>
              )}
              {/* An excerpt must say it is one — including once the catalog has
                  loaded and the name moved into the picker, which is exactly
                  when the marker used to disappear. */}
              {partial && !book && <span className="tafsir-block-partial"> · excerpt</span>}
            </div>
            <button
              className="tafsir-block-tool tafsir-block-tool--danger"
              onClick={deleteNode}
              title="Remove tafsir block"
            >
              <TrashIcon />
            </button>
          </div>

          {/* Content */}
          {fetching && (
            <div className="tafsir-block-skeleton">
              <div className="tafsir-skeleton-line tafsir-skeleton-line--long" />
              <div className="tafsir-skeleton-line tafsir-skeleton-line--med" />
              <div className="tafsir-skeleton-line tafsir-skeleton-line--long" />
              <div className="tafsir-skeleton-line tafsir-skeleton-line--short" />
            </div>
          )}

          {!fetching && fetchError && (
            <div className="tafsir-block-error">
              <span>⚠ Could not load tafsir for {verseKey}</span>
              <span className="tafsir-block-error-detail">{fetchError}</span>
              <button
                className="tafsir-block-retry"
                onClick={() => setRetryKey((k) => k + 1)}
              >
                Retry
              </button>
            </div>
          )}

          {!fetching && !fetchError && html && (
            <div
              ref={contentRef}
              className="tafsir-block-content"
              dir="auto"
              data-folded={long && !open ? "true" : "false"}
              style={long && !open ? { maxHeight: FOLD_PX } : undefined}
              // Defense-in-depth: blocks persisted before server-side
              // sanitisation carry raw HTML in their attrs
              dangerouslySetInnerHTML={{ __html: sanitizeTafsirHtml(html) }}
            />
          )}
          {!fetching && !fetchError && long && (
            <button type="button" className="tafsir-block-more" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
              {open ? "Show less" : "Show all of it"}
            </button>
          )}
        </div>
      </div>
    </NodeViewWrapper>
  );
}
