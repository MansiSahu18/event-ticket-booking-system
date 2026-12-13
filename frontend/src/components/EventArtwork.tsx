interface EventArtworkProps {
  category: string
  eventCode: string
  className?: string
}

const palettes: Record<string, { bg: string; accent: string; ring: string; label: string }> = {
  concert: {
    bg: 'from-[#d9e4d5] via-[#c7d6c1] to-[#b8cab1]',
    accent: '#c9774e',
    ring: '#3f573b',
    label: 'LIVE MUSIC',
  },
  conference: {
    bg: 'from-[#e5dfd3] via-[#d9d0c1] to-[#cbbda8]',
    accent: '#293128',
    ring: '#7d6c53',
    label: 'SUMMIT',
  },
  sports: {
    bg: 'from-[#dbe6e2] via-[#c4d9d1] to-[#afc8be]',
    accent: '#375c50',
    ring: '#c9774e',
    label: 'ATHLETICS',
  },
  theatre: {
    bg: 'from-[#ead8cf] via-[#dec3b5] to-[#cfa997]',
    accent: '#4a3127',
    ring: '#8c4c34',
    label: 'STAGE ARTS',
  },
}

export function EventArtwork({ category, eventCode, className = 'h-44' }: EventArtworkProps) {
  const key = category.toLowerCase()
  const theme = palettes[key] ?? {
    bg: 'from-[#e7eadf] via-[#d7decb] to-[#c6d1b6]',
    accent: '#536b4c',
    ring: '#c9774e',
    label: category.toUpperCase(),
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${theme.bg} ${className}`}
      aria-hidden="true"
    >
      <svg
        className="h-full w-full opacity-90"
        viewBox="0 0 400 200"
        preserveAspectRatio="xMidYMid slice"
      >
        <circle cx="310" cy="105" r="78" fill={theme.accent} opacity="0.22" />
        <circle cx="290" cy="95" r="52" fill={theme.accent} opacity="0.88" />
        <circle cx="290" cy="95" r="96" fill="none" stroke={theme.ring} strokeWidth="1" opacity="0.35" />
        <circle cx="290" cy="95" r="126" fill="none" stroke={theme.ring} strokeWidth="1" strokeDasharray="4 6" opacity="0.28" />
        <rect x="28" y="132" width="120" height="40" rx="6" fill="#f7f7f3" opacity="0.72" />
        <text x="42" y="150" fill="#293128" fontSize="9" fontWeight="700" letterSpacing="1.6">
          {theme.label}
        </text>
        <text x="42" y="164" fill="#5e6457" fontSize="10" fontFamily="monospace">
          {eventCode}
        </text>
      </svg>
    </div>
  )
}
