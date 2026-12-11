"use client";
import { chipTone } from "@/lib/arabic-course/chips";
import { getVisibleChips, type ChipContext } from "@/lib/arabic-course/gate";

/**
 * A word's grammar chips, through the one gate (lib/arabic-course/gate). A
 * known chip opens its rule; previews (taught in this lesson) are dashed and
 * advanced ones are dimmed and labelled for screen readers.
 */
export default function Chips({ ids, stagesDone, ctx, onOpen }: {
  ids: string[] | undefined;
  stagesDone: Set<string>;
  ctx?: ChipContext;
  onOpen?: (ruleNumber: number) => void;
}) {
  const vis = getVisibleChips(ids, { stagesDone }, ctx);
  if (!vis.length) return null;
  return (
    <div className="ar-chips">
      {vis.map(({ def, mode }) => {
        const label = `${def.label}: ${def.en}${mode === "preview" ? " (being taught in this lesson)" : mode === "advanced" ? " (advanced, not yet learnt)" : ""}`;
        const common = { className: "ar-chip", "data-tone": chipTone(def), "data-mode": mode, title: label, "aria-label": label };
        return onOpen && def.rule > 0 && mode === "known"
          ? <button key={def.id} type="button" {...common} onClick={() => onOpen(def.rule)}>{def.label}</button>
          : <span key={def.id} {...common}>{def.label}</span>;
      })}
    </div>
  );
}
