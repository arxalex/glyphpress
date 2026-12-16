export function DataMatrixLogo({ className = 'h-7 w-7 shrink-0' }: { className?: string }) {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 10 10"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Solid L-shaped Data Matrix finder pattern (left + bottom) */}
      <rect x="0" y="0" width="1" height="10" fill="#111111" />
      <rect x="0" y="9" width="10" height="1" fill="#111111" />
      {/* Alternating top + right Data Matrix clock track */}
      <rect x="2" y="0" width="1" height="1" fill="#111111" />
      <rect x="4" y="0" width="1" height="1" fill="#111111" />
      <rect x="6" y="0" width="1" height="1" fill="#111111" />
      <rect x="8" y="0" width="1" height="1" fill="#111111" />
      <rect x="9" y="1" width="1" height="1" fill="#111111" />
      <rect x="9" y="3" width="1" height="1" fill="#111111" />
      <rect x="9" y="5" width="1" height="1" fill="#111111" />
      <rect x="9" y="7" width="1" height="1" fill="#111111" />
      {/* Internal data modules */}
      <rect x="2" y="2" width="2" height="1" fill="#111111" />
      <rect x="5" y="2" width="1" height="2" fill="#111111" />
      <rect x="7" y="2" width="1" height="1" fill="#111111" />
      <rect x="2" y="4" width="1" height="2" fill="#111111" />
      <rect x="4" y="4" width="1" height="1" fill="#111111" />
      <rect x="6" y="4" width="2" height="1" fill="#111111" />
      <rect x="3" y="5" width="2" height="1" fill="#111111" />
      <rect x="7" y="6" width="1" height="2" fill="#111111" />
      <rect x="2" y="7" width="2" height="1" fill="#111111" />
      <rect x="5" y="7" width="1" height="1" fill="#111111" />
    </svg>
  );
}
