/* Circled "A" ("auto mode") */
export default function AutoIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M8 17 L12 7 L16 17 M9.6 13 H14.4" fill="none" />
    </svg>
  );
}
