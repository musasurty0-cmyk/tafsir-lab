"use client";
import { Share } from "lucide-react";

/** Share a short text summary, only on an explicit tap; no personal details. */
export default function ShareButton({ text }: { text: string }) {
  return (
    <button type="button" className="ac-circle" aria-label="Share your progress"
      onClick={() => { if (navigator.share) navigator.share({ text }).catch(() => {}); else navigator.clipboard?.writeText(text); }}><Share /></button>
  );
}
