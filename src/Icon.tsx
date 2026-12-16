const P: Record<string, string> = {
  home: 'M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10',
  check: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  plan: 'M8 4h8v3H8zM6 5H5v16h14V5h-1M8 12h8M8 16h5',
  tools: 'M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v7H4zM16.5 14v7M13 17.5h7',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  drill: 'M12 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 7v4l3 2M5 3 2 6M19 3l3 3',
  assets: 'M3 5h18v11H3zM8 20h8M12 16v4',
  arrowL: 'M15 5l-7 7 7 7',
  arrowR: 'M9 5l7 7-7 7',
  down: 'M12 4v12M6 11l6 6 6-6M5 20h14',
  alert: 'M12 3 2 20h20L12 3ZM12 10v4M12 17h.01',
  done: 'M5 12.5 10 17 19 7',
  file: 'M6 3h9l4 4v14H6zM14 3v5h5',
}

export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 3.2 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={P[name] ?? P.file} />
    </svg>
  )
}

/** The split shield, filling with green from the bottom as readiness rises. */
export function ShieldGauge({ value, size = 150 }: { value: number | null; size?: number }) {
  const v = value === null ? 0 : Math.max(0, Math.min(100, value))
  const top = 8, bottom = 56.5
  const y = bottom - ((bottom - top) * v) / 100
  return (
    <svg width={size} height={size * 1.04} viewBox="10 6 44 52" aria-hidden="true" focusable="false" className="gauge">
      <defs>
        <clipPath id="g-shield"><path d="M32 8 51 15v15.5C51 43 42.8 52 32 56.5 21.2 52 13 43 13 30.5V15Z" /></clipPath>
      </defs>
      <path d="M32 8 51 15v15.5C51 43 42.8 52 32 56.5 21.2 52 13 43 13 30.5V15Z" fill="rgba(255,255,255,.1)" stroke="rgba(255,255,255,.55)" strokeWidth="1.2" />
      <g clipPath="url(#g-shield)">
        <g className="gauge-level">
          <rect className="gauge-fill" x="0" y={y} width="64" height="64" fill="#0f9a72" />
          <rect x="0" y={y} width="64" height="1.1" fill="#7ee0bd" />
        </g>
      </g>
      <path d="M32 8v48.5" stroke="rgba(255,255,255,.35)" strokeWidth=".8" strokeDasharray="1.5 1.5" />
    </svg>
  )
}
