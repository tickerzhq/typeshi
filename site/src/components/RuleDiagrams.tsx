// Miniature diagrams of the four roadmap ideas. The adjacent headings and copy carry their meaning.
export default function RuleDiagram({ index }: { index: number }) {
  const line = "var(--text-tertiary)";
  const ink = "var(--accent-text)";
  const page = "var(--surface-page)";
  return (
    <svg aria-hidden="true" width="132" height="56" viewBox="0 0 132 56" fill="none" stroke={line}
      strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mb-4 hidden sm:block">
      {index === 0 && <>
        <path d="M17 8h12q9 0 15 10l12 20q6 10 15 10h20M17 28h74M17 48h12q9 0 15-10l12-20q6-10 15-10h20" />
        {[8, 28, 48].map((y) => <circle key={y} cx="8" cy={y} r="4" stroke={ink} />)}
        <path d="M99 8h4q6 0 6 6v9l6 5-6 5v9q0 6-6 6h-4" />
        <path d="m120 24 4 4-4 4-4-4z" fill={ink} stroke={ink} />
      </>}
      {index === 1 && <>
        <path d="M26 28h90M46 28h2q8 0 8-8v-4q0-8 8-8h52M46 28h2q8 0 8 8v4q0 8 8 8h52" />
        <rect x="2" y="16" width="24" height="24" rx="4" stroke={ink} />
        <path d="M8 24h12m-12 5h9m-9 5h6" stroke={ink}/>
        {[8, 28, 48].map((y) => <rect key={y} x="108" y={y-5} width="13" height="10" rx="2" stroke={ink} fill={page} />)}
      </>}
      {index === 2 && <>
        <path d="M6 28h20m24 0h8q6 0 11-6l5-6q4-5 12-5h15M58 28q6 0 11 6l5 6q4 5 12 5h15" />
        <circle cx="6" cy="28" r="4" fill={page} />
        <path d="m38 16 12 12-12 12-12-12z" fill={page} stroke={ink}/>
        <circle cx="112" cy="11" r="10" stroke={ink} />
        <path d="m108 11 3 3 5-6" stroke={ink} />
        <circle cx="112" cy="45" r="10" />
        <path d="m109 42 6 6m0-6-6 6" />
      </>}
      {index === 3 && <>
        {[2, 42].map((x) => <g key={x} transform={`translate(${x} 14)`}>
          <rect width="24" height="28" rx="3" />
          <path d="M6 8h12M6 14h9M6 20h6M24 14h16" />
        </g>)}
        <path d="M83 7h30v39l-5-3-5 3-5-3-5 3-5-3-5 3zM90 15h16m-16 6h9" stroke={ink}/>
        <circle cx="112" cy="39" r="12" fill={page} stroke={ink}/>
        <path d="m107 39 4 4 6-8" stroke={ink}/>
      </>}
    </svg>
  );
}
