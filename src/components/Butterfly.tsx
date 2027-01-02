type Props = { wing: string; tip: string; line: string; wingClass?: string };

/** One butterfly around 0,0, for use inside a larger picture. It sits still, unless wingClass moves its wings. */
export function Butterfly({ wing, tip, line, wingClass }: Props) {
  return (
    <g stroke={line} strokeWidth="0.6" strokeLinejoin="round" transform="rotate(18)">
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <g className={wingClass}>
            <path d="M0 0C3 -9 11 -12 13 -8C14 -3 7 1 0 1Z" fill={wing} />
            <path d="M0 1C6 1 10 4 8 8C5 11 1 6 0 2Z" fill={tip} />
            <circle cx="9.500" cy="-6.500" r="1.400" fill="#fffcf4" stroke="none" />
          </g>
        </g>
      ))}
      <path d="M0 -4V6" stroke="#452f20" strokeWidth="1.500" strokeLinecap="round" />
      <path d="M0 -4Q-1 -8 -3.500 -9M0 -4Q1 -8 3.500 -9" fill="none" stroke="#452f20" strokeWidth="0.500" />
    </g>
  );
}
