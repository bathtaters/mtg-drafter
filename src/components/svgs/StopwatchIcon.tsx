/* Stopwatch (outline) */
export default function StopwatchIcon({ className }: { className?: string }) {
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
      <circle cx="12" cy="14" r="8" />
      <path d="M12 14 V10 M10 2 H14 M12 2 V6 M18.5 6.5 L20 5" />
    </svg>
  );
}
