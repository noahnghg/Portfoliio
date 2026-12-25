/** noahnghg mark: a lowercase n drawn as a path between three network nodes. */
export default function Mark({
  size = 32,
  reversed = false,
  live = false,
}: {
  size?: number;
  reversed?: boolean;
  /** Gently pulse the top node. */
  live?: boolean;
}) {
  const bg = reversed ? "var(--color-line)" : "var(--color-ink)";
  const fg = reversed ? "var(--color-ink)" : "var(--color-line)";
  const node = reversed ? "var(--color-mat)" : "var(--color-shuttle)";

  // Simplified glyph at favicon sizes, heavier strokes at small sizes (per the logo sheet).
  if (size <= 20) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
        <rect width="48" height="48" rx="12" fill={bg} />
        <path d="M14 34 L14 20 Q14 15 19 15 L29 15 Q34 15 34 20 L34 34" fill="none" stroke={fg} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="24" cy="15" r="5.5" fill={node} />
      </svg>
    );
  }
  const small = size <= 28;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill={bg} />
      <path d="M14 34 L14 20 Q14 15 19 15 L29 15 Q34 15 34 20 L34 34" fill="none" stroke={fg} strokeWidth={small ? 3.6 : 3} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="14" cy="34" r={small ? 4 : 3.6} fill={fg} />
      <circle cx="34" cy="34" r={small ? 4 : 3.6} fill={fg} />
      {small ? (
        <circle cx="24" cy="15" r="4.6" fill={node} className={live ? "node-live" : undefined} />
      ) : (
        <circle cx="24" cy="15" r="4" fill={node} stroke={bg} strokeWidth="1.5" />
      )}
    </svg>
  );
}
