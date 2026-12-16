export function BrandLogo({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M17.2 7.3a7 7 0 1 0 0 9.4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <circle cx="19" cy="12" r="1.3" fill="currentColor" />
    </svg>
  );
}

/**
 * Sleek modern Instant Replay / Clip aperture icon:
 * geometric replay arc with arrowhead framing a rounded play triangle.
 */
export function ClipIcon({
  className = "w-[18px] h-[18px]",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M20.2 12.2a8.2 8.2 0 1 1-2.55-5.95L19.6 8.2"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M20.2 4.6V8.4H16.4"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.35 8.85L15.65 12L10.35 15.15V8.85Z"
        fill="currentColor"
      />
    </svg>
  );
}
