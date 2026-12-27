"use client";

/**
 * WorkspaceSidebar — page navigator for a surah session.
 *
 * Changes:
 *   • "+" now opens an inline title input → real page creation.
 *   • Search clear button functional.
 *   • No disabled buttons remain.
 */

import { useT } from "@/lib/i18n/LocaleProvider";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, ChevronLeft, Search, X, Plus, Pencil, Trash2, FileText, Home, Database } from "lucide-react";
import type { Chapter } from "@/lib/types";
import type { ProgressStatus } from "@/lib/services/progress.service";
import type { MemberRole } from "@/lib/services/workspaces.service";
import Link from "next/link";

// ── Icons ──────────────────────────────────────────────────────────────────

const BookIcon = ({ size = 12 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 4h10a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/>
    <path d="M4 4v13a3 3 0 0 1 3-3h10"/>
  </svg>
);

// ── Progress dot ───────────────────────────────────────────────────────────

function GroupProgressDot({
  progress,
}: {
  progress: Record<string, { status: ProgressStatus; lastChangedBy: string }>;
}) {
  const all = Object.values(progress);
  if (all.length === 0) return null;
  const studied = all.filter((v) => v.status === "studied").length;
  const pending = all.filter((v) => v.status === "pending").length;
  const pct     = studied / all.length;

  let color = "var(--ink-4)";
  if (pct === 1) color = "var(--accent)";
  else if (pct > 0 || pending > 0) color = "oklch(0.62 0.11 70)";

  return (
    <span
      className="page-progress-dot"
      style={{ background: color }}
      title={`Group: ${studied}/${all.length} studied`}
    />
  );
}

// ── Types ──────────────────────────────────────────────────────────────────

interface PageSummary {
  /** True while the server has not yet confirmed this page. A pending row is
   *  deliberately NOT a link: its id is local, so prefetching or clicking it
   *  asks the server for a page that does not exist and blows up the render. */
  pending?:        boolean;
  id:              string;
  title:           string;
  orderIndex:      number;
  status:          string;
  isAdminAuthored: boolean;
  createdById:     string;
  createdAt:       Date;
  publishedAt:     Date | null;
  createdBy:       { id: string; name: string; avatarUrl: string | null };
  /** Notes that would be destroyed with this page. Absent on an optimistic
   *  row that the server has not confirmed yet. */
  _count?:         { notes: number };
}

interface Props {
  workspaceId:       string;
  workspaceName:     string;
  workspaceIcon?:    string | null;
  chapter:           Chapter;
  pages:             PageSummary[];
  activePageId:      string;
  /** Pages someone else has written on since this reader last saw them. */
  unread:            Set<string>;
  groupProgress:     Record<string, { status: ProgressStatus; lastChangedBy: string }>;
  personalProgress:  Record<string, ProgressStatus>;
  role:              MemberRole;
  /** Whether the current user may add/rename/delete pages (admins, or
   *  members when the workspace has enabled member page management). */
  canManagePages:    boolean;
  onPageSelect:      (pageId: string) => void;
  onPageRenamed:     (id: string, title: string) => void;
  onPageDeleted:     (id: string) => void;
  /** Optimistic insert, so a new page appears in the tree on the same tick
   *  the user submits rather than after the round-trip. */
  onPageCreated:     (page: PageSummary) => void;
  onPageCreateFailed:(tempId: string) => void;
  collapsed?:        boolean;
  onToggleCollapse?: () => void;
}

// ── PageRow ────────────────────────────────────────────────────────────────

function PageRow({
  page, isActive, unread, workspaceId, chapter, groupProgress, showActions, onRenamed, onDeleted,
}: {
  page:          PageSummary;
  isActive:      boolean;
  unread:        boolean;
  workspaceId:   string;
  chapter:       Chapter;
  groupProgress: Record<string, { status: ProgressStatus; lastChangedBy: string }>;
  activePageId:  string;
  showActions:   boolean;
  onRenamed:     (id: string, title: string) => void;
  onDeleted:     (id: string) => void;
}) {
  const router = useRouter();
  const href   = `/workspaces/${workspaceId}/surahs/${chapter.id}/pages/${page.id}`;

  const [editing,      setEditing]      = useState(false);
  const [draft,        setDraft]        = useState(page.title);
  const [saving,       setSaving]       = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting,     setDeleting]     = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function startEdit(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    setDraft(page.title);
    setEditing(true);
    setTimeout(() => { inputRef.current?.focus(); inputRef.current?.select(); }, 20);
  }

  async function commitRename() {
    const trimmed = draft.trim();
    setEditing(false);
    if (!trimmed || trimmed === page.title) { setDraft(page.title); return; }
    setSaving(true);
    try {
      const res = await fetch(`/api/pages/${page.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      });
      if (res.ok) { onRenamed(page.id, trimmed); }
      else        { setDraft(page.title); }
    } catch { setDraft(page.title); }
    finally { setSaving(false); }
  }

  async function confirmAndDelete(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    if (!confirmDelete) { setConfirmDelete(true); return; }
    setDeleting(true);
    try {
      await fetch(`/api/pages/${page.id}`, { method: "DELETE" });
      onDeleted(page.id);
      if (isActive) router.push(`/workspaces/${workspaceId}`);
    } finally { setDeleting(false); setConfirmDelete(false); }
  }

  if (editing) {
    return (
      <div className="tree-row tree-row--editing" data-active={isActive ? "true" : "false"}>
        <input
          ref={inputRef}
          className="tree-row-rename-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitRename}
          onKeyDown={(e) => {
            if (e.key === "Enter")  e.currentTarget.blur();
            if (e.key === "Escape") { setEditing(false); setDraft(page.title); }
          }}
          disabled={saving}
        />
      </div>
    );
  }

  /* Pending: shown immediately so creation feels instant, but inert until the
     server answers — no link, no prefetch, no rename or delete actions. */
  if (page.pending) {
    return (
      <div className="tree-row tree-row--pending" aria-busy="true">
        <FileText size={13} strokeWidth={1.6} className="tree-row-icon" aria-hidden />
        <span className="tree-label">{page.title}</span>
        <span className="tree-row-pending-dot" aria-label="Creating…" />
      </div>
    );
  }

  return (
    <div className="tree-row tree-row--with-actions" data-active={isActive ? "true" : "false"}>
      <Link href={href} prefetch className="tree-row-link">
        <FileText size={13} strokeWidth={1.6} className="tree-row-icon" aria-hidden />
        <span className="tree-label">{page.title}</span>
        {unread && <span className="unread-dot" role="img" aria-label="New notes" title="New notes" />}
        {Object.keys(groupProgress).length > 0 && (
          <GroupProgressDot progress={groupProgress} />
        )}
      </Link>

      {showActions && (
        <div className="tree-row-actions">
          <button
            className="tree-row-action-btn"
            title="Rename"
            onClick={startEdit}
          >
            <Pencil size={11} />
          </button>
          <button
            className={`tree-row-action-btn${confirmDelete ? " tree-row-action-btn--danger" : ""}`}
            /* Name what goes with it. Deleting a page cascades to every note
               on it, and the confirmation used to say only "click again" — so
               the one irreversible action in the sidebar was also the least
               informative. Selections already warn with real numbers. */
            title={
              confirmDelete
                ? page._count?.notes
                  ? `Click again to delete this page and its ${page._count.notes} note${page._count.notes === 1 ? "" : "s"}`
                  : "Click again to confirm delete"
                : "Delete"
            }
            onClick={confirmAndDelete}
            disabled={deleting}
            onBlur={() => setConfirmDelete(false)}
          >
            <Trash2 size={11} />
          </button>
        </div>
      )}
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────

export default function WorkspaceSidebar({
  workspaceId,
  workspaceName,
  workspaceIcon: _workspaceIcon,
  chapter,
  pages,
  activePageId,
  unread,
  groupProgress,
  personalProgress: _personalProgress,
  role: _role,
  canManagePages,
  onPageSelect: _onPageSelect,
  onPageRenamed,
  onPageDeleted,
  onPageCreated,
  onPageCreateFailed,
  collapsed = false,
  onToggleCollapse,
}: Props) {
  const router = useRouter();
  const t = useT();

  const [query,        setQuery]        = useState("");
  const [creatingPage, setCreatingPage] = useState(false);
  const [newTitle,     setNewTitle]     = useState("");
  const [saving,       setSaving]       = useState(false);
  const [createError,  setCreateError]  = useState<string | null>(null);
  const newTitleRef = useRef<HTMLInputElement>(null);
  const searchRef   = useRef<HTMLInputElement>(null);

  /* Ctrl K (⌘K on a Mac) jumps to the page search, as the badge says. */
  const [modKey, setModKey] = useState("Ctrl ");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setModKey("⌘");
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filtered = query
    ? pages.filter((p) => p.title.toLowerCase().includes(query.toLowerCase()))
    : pages;

  function openNewPage() {
    setCreatingPage(true);
    setNewTitle("");
    setCreateError(null);
    setTimeout(() => newTitleRef.current?.focus(), 30);
  }

  async function submitNewPage(e?: React.FormEvent) {
    e?.preventDefault();
    const title = newTitle.trim();
    if (!title) { setCreateError("Title is required"); return; }

    /* Guard against a double submit creating two pages: Enter and the Save
       button can both fire before the first response lands. */
    if (saving) return;
    setSaving(true);
    setCreateError(null);

    /* Optimistic: the row appears and the form closes on this tick. The temp
       id is local only — it is swapped for the real one when the server
       answers, and removed entirely if it does not. */
    const tempId = `temp-${Date.now()}`;
    onPageCreated({ id: tempId, title, pending: true } as PageSummary);
    setCreatingPage(false);
    setNewTitle("");

    try {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/surahs/${chapter.id}/pages`,
        {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ title }),
        }
      );

      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        onPageCreateFailed(tempId);
        // Put the typed title back so the work is not lost.
        setCreatingPage(true);
        setNewTitle(title);
        setCreateError(data.error ?? "Failed to create page");
        setSaving(false);
        return;
      }

      const { page } = await res.json() as { page: { id: string } };
      onPageCreateFailed(tempId);               // drop the temp
      onPageCreated({ id: page.id, title } as PageSummary);
      setSaving(false);
      /* No splash. A full-screen loading screen for a page that already
         exists in the tree is the opposite of instant. */
      router.push(`/workspaces/${workspaceId}/surahs/${chapter.id}/pages/${page.id}`);
    } catch {
      onPageCreateFailed(tempId);
      setCreatingPage(true);
      setNewTitle(title);
      setCreateError("Network error");
      setSaving(false);
    }
  }

  function cancelNewPage() {
    setCreatingPage(false);
    setNewTitle("");
    setCreateError(null);
  }

  return (
    <aside className={`sidebar${collapsed ? " sidebar--collapsed" : ""}`}>

      {/* ── Workspace header ── */}
      <div className="sidebar-head">
        <button
          className="ws-switcher"
          onClick={() => router.push(`/workspaces/${workspaceId}`)}
          title="Back to surah grid"
        >
          {/* The name alone: the rail beside it already carries the
              workspace's mark, so a second copy here only crowded it. */}
          <div className="ws-switcher-name">{workspaceName}</div>
          <ChevronRight size={12} style={{ color: "var(--ink-3)", transform: "rotate(90deg)", flexShrink: 0 }} />
        </button>

        {canManagePages && (
          <button
            className="rail-btn sidebar-head-btn"
            title="New page"
            onClick={openNewPage}
            disabled={saving}
          >
            <Plus size={14} />
          </button>
        )}

        {onToggleCollapse && (
          <button
            className="rail-btn sidebar-head-btn sidebar-collapse-btn"
            title="Collapse sidebar"
            onClick={onToggleCollapse}
          >
            <ChevronLeft size={14} />
          </button>
        )}
      </div>

      {/* ── Search ── */}
      <div className="sidebar-search">
        <Search size={13} style={{ color: "var(--ink-3)", flexShrink: 0 }} />
        <input
          ref={searchRef}
          placeholder="Search notes…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            style={{ color: "var(--ink-4)", lineHeight: 1, flexShrink: 0 }}
            onClick={() => setQuery("")}
            title="Clear"
          >
            <X size={11} />
          </button>
        )}
        {!query && <kbd className="sidebar-search-kbd" aria-hidden>{modKey}K</kbd>}
      </div>

      {/* ── Surah section header ── */}
      <div className="sidebar-section">
        <span className="sidebar-section-title">
          <BookIcon />
          {chapter.name_simple}
          <span className="sidebar-section-ar" lang="ar" dir="rtl">{chapter.name_arabic}</span>
        </span>
        <span className="sidebar-section-count">{pages.length}</span>
      </div>

      {/* ── Inline new-page form ── */}
      {creatingPage && (
        <form className="sidebar-new-page-form" onSubmit={submitNewPage}>
          <input
            ref={newTitleRef}
            className="sidebar-new-page-input"
            placeholder="Page title…"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") cancelNewPage(); }}
            disabled={saving}
            maxLength={120}
          />
          {createError && (
            <p className="sidebar-new-page-error">{createError}</p>
          )}
          <div className="sidebar-new-page-actions">
            <button
              type="submit"
              className="sidebar-new-page-save"
              disabled={saving || !newTitle.trim()}
            >
              {saving ? "Creating…" : "Create"}
            </button>
            <button
              type="button"
              className="sidebar-new-page-cancel"
              onClick={cancelNewPage}
              disabled={saving}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* ── Page list ── */}
      <div className="tree scroll" style={{ flex: 1 }}>
        {filtered.length === 0 && !creatingPage && (
          <div className="sidebar-empty">
            {query
              ? "No pages match"
              : <span>No pages — click <strong>+</strong> to create one</span>
            }
          </div>
        )}

        {filtered.map((page) => (
          <PageRow
            key={page.id}
            page={page}
            isActive={page.id === activePageId}
            unread={page.id !== activePageId && unread.has(page.id)}
            workspaceId={workspaceId}
            chapter={chapter}
            groupProgress={groupProgress}
            activePageId={activePageId}
            showActions={canManagePages}
            onRenamed={(id, title) => onPageRenamed(id, title)}
            onDeleted={(id) => onPageDeleted(id)}
          />
        ))}
      </div>

      {/* ── Footer ── */}
      <div className="sidebar-footer">
        <Link href={`/workspaces/${workspaceId}`} className="sidebar-footer-link">
          <Home size={13} strokeWidth={1.6} aria-hidden />
          {t("sidebar.workspaceHome")}
        </Link>
        <Link href={`/workspaces/${workspaceId}/notes`} className="sidebar-footer-link">
          <Database size={13} strokeWidth={1.6} aria-hidden />
          {t("sidebar.allNotes")}
        </Link>
      </div>
    </aside>
  );
}
