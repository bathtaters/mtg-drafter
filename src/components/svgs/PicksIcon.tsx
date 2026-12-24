/* Table (rotisserie picks by seat and round) */
export default function PicksIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9.5 H21 M3 14.75 H21 M9 4 V20 M15 4 V20" />
    </svg>
  );
}
