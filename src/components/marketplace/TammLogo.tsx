export function TammLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="120" height="120" rx="28" fill="var(--accent, #ec6b2f)" />
      {/* Checkmark forming the letter ت (dots) above the stroke */}
      <path
        d="M70 40L79 49L94 31"
        stroke="#FFFFFF"
        strokeWidth="10.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Main body: vertical tail + loop of م + baseline + upright stroke of ت */}
      <path
        d="M27 94V70C27 60 33 54 41.5 54C50 54 55 60 55 70V74"
        stroke="#FFFFFF"
        strokeWidth="10.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M27 77H82C89 77 93 72 93 65V59"
        stroke="#FFFFFF"
        strokeWidth="10.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
