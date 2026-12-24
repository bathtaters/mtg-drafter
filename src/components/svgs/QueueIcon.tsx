/* A list on a card (rotisserie queue), styled like the deck/pack icons */
export default function QueueIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 160 194"
      className={className}
    >
      <g strokeWidth="6" strokeLinecap="round">
        <rect rx="10" height="174" width="130" y="10" x="15" />
        <circle cx="42" cy="50" r="5" />
        <circle cx="42" cy="88" r="5" />
        <circle cx="42" cy="126" r="5" />
        <circle cx="42" cy="164" r="5" />
        <path d="M62 50 H123 M62 88 H123 M62 126 H123 M62 164 H123" />
      </g>
    </svg>
  );
}
