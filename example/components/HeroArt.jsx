// Empty form -> the agent -> the same form, filled in.
export function HeroArt() {
  return (
    <svg className="art" viewBox="0 0 440 230" role="img" aria-label="A blank form goes to the agent and comes back filled in">
      <g>
        <rect className="sheet" x="18" y="42" width="104" height="132" rx="9" />
        <rect className="sheet" x="10" y="50" width="104" height="132" rx="9" />
        {[68, 96, 124].map((y) => (
          <g key={y}><rect className="bar" x="24" y={y} width="30" height="4" rx="2" /><rect className="field" x="24" y={y + 8} width="76" height="12" rx="3" /></g>
        ))}
        <rect className="bar" x="24" y="156" width="42" height="13" rx="4" />
        <text x="66" y="212">your page</text>
      </g>
      <path className="dash" d="M130 116H172M268 116H310" />
      <g>
        <rect className="node" x="180" y="76" width="80" height="80" rx="18" />
        <path className="cursor" d="M208 96v38l9.5-9 7 15 7.5-3.5-7-14.5 13.5-1.500z" />
        <path className="dash" d="M220 76V52" />
        <rect className="sheet" x="164" y="18" width="112" height="34" rx="17" />
        <text className="say" x="220" y="39">“Sign me up”</text>
        <text x="220" y="212">agent</text>
      </g>
      <g>
        <rect className="target" x="316" y="38" width="120" height="156" rx="12" />
        <g transform="rotate(2 376 116)">
          <rect className="sheet hot" x="324" y="50" width="104" height="132" rx="9" />
          {[[68, 34], [96, 58], [124, 26]].map(([y, w]) => (
            <g key={y}><rect className="bar" x="338" y={y} width="30" height="4" rx="2" /><rect className="field" x="338" y={y + 8} width="76" height="12" rx="3" /><rect className="ink" x="343" y={y + 12} width={w} height="4" rx="2" /></g>
          ))}
          <rect className="ink" x="338" y="156" width="42" height="13" rx="4" />
        </g>
        <text x="376" y="212">done</text>
      </g>
    </svg>
  );
}
