"use client";
/**
 * A concept tree (spec §9 Concept UI). Wide trees scroll sideways in their own
 * container, start centred on the branch the lesson is about, and can be moved
 * with the scrollbar, a swipe, or arrow keys once focused. A plain list follows
 * for screen readers.
 */
import { useEffect, useRef } from "react";
import type { TreeNode } from "@/lib/arabic-course/types";

function Node({ n, root }: { n: TreeNode; root?: boolean }) {
  const cls = "ac-node" + (root ? " ac-node--root" : "") + (n.active && !root ? " ac-node--active" : "") + (n.muted ? " ac-node--muted" : "");
  return (
    <div className={cls} data-active={n.active ? "true" : undefined}>
      {n.ar && <div className="ac-node__ar" lang="ar">{n.ar}</div>}
      <div className="ac-node__en">{n.en}</div>
      {n.tr && <div className="ac-node__tr">{n.tr}</div>}
    </div>
  );
}

function Branch({ n }: { n: TreeNode }) {
  return (
    <li>
      <Node n={n} />
      {n.children?.length ? <ul>{n.children.map((c, i) => <Branch key={i} n={c} />)}</ul> : null}
    </li>
  );
}

const flat = (n: TreeNode, depth = 0): string[] => [`${"  ".repeat(depth)}${n.en}${n.ar ? ` (${n.ar})` : ""}`, ...(n.children ?? []).flatMap((c) => flat(c, depth + 1))];

export default function Tree({ tree }: { tree: TreeNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const w = wrap.current;
    if (!w || w.scrollWidth <= w.clientWidth) return;
    const actives = w.querySelectorAll<HTMLElement>('[data-active="true"]');
    const target = actives[actives.length - 1];
    if (!target) return;
    const wr = w.getBoundingClientRect(), tr = target.getBoundingClientRect();
    w.scrollLeft += tr.left + tr.width / 2 - (wr.left + wr.width / 2);
  }, []);
  return (
    <>
      <div
        ref={wrap}
        className="ac-tree-wrap"
        tabIndex={0}
        role="group"
        aria-label="Diagram, scrolls sideways"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") { wrap.current?.scrollBy({ left: 120, behavior: "smooth" }); e.preventDefault(); }
          if (e.key === "ArrowLeft") { wrap.current?.scrollBy({ left: -120, behavior: "smooth" }); e.preventDefault(); }
        }}
      >
        <div className="ac-tree" aria-hidden="true">
          <Node n={tree} root />
          {tree.children?.length ? <ul>{tree.children.map((c, i) => <Branch key={i} n={c} />)}</ul> : null}
        </div>
      </div>
      <ul className="sr-only">{flat(tree).map((l, i) => <li key={i}>{l}</li>)}</ul>
    </>
  );
}
