"use client";

import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import QiraatText, { readSegs } from "./QiraatText";

const TrashIcon = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
  </svg>
);

export default function QiraatBlockView({ node, deleteNode, selected, editor }: NodeViewProps) {
  const { verseKey, readerEn, readerAr, narrators, segs } = node.attrs as {
    verseKey: string; readerEn: string; readerAr: string; narrators: string; segs: string;
  };
  const words = readSegs(segs);
  return (
    <NodeViewWrapper>
      <div className="qiraat-block-node" data-selected={selected ? "true" : "false"} contentEditable={false}>
        <div className="tafsir-block-drag" data-drag-handle title="Drag to reorder">⠿</div>
        <div className="qiraat-block-inner">
          <div className="qiraat-block-head">
            <span className="qiraat-block-reader">
              {readerEn}
              {readerAr && <span className="qiraat-block-reader-ar" lang="ar">{readerAr}</span>}
            </span>
            <span className="qiraat-block-meta">
              {narrators}{narrators ? " · " : ""}{verseKey}
            </span>
            {editor.isEditable && (
              <button className="tafsir-block-tool tafsir-block-tool--danger qiraat-block-delete" onClick={deleteNode} title="Remove this reading">
                <TrashIcon />
              </button>
            )}
          </div>
          {words.length ? <QiraatText segs={words} size="md" /> : <p className="qiraat-block-empty">This reading could not be shown.</p>}
        </div>
      </div>
    </NodeViewWrapper>
  );
}
