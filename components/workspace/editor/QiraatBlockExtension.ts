import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import QiraatBlockView from "./QiraatBlockView";

/**
 * One āyah as one of the ten readers reads it, chosen from the /qiraat cards.
 * The reading is stored whole (the words, which differ from Ḥafṣ, and the
 * notes on how), so the block never has to fetch again and reads the same
 * offline and in a copy of the note.
 */
export const QiraatBlockExtension = Node.create({
  name: "qiraatBlock",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      verseKey:  { default: "" },
      readerEn:  { default: "" },
      readerAr:  { default: "" },
      /** "Qālūn and Warsh", or the one narrator this reading is for. */
      narrators: { default: "" },
      /** QiraatSeg[] as JSON: the words, which differ, and the notes. */
      segs:      { default: "[]" },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="qiraat-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "qiraat-block" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(QiraatBlockView);
  },
});
