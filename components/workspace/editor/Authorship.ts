/**
 * Authorship: everyone's initials beside what they wrote.
 *
 * On a page a whole group writes at once, nobody could tell whose words were
 * whose. Each line now records who has written in it (lib/collab/authorship
 * has the rules). Their initials stand once in the margin, where a stretch of
 * their writing begins, in the colour of their cursor; pointing at them gives
 * the full name.
 *
 * `by` is an attribute of the line itself, so it travels with it: through
 * Yjs to everyone on the page, into the saved copy, and along when the line
 * is moved. It never reaches the clipboard, so pasted words belong to
 * whoever pasted them.
 *
 * Only this tab's own edits are attributed. Changes that arrive from others
 * already carry their names, and the text the page is filled with when it
 * opens was not written by the person opening it (`isWriting` is false then).
 */

import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";
import { ySyncPluginKey } from "y-prosemirror";
import { byFor, bylineChanges, parseBy, personInitials, sameWriters, writersLabel, type Line, type Person } from "@/lib/collab/authorship";
import { getUserColor } from "./RemoteCursorsExtension";

export interface AuthorshipOptions {
  me: Person;
  /** False while the page is being filled rather than written. */
  isWriting: () => boolean;
}

const key = new PluginKey<DecorationSet>("authorship");

const fromOthers = (tr: Transaction) =>
  !!(tr.getMeta(ySyncPluginKey) as { isChangeOrigin?: boolean } | undefined)?.isChangeOrigin;

function badges(doc: PMNode): DecorationSet {
  const out: Decoration[] = [];
  let above: string | null = null;   // who wrote the last line that has words
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    if (!node.textContent.trim()) return false;
    const by = (node.attrs.by as string | null) ?? null;
    const goesOn = sameWriters(above, by);
    above = by;
    const { unknownStart, people } = parseBy(by);
    if (goesOn || !people.length) return false;
    out.push(Decoration.node(pos, pos + node.nodeSize, {
      "data-by": (unknownStart ? "+" : "") + people.map((p) => personInitials(p.name)).join(" "),
      style: `--by: ${getUserColor(people[0].id)}`,
    }));
    return false;
  });
  return DecorationSet.create(doc, out);
}

/* The initials are drawn by CSS beside the line, so they can never be typed
   into, copied or read as text. The full name is a label outside the page. */
let label: HTMLElement | null = null;
function hideLabel() { label?.remove(); label = null; }

function pointAt(view: EditorView, e: MouseEvent) {
  const line = (e.target as HTMLElement).closest?.<HTMLElement>("[data-by]");
  if (!line || !view.dom.contains(line)) return hideLabel();
  const words = document.createRange();
  words.selectNodeContents(line);
  const rects = [...words.getClientRects()];
  // Over the initials means outside the line's words: in the margin, or after them.
  const inline = getComputedStyle(line, "::after").position === "static";
  const box = line.getBoundingClientRect();
  const over = inline
    ? !rects.some((r) => e.clientX >= r.left - 1 && e.clientX <= r.right + 1 && e.clientY >= r.top && e.clientY <= r.bottom)
      && rects.some((r) => Math.min(Math.abs(e.clientX - r.left), Math.abs(e.clientX - r.right)) < 48 && e.clientY >= r.top && e.clientY <= r.bottom)
    : e.clientX > box.right + 8;
  if (!over) return hideLabel();
  const pos = view.posAtDOM(line, 0);
  const names = writersLabel(view.state.doc.resolve(pos).parent.attrs.by ?? null);
  if (!label) {
    label = document.createElement("div");
    label.className = "by-label";
    document.body.appendChild(label);
  }
  label.textContent = names;
  label.style.top = `${e.clientY + 16}px`;
  label.style.left = `${Math.max(8, Math.min(e.clientX - 12, window.innerWidth - label.offsetWidth - 8))}px`;
}

function stamp(before: PMNode, state: EditorState, me: Person): Transaction | null {
  const changes = bylineChanges(before, state.doc, me);
  if (!changes.length) return null;
  const tr = state.tr;
  for (const c of changes) tr.setNodeAttribute(c.pos, "by", c.by);
  /* Not marked "addToHistory: false": Yjs would take that for the whole
     change, and the words just typed could not be undone. */
  return tr.setMeta(key, true);
}

/** The line the caret is in. */
function caretLine(s: EditorState): Line | null {
  const $h = s.selection.$head;
  if (!$h.parent.isTextblock || !("by" in $h.parent.attrs)) return null;
  return { pos: $h.before(), text: $h.parent.textContent, by: ($h.parent.attrs.by as string | null) ?? null };
}

export const Authorship = Extension.create<AuthorshipOptions>({
  name: "authorship",

  addOptions() {
    return { me: { id: "", name: "" }, isWriting: () => false };
  },

  addGlobalAttributes() {
    return [{
      types: ["paragraph", "heading"],
      attributes: { by: { default: null, rendered: false, parseHTML: () => null } },
    }];
  },

  addProseMirrorPlugins() {
    const { me, isWriting } = this.options;
    if (!me.id) return [];
    let view: EditorView | null = null;
    /* A phone or Arabic keyboard composes a word before committing it, and
       changing the line under it would break the word being typed. The names
       wait until it is finished, measured from the line as it was before.
       Only that line: others may be writing elsewhere on the page meanwhile. */
    let beforeWord: Line | null = null;

    return [new Plugin<DecorationSet>({
      key,
      state: {
        init: (_, s) => badges(s.doc),
        apply: (tr, old) => (tr.docChanged ? badges(tr.doc) : old),
      },
      props: {
        decorations: (s) => key.getState(s),
        handleDOMEvents: {
          mousemove: (v, e) => { pointAt(v, e); return false; },
          mouseleave: () => { hideLabel(); return false; },
          keydown: () => { hideLabel(); return false; },
          compositionend: (v) => {
            const from = beforeWord;
            beforeWord = null;
            if (from) setTimeout(() => {
              if (v.isDestroyed || v.composing || !isWriting()) return;
              const line = caretLine(v.state);
              if (!line) return;
              const by = byFor(line, [from], me);
              if (by !== line.by) v.dispatch(v.state.tr.setNodeAttribute(line.pos, "by", by).setMeta(key, true));
            }, 60);
            return false;
          },
        },
      },
      appendTransaction(trs, oldState, newState) {
        const edits = trs.filter((t) => t.docChanged);
        if (!edits.length || !isWriting()) return null;
        if (edits.some((t) => t.getMeta(key))) return null;
        if (edits.some(fromOthers)) return null;
        if (view?.composing) { beforeWord ??= caretLine(oldState); return null; }
        return stamp(oldState.doc, newState, me);
      },
      view(v) {
        view = v;
        return { destroy: () => { view = null; hideLabel(); } };
      },
    })];
  },
});

export default Authorship;
