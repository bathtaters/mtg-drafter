/* Numbered list (rotisserie queue) */
export default function QueueIcon({ className }: { className?: string }) {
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
      <path d="M9 6 H21 M9 12 H21 M9 18 H21" />
      <path d="M3.5 6 H4.5 M3.5 12 H4.5 M3.5 18 H4.5" strokeWidth="3" />
    </svg>
  );
}
