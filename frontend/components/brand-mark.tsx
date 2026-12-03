export function BrandMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="6"
        fill="#14171C"
        stroke="#2C313C"
        strokeWidth="1.5"
      />
      <path
        d="M8.5 10.5H19.5L23.5 14.5H13.5V22H8.5V10.5Z"
        fill="#F3F1EC"
      />
      <path
        d="M16 17H23.5V22H16V17Z"
        fill="#F97316"
      />
      <circle cx="21.5" cy="9.5" r="2" fill="#22C55E" />
    </svg>
  );
}
