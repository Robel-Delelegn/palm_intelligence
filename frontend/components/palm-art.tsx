export function PalmMark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      width="32"
      height="32"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <g stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <path d="M32 50V26M32 29C18 28 17 37 14 40M32 29C46 28 47 37 50 40M32 26C21 15 14 22 11 25M32 26C43 15 50 22 53 25M32 26C27 16 31 11 32 9M26 51h12" />
      </g>
    </svg>
  );
}

export function PalmCrown({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      width="140"
      height="140"
      viewBox="0 0 200 200"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="100"
        cy="100"
        r="81"
        stroke="currentColor"
        strokeOpacity=".12"
        strokeDasharray="3 5"
      />
      <circle
        cx="100"
        cy="100"
        r="60"
        stroke="currentColor"
        strokeOpacity=".08"
      />
      {Array.from({ length: 11 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 32.727} 100 100)`}>
          <path
            d="M100 101C83 78 86 47 99 24C110 51 117 80 100 101Z"
            fill="currentColor"
            opacity={i % 2 ? ".75" : ".95"}
          />
          <path
            d="M100 99L99 30M99 77L90 66M99 67L91 56M99 55L94 45M100 84L109 72M100 72L108 61M99 58L105 49"
            stroke="#eef2df"
            strokeWidth="1.2"
            strokeOpacity=".6"
          />
        </g>
      ))}
      <circle cx="100" cy="100" r="8" fill="#bfce83" />
      <circle cx="100" cy="100" r="3" fill="#193c34" />
    </svg>
  );
}
