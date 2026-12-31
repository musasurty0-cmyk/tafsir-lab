"use client";

/**
 * AppShell — sidebar + header + scrolling content, shared by every app-level
 * page (Home aside, which owns its own hero).
 *
 * The header names the page. It used to greet you by name on every one of them,
 * so Friends, Explore and Settings all opened with the same words and none said
 * where you were. Home does the greeting.
 */

import type { ReactNode } from "react";
import Link from "next/link";
import { Flame, Search } from "lucide-react";
import AppSidebar, { type SidebarUser } from "./AppSidebar";

export interface ShellStreak { current: number; today: number; goal: number }

interface Props {
  user:      SidebarUser | null;
  /** What this page is, as a sentence: "Friends." */
  title:     string;
  /** One line under it, when the name does not say enough. */
  sub?:      ReactNode;
  /** Shown beside the title where it belongs to the page. */
  streak?:   ShellStreak | null;
  /** Right of the title: a search button, a close button, whatever fits. */
  action?:   ReactNode;
  children:  ReactNode;
}

export default function AppShell({ user, title, sub, streak, action, children }: Props) {
  return (
    <div className="app-shell">
      <AppSidebar user={user} />

      <div className="app-shell-main">
        <header className="app-shell-head">
          <div className="app-shell-greet">
            <h1 className="app-shell-title">{title}</h1>
            {sub && <p className="app-shell-sub">{sub}</p>}
            {streak && (
              <p className="app-shell-sub app-shell-streak">
                <Flame size={16} strokeWidth={2} aria-hidden />
                {streak.current}-day streak, {streak.today} of {streak.goal} today
              </p>
            )}
          </div>
          {action ?? (
            <Link href="/explore" className="app-shell-search" title="Explore the Qur'an"
                  aria-label="Explore the Qur'an">
              <Search size={20} aria-hidden />
            </Link>
          )}
        </header>

        {/* A landmark, not a div: this is the region a screen-reader user
            jumps to in order to skip the sidebar and the greeting, and the
            sidebar beside it is already a <nav>. */}
        <main className="app-shell-body" id="main">{children}</main>
      </div>
    </div>
  );
}
