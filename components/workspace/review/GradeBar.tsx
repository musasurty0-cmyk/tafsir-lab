"use client";

/**
 * Again / Hard / Good / Easy, as in Anki, each showing when the card would
 * come back. Shared by the Arabic practice and the literacy review, so the
 * two grade identically. Keys 1–4 grade too (handled by the session).
 */

import { waitLabel, type Rating } from "@/lib/arabic/srs";

export const GRADES: { rating: Rating; name: string }[] = [
  { rating: "again", name: "Again" },
  { rating: "hard",  name: "Hard" },
  { rating: "good",  name: "Good" },
  { rating: "easy",  name: "Easy" },
];

interface Props {
  box: number;
  onGrade: (r: Rating) => void;
  /** Only Again changes an undue card: the others say "Not due". */
  counts?: boolean;
  /** A label in place of the wait, per grade (e.g. a hinted answer is scheduled as Hard). */
  label?: (r: Rating) => string | null;
}

export default function GradeBar({ box, onGrade, counts = true, label }: Props) {
  return (
    <div className="ap-grades">
      {GRADES.map((g, i) => (
        <button key={g.rating} type="button" className="ap-grade" data-rating={g.rating} onClick={() => onGrade(g.rating)}>
          <span className="ap-grade-n">{g.name}</span>
          <span className="ap-grade-t">{label?.(g.rating) ?? (counts || g.rating === "again" ? waitLabel(box, g.rating) : "Not due")}</span>
          <kbd aria-hidden>{i + 1}</kbd>
        </button>
      ))}
    </div>
  );
}
