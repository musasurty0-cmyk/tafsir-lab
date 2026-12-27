/** The khatam: two squares, one turned, making the eight-pointed star. */
export default function LabMark({ size = 28 }: { size?: number }) {
  return (
    <svg className="lab-mark" width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden
         stroke="currentColor" strokeWidth={48 / size} strokeLinejoin="round">
      <rect x="6.5" y="6.5" width="19" height="19" />
      <rect x="6.5" y="6.5" width="19" height="19" transform="rotate(45 16 16)" />
    </svg>
  );
}
