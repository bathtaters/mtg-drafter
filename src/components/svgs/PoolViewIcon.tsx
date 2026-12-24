import { useId } from "react";

/* The pack icon's fan of cards, with the front card split diagonally into a
 * list (top left) and a grid (bottom right): the pool's view options */
export default function PoolViewIcon({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 185 203"
      className={className}
    >
      <defs>
        <clipPath id={`${id}list`}>
          <polygon points="7.5,43 122.5,43 7.5,193" />
        </clipPath>
        <clipPath id={`${id}grid`}>
          <polygon points="122.5,43 122.5,193 7.5,193" />
        </clipPath>
      </defs>
      <g strokeWidth="6">
        <rect transform="rotate(24 99 95.5002)" x="41.50003" y="20.50025" width="115" height="150" rx="10" />
        <rect transform="rotate(16 88 103)" x="30.50002" y="28.00025" width="115" height="150" rx="10" />
        <rect transform="rotate(8 77 110)" x="19.50002" y="35.00026" width="115" height="150" rx="10" />
        <rect x="7.50002" y="43.00026" width="115" height="150" rx="10" />
      </g>
      <g strokeWidth="8" strokeLinecap="round" clipPath={`url(#${id}list)`}>
        <path d="M22 66 H108 M22 90 H108 M22 114 H108 M22 138 H108" />
      </g>
      <g strokeWidth="6" clipPath={`url(#${id}grid)`}>
        <rect x="24" y="104" width="34" height="34" rx="4" />
        <rect x="72" y="104" width="34" height="34" rx="4" />
        <rect x="24" y="148" width="34" height="34" rx="4" />
        <rect x="72" y="148" width="34" height="34" rx="4" />
        <rect x="72" y="60" width="34" height="34" rx="4" />
      </g>
      <path d="M118 48 L12 188" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
