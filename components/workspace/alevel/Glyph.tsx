/**
 * A small drawing for each subject, in the subject's colour: a strand of DNA
 * for Biology, a ring for Chemistry, a curve and its tangent for Maths.
 */

export default function Glyph({ subject }: { subject: string }) {
  const s = { fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (subject === "biology") {
    return (
      <svg viewBox="0 0 40 40" aria-hidden>
        <path {...s} d="M12 4c0 8 16 10 16 16s-16 8-16 16" />
        <path {...s} d="M28 4c0 8-16 10-16 16s16 8 16 16" />
        <path {...s} strokeWidth={2} d="M15 9h10M14 15h12M14 25h12M15 31h10" opacity={0.75} />
      </svg>
    );
  }
  if (subject === "chemistry") {
    return (
      <svg viewBox="0 0 40 40" aria-hidden>
        <path {...s} d="M20 5l13 7.5v15L20 35 7 27.5v-15z" />
        <circle {...s} cx="20" cy="20" r="6" />
        <path {...s} d="M33 12.5l4-2.3" />
        <circle cx="37.5" cy="9.8" r="2" fill="currentColor" />
      </svg>
    );
  }
  if (subject === "maths") {
    return (
      <svg viewBox="0 0 40 40" aria-hidden>
        <path {...s} d="M4 32c8 0 10-22 18-22s8 10 14 10" />
        <path {...s} strokeWidth={2} d="M6 26l24-16" opacity={0.75} />
        <circle cx="16" cy="18" r="2.8" fill="currentColor" />
      </svg>
    );
  }
  if (subject === "cards") {
    return (
      <svg viewBox="0 0 40 40" aria-hidden>
        <rect {...s} x="11" y="7" width="20" height="26" rx="4" transform="rotate(10 21 20)" opacity={0.6} />
        <rect {...s} x="8" y="8" width="20" height="26" rx="4" />
        <path {...s} strokeWidth={2} d="M13 17h10M13 23h7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" aria-hidden>
      <path {...s} d="M8 30V10l12 10 12-10v20" />
    </svg>
  );
}
