/**
 * Making an edit Lab AI has planned (lib/page-edit), in the live editor.
 *
 * Through the editor and not the saved copy, because the page may be open to
 * a whole group: they see it change, and it can be undone. Blocks that stay
 * are not touched, only the gaps between them, so nobody's caret or name on a
 * line is lost.
 */
import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { buildEdit, type Json, type Outcome, type PageEdit } from "@/lib/page-edit/edit";

export interface PageEditing {
  /** The page as it stands, or null while it cannot be edited. */
  read:  () => Json[] | null;
  /** False when the page is no longer the one the edit was planned for. */
  apply: (before: Json[], edit: PageEdit) => boolean;
  undo:  () => boolean;
}

/** The new page as steps, last first so that positions above stay true. */
function dispatch(ed: Editor, out: Outcome) {
  const { doc, schema } = ed.state;
  const start: number[] = [];
  doc.forEach((_, pos) => start.push(pos));
  start.push(doc.content.size);

  const make = (it: Outcome["items"][number]): PMNode => {
    if (!it.from) return schema.nodeFromJSON(it.node);
    const was = doc.child(it.from - 1);
    if (it.level == null) return was;
    // Attributes a heading does not have are dropped by the schema.
    return schema.nodes.heading.create({ ...was.attrs, level: it.level }, was.content, was.marks);
  };

  const gaps: { from: number; to: number; nodes: PMNode[] }[] = [];
  let kept = 0, nodes: PMNode[] = [];
  const close = (next: number) => {
    const from = start[kept], to = start[next - 1];
    if (nodes.length || to > from) gaps.push({ from, to, nodes });
    nodes = [];
  };
  for (const it of out.items) {
    if (it.from && it.level == null && it.from > kept) { close(it.from); kept = it.from; } else nodes.push(make(it));
  }
  close(doc.childCount + 1);

  const tr = ed.state.tr;
  for (const g of gaps.reverse()) {
    if (g.nodes.length) tr.replaceWith(g.from, g.to, g.nodes); else tr.delete(g.from, g.to);
  }
  tr.doc.check();
  ed.view.dispatch(tr);
}

export function editingOf(ed: Editor): PageEditing {
  let made: PMNode | null = null;
  const read = () => (ed.isDestroyed || !ed.isEditable ? null : (ed.getJSON().content ?? []) as Json[]);
  /* Not the attributes: a card fills in its own text after it opens. */
  const same = (a: Json[], b: Json[]) => JSON.stringify(a.map(bare)) === JSON.stringify(b.map(bare));
  return {
    read,
    apply(before, edit) {
      const now = read();
      if (!now || !same(now, before)) return false;
      const out = buildEdit(now, edit);
      if (!out.changed) return false;
      dispatch(ed, out);
      made = ed.state.doc;
      return true;
    },
    undo() {
      // Only this edit, never whatever was typed after it.
      if (ed.isDestroyed || !made || !ed.state.doc.eq(made)) return false;
      made = null;
      return ed.commands.undo();
    },
  };
}

function bare(n: Json): unknown {
  if (n.type === "ayahBlock") return [n.type, n.attrs?.verseKey, n.attrs?.endAyah ?? null];
  return n.text ?? [n.type, n.attrs?.level ?? null, (n.content ?? []).map(bare)];
}
