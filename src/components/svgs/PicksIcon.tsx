/* A table on a card (rotisserie picks by seat and round), styled like the deck/pack icons */
export default function PicksIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 160 194"
      className={className}
    >
      <g strokeWidth="6">
        <rect rx="10" height="174" width="130" y="10" x="15" />
        <path d="M15 53.5 H145 M15 97 H145 M15 140.5 H145 M58.3 10 V184 M101.7 10 V184" />
      </g>
    </svg>
  );
}
