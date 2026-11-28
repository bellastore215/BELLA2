export function BottleArt({ tone, title }: { tone: string; title: string }) {
  return (
    <svg viewBox="0 0 300 380" role="img" aria-label={`رسم عبوة تقسيم لـ ${title}`} className="h-auto w-full">
      <rect width="300" height="380" fill="#E7DFD2" />
      <rect x="128" y="42" width="44" height="58" rx="8" fill="#F5F0E8" />
      <rect x="118" y="96" width="64" height="16" rx="4" fill="#171717" />
      <path d="M108 112h84l22 40v150c0 28-22 48-64 48s-64-20-64-48V152z" fill={tone} />
      <path d="M132 150h36v150h-36z" fill="#ffffff" opacity="0.18" />
      <text x="150" y="230" textAnchor="middle" fill="#171717" fontSize="16" fontFamily="Cairo, sans-serif">
        ديكانت
      </text>
    </svg>
  );
}
