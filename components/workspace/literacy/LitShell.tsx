"use client";

/**
 * The frame of an Islamic literacy workspace: five places, and a capture
 * that is one key away from anywhere in them.
 *
 *   Today      what to do now
 *   Study      where knowledge is acquired: the project and its resources
 *   Knowledge  where it is revisited and connected: in this slice, the inbox
 *   Review     where it is internalised
 *   Plan       the weeks, the targets, and how it is going
 *
 * It also counts study time without a timer: a minute is sent while the page
 * is visible and has been used in the last 90 seconds. The server keys it by
 * the minute, so any number of open tabs count it once.
 */

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import Rail from "../Rail";
import Toast from "@/components/Toast";
import LitCapture, { type CaptureResource } from "./LitCapture";

export type LitSection = "today" | "study" | "knowledge" | "review" | "plan";

const PLACES: { id: LitSection; label: string }[] = [
  { id: "today",     label: "Today" },
  { id: "study",     label: "Study" },
  { id: "knowledge", label: "Knowledge" },
  { id: "review",    label: "Review" },
  { id: "plan",      label: "Plan" },
];

const CAPTURE_EVENT = "lit:capture";
/** Open the capture sheet filed under a resource, from anywhere inside the shell. */
export function askCapture(resourceId: string | null) {
  window.dispatchEvent(new CustomEvent(CAPTURE_EVENT, { detail: { resourceId } }));
}

export const litHref = (workspaceId: string, s: LitSection) =>
  s === "today" ? `/workspaces/${workspaceId}` : `/workspaces/${workspaceId}/literacy/${s}`;

/** True while the reader is typing somewhere a key means a letter. */
export function typingInField(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

interface Props {
  workspaceId: string;
  name: string;
  section: LitSection;
  /** What the minute counts toward: the current project's subject, or "other". */
  subject?: string;
  /** Resources a capture can be filed under; the first is the one in progress. */
  resources: CaptureResource[];
  inbox?: number;
  children: React.ReactNode;
}

export default function LitShell({ workspaceId, name, section, subject = "other", resources, inbox = 0, children }: Props) {
  useLayoutEffect(() => {
    document.getElementById("tl-nav-splash")?.remove();
    document.getElementById("tl-nav-splash-style")?.remove();
  }, []);
  const pathname = usePathname();

  const [capturing, setCapturing] = useState<{ resourceId: string | null } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const open = useCallback((resourceId: string | null = resources[0]?.id ?? null) => setCapturing({ resourceId }), [resources]);

  // "Capture from Lecture 9" on Today or Study opens it filed under that lecture.
  useEffect(() => {
    function onAsk(e: Event) { setCapturing({ resourceId: (e as CustomEvent<{ resourceId: string | null }>).detail?.resourceId ?? null }); }
    window.addEventListener(CAPTURE_EVENT, onAsk);
    return () => window.removeEventListener(CAPTURE_EVENT, onAsk);
  }, []);

  // C captures, from anywhere in the workspace that isn't a text field.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "c" && e.key !== "C") return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || typingInField(e.target) || capturing) return;
      e.preventDefault();
      open();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, capturing]);

  // Active time: a minute counts if the page is visible and was used in the last 90 s.
  useEffect(() => {
    let last = Date.now();
    const touch = () => { last = Date.now(); };
    const evs = ["pointerdown", "keydown", "wheel", "scroll", "touchstart"] as const;
    evs.forEach((ev) => window.addEventListener(ev, touch, { passive: true, capture: true }));
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible" || Date.now() - last > 90_000) return;
      fetch(`/api/workspaces/${workspaceId}/literacy/active`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject }), keepalive: true,
      }).catch(() => {});
    }, 60_000);
    return () => {
      window.clearInterval(id);
      evs.forEach((ev) => window.removeEventListener(ev, touch, { capture: true }));
    };
  }, [workspaceId, subject]);

  return (
    <div className="workspace-home">
      <Toast message={notice} onDismiss={() => setNotice(null)} tone="success" />
      <Rail activeWorkspaceId={workspaceId} />
      <div className="workspace-home-content lit">
        <header className="lit-top">
          <p className="lit-name">{name}</p>
          <nav className="lit-places" aria-label="Workspace">
            {PLACES.map((p) => {
              const href = litHref(workspaceId, p.id);
              const here = p.id === section || pathname === href;
              return (
                <Link key={p.id} href={href} className="lit-place" aria-current={here ? "page" : undefined}>
                  {p.label}
                  {p.id === "knowledge" && inbox > 0 && <span className="lit-place-n" aria-label={`${inbox} in the inbox`}>{inbox}</span>}
                </Link>
              );
            })}
          </nav>
          <button type="button" className="lit-capture-btn" onClick={() => open()} title="Capture (C)">
            <Plus size={15} strokeWidth={2.4} aria-hidden /> Capture
          </button>
        </header>

        <main className="lit-main">{children}</main>
      </div>

      {capturing && (
        <LitCapture
          workspaceId={workspaceId}
          resources={resources}
          resourceId={capturing.resourceId}
          onClose={() => setCapturing(null)}
          onSaved={(n) => setNotice(n === 1 ? "Kept in your inbox." : `${n} kept in your inbox.`)}
        />
      )}
    </div>
  );
}
