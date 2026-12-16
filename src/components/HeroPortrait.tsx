import type { HeroId, ZoroSkinId } from '../game/types';

interface HeroPortraitProps {
  heroId: HeroId;
  zoroSkin?: ZoroSkinId;
  className?: string;
}

const ZORO_PORTRAIT_COLORS: Record<ZoroSkinId, { bg: string; coat: string; hair: string; sash: string }> = {
  '593': { bg: '#0f281d', coat: '#1f6b43', hair: '#22c55e', sash: '#4ade80' },
  '595': { bg: '#261c07', coat: '#ca8a04', hair: '#4ade80', sash: '#fde047' },
  '10641': { bg: '#220b36', coat: '#581c87', hair: '#2dd4bf', sash: '#e879f9' },
  '10642': { bg: '#2b0b0f', coat: '#991b1b', hair: '#22c55e', sash: '#fb7185' },
};

export function HeroPortrait({ heroId, zoroSkin = '593', className = 'w-10 h-10' }: HeroPortraitProps) {
  if (heroId === 'zoro') {
    const pal = ZORO_PORTRAIT_COLORS[zoroSkin] ?? ZORO_PORTRAIT_COLORS['593'];
    return (
      <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Zoro">
        <rect width="48" height="48" rx="8" fill={pal.bg} />
        <path d="M10 46 L14 29 L34 29 L38 46 Z" fill={pal.coat} stroke="#0b1218" strokeWidth="1.5" />
        <rect x="17" y="37" width="14" height="5" fill={pal.sash} />
        <circle cx="24" cy="21" r="9.5" fill="#f1c7a4" stroke="#0b1218" strokeWidth="1.5" />
        <path d="M14 20 L13 13 L18 15 L22 8 L26 13 L31 9 L35 16 L34 20 Z" fill={pal.hair} stroke="#0b1218" strokeWidth="1.3" />
        <line x1="18.5" y1="18" x2="21.5" y2="25" stroke="#991b1b" strokeWidth="1.4" />
        <rect x="18" y="20" width="2.5" height="2.5" fill="#0f172a" />
        <rect x="27" y="20" width="2.5" height="2.5" fill="#0f172a" />
        <line x1="7" y1="27" x2="41" y2="25" stroke="#e2e8f0" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="12" y1="29" x2="12" y2="25" stroke="#facc15" strokeWidth="2.5" />
      </svg>
    );
  }

  if (heroId === 'chopper') {
    return (
      <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Chopper">
        <rect width="48" height="48" rx="8" fill="#17271d" />
        <path d="M13 46 L16 32 L32 32 L35 46 Z" fill="#b87c4c" stroke="#1b130e" strokeWidth="1.5" />
        <path d="M13 18 L6 10 M9 14 L10 8" stroke="#6b4226" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M35 18 L42 10 M39 14 L38 8" stroke="#6b4226" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="24" cy="27" r="9" fill="#c68a58" stroke="#1b130e" strokeWidth="1.5" />
        <ellipse cx="24" cy="30" rx="5.5" ry="3.8" fill="#f3dcc4" />
        <circle cx="24" cy="28.5" r="2.3" fill="#38bdf8" />
        <circle cx="20" cy="25.5" r="1.5" fill="#111827" />
        <circle cx="28" cy="25.5" r="1.5" fill="#111827" />
        <rect x="12" y="7" width="24" height="14" rx="6" fill="#f472b6" stroke="#1b130e" strokeWidth="1.5" />
        <ellipse cx="24" cy="20" rx="13" ry="3.6" fill="#bae6fd" stroke="#1b130e" strokeWidth="1.3" />
        <path d="M20 11 L28 18 M28 11 L20 18" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (heroId === 'thor') {
    return (
      <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Thor">
        <rect width="48" height="48" rx="8" fill="#101f36" />
        <path d="M8 46 L12 28 L36 28 L40 46 Z" fill="#dc2626" stroke="#0d1522" strokeWidth="1.5" />
        <rect x="14" y="29" width="20" height="17" rx="4" fill="#1e3a5f" stroke="#0d1522" strokeWidth="1.5" />
        <circle cx="19" cy="36" r="2.4" fill="#cbd5e1" />
        <circle cx="29" cy="36" r="2.4" fill="#cbd5e1" />
        <circle cx="24" cy="22" r="9.5" fill="#facc15" />
        <circle cx="24" cy="22" r="8" fill="#f3c69f" stroke="#0d1522" strokeWidth="1.4" />
        <path d="M18 24 Q24 31 30 24" fill="#eab308" />
        <rect x="20" y="20" width="2.4" height="2.4" fill="#38bdf8" />
        <rect x="25.6" y="20" width="2.4" height="2.4" fill="#38bdf8" />
        <path d="M15 19 A9 9 0 0 1 33 19 Z" fill="#cbd5e1" stroke="#0d1522" strokeWidth="1.4" />
        <polygon points="15,19 8,10 12,21" fill="#f1f5f9" stroke="#0d1522" strokeWidth="1.2" />
        <polygon points="33,19 40,10 36,21" fill="#f1f5f9" stroke="#0d1522" strokeWidth="1.2" />
      </svg>
    );
  }

  if (heroId === 'panda') {
    return (
      <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Panda">
        <rect width="48" height="48" rx="8" fill="#1d222e" />
        <path d="M12 46 L15 30 L33 30 L36 46 Z" fill="#f8fafc" stroke="#0d131a" strokeWidth="1.5" />
        <rect x="14" y="30" width="20" height="6" fill="#2563eb" />
        <rect x="15" y="38" width="18" height="4.5" fill="#f59e0b" />
        <circle cx="15" cy="14" r="4.5" fill="#18181b" />
        <circle cx="33" cy="14" r="4.5" fill="#18181b" />
        <circle cx="24" cy="22" r="10.2" fill="#f8fafc" stroke="#0d131a" strokeWidth="1.6" />
        <rect x="14.5" y="14.5" width="19" height="3.2" fill="#f59e0b" />
        <ellipse cx="19.5" cy="21.5" rx="3.2" ry="3.8" transform="rotate(-15 19.5 21.5)" fill="#18181b" />
        <ellipse cx="28.5" cy="21.5" rx="3.2" ry="3.8" transform="rotate(15 28.5 21.5)" fill="#18181b" />
        <circle cx="19.5" cy="21" r="1.1" fill="#ffffff" />
        <circle cx="28.5" cy="21" r="1.1" fill="#ffffff" />
        <ellipse cx="24" cy="26" rx="2.3" ry="1.5" fill="#18181b" />
      </svg>
    );
  }

  if (heroId === 'apocalypse') {
    return (
      <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Apocalypse">
        <rect width="48" height="48" rx="8" fill="#102229" />
        <path d="M11 46 L14 29 L34 29 L37 46 Z" fill="#264d59" stroke="#0b1218" strokeWidth="1.5" />
        <rect x="15" y="34" width="18" height="3" fill="#fb923c" />
        <circle cx="24" cy="35.5" r="2.8" fill="#38bdf8" />
        <circle cx="24" cy="20" r="9.5" fill="#27414d" stroke="#0b1218" strokeWidth="1.6" />
        <rect x="16" y="17" width="16" height="6" rx="2.5" fill="#0f172a" />
        <rect x="18" y="18.6" width="12" height="2.8" rx="1" fill="#fb923c" />
        <rect x="27" y="29" width="17" height="5" rx="1.2" fill="#1e293b" stroke="#0b1218" strokeWidth="1.2" />
        <rect x="33" y="30.5" width="10" height="2" fill="#38bdf8" />
      </svg>
    );
  }

  if (heroId === 'kakashi') {
    return (
      <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Kakashi">
        <rect width="48" height="48" rx="8" fill="#0b1829" />
        <path d="M10 46 L14 29 L34 29 L38 46 Z" fill="#1e3a5f" stroke="#0b1218" strokeWidth="1.5" />
        <path d="M15 29 L33 29 L32 42 L16 42 Z" fill="#2d4a3e" stroke="#0b1218" strokeWidth="1" />
        <circle cx="24" cy="21" r="9.2" fill="#f1d2b6" stroke="#0b1218" strokeWidth="1.5" />
        <path d="M14 21 L34 21 L32 30 L16 30 Z" fill="#1e293b" />
        <path d="M14 17 L12 10 L18 13 L21 5 L25 11 L30 6 L32 13 L37 11 L34 18 Z" fill="#e2e8f0" stroke="#0b1218" strokeWidth="1.3" />
        <path d="M14 15 L34 17 L34 21 L14 19 Z" fill="#0f172a" />
        <rect x="20" y="16" width="9" height="3" rx="0.8" fill="#94a3b8" />
        <circle cx="20" cy="20.8" r="1.8" fill="#ef4444" />
        <circle cx="28" cy="21.2" r="1.4" fill="#0f172a" />
        <circle cx="38" cy="34" r="5" fill="#38bdf8" opacity="0.85" />
        <circle cx="38" cy="34" r="2.2" fill="#f8fafc" />
      </svg>
    );
  }

  if (heroId === 'doraemon') {
    return (
      <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Doraemon">
        <rect width="48" height="48" rx="8" fill="#092136" />
        <ellipse cx="24" cy="43" rx="13" ry="10" fill="#0ea5e9" stroke="#0b1218" strokeWidth="1.5" />
        <ellipse cx="24" cy="44" rx="8.5" ry="7" fill="#f8fafc" />
        <rect x="20" y="1.5" width="8" height="2.2" rx="1" fill="#facc15" />
        <line x1="24" y1="3.5" x2="24" y2="8.5" stroke="#facc15" strokeWidth="2.2" />
        <circle cx="24" cy="21" r="13.2" fill="#0ea5e9" stroke="#0b1218" strokeWidth="1.5" />
        <circle cx="24" cy="23.5" r="10.2" fill="#f8fafc" />
        <ellipse cx="21" cy="14" rx="2.6" ry="3.2" fill="#ffffff" stroke="#0b1218" strokeWidth="1.1" />
        <ellipse cx="27" cy="14" rx="2.6" ry="3.2" fill="#ffffff" stroke="#0b1218" strokeWidth="1.1" />
        <circle cx="21.5" cy="14.5" r="1" fill="#0f172a" />
        <circle cx="26.5" cy="14.5" r="1" fill="#0f172a" />
        <circle cx="24" cy="18.2" r="2.3" fill="#ef4444" stroke="#0b1218" strokeWidth="1" />
        <path d="M17 24 Q24 30 31 24" fill="none" stroke="#0f172a" strokeWidth="1.4" strokeLinecap="round" />
        <line x1="13" y1="20" x2="18.5" y2="21" stroke="#334155" strokeWidth="1" />
        <line x1="12.5" y1="23" x2="18.5" y2="23" stroke="#334155" strokeWidth="1" />
        <line x1="29.5" y1="21" x2="35" y2="20" stroke="#334155" strokeWidth="1" />
        <line x1="29.5" y1="23" x2="35.5" y2="23" stroke="#334155" strokeWidth="1" />
        <rect x="14.5" y="31.5" width="19" height="3" rx="1.4" fill="#ef4444" stroke="#0b1218" strokeWidth="1" />
        <circle cx="24" cy="34.5" r="2.8" fill="#facc15" stroke="#0b1218" strokeWidth="1.1" />
      </svg>
    );
  }

  if (heroId === 'luffy') {
    return (
      <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Luffy">
        <rect width="48" height="48" rx="8" fill="#281014" />
        <path d="M10 46 L14 29 L34 29 L38 46 Z" fill="#dc2626" stroke="#110b0d" strokeWidth="1.5" />
        <path d="M19 29 L29 29 L28 46 L20 46 Z" fill="#f4cfb0" />
        <path d="M21 33 L27 39 M27 33 L21 39" stroke="#991b1b" strokeWidth="1.8" strokeLinecap="round" />
        <rect x="14.5" y="40" width="19" height="4" fill="#facc15" />
        <circle cx="24" cy="22" r="8.8" fill="#f4cfb0" stroke="#110b0d" strokeWidth="1.5" />
        <path d="M14 20 A9 9 0 0 1 34 20 Z" fill="#0f172a" />
        <rect x="19" y="21" width="2.4" height="2.4" fill="#0f172a" />
        <rect x="26.6" y="21" width="2.4" height="2.4" fill="#0f172a" />
        <path d="M19.5 26 Q24 30 28.5 26" fill="none" stroke="#7f1d1d" strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="24" cy="17" rx="16.5" ry="4.5" fill="#facc15" stroke="#110b0d" strokeWidth="1.5" />
        <path d="M14.5 16.5 A9.5 9.5 0 0 1 33.5 16.5 Z" fill="#facc15" stroke="#110b0d" strokeWidth="1.5" />
        <rect x="15" y="13.8" width="18" height="3" fill="#dc2626" />
      </svg>
    );
  }

  if (heroId === 'sasuke') {
    return (
      <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Sasuke">
        <rect width="48" height="48" rx="8" fill="#170f2b" />
        <path d="M10 46 L14 29 L34 29 L38 46 Z" fill="#e2e8f0" stroke="#0b0e18" strokeWidth="1.5" />
        <rect x="14" y="38" width="20" height="4.5" fill="#9333ea" />
        <circle cx="24" cy="21" r="9.2" fill="#f4cfb0" stroke="#0b0e18" strokeWidth="1.5" />
        <path
          d="M13 20 L10 11 L17 14 L20 6 L24 12 L29 6 L32 14 L38 11 L35 20 Z"
          fill="#0f172a"
          stroke="#020617"
          strokeWidth="1.3"
        />
        <circle cx="19.5" cy="21" r="2.2" fill="#dc2626" />
        <circle cx="28.5" cy="21" r="2.2" fill="#dc2626" />
        <circle cx="19.5" cy="21" r="0.8" fill="#0f172a" />
        <circle cx="28.5" cy="21" r="0.8" fill="#0f172a" />
        <circle cx="38" cy="34" r="5" fill="#a855f7" opacity="0.85" />
        <circle cx="38" cy="34" r="2" fill="#38bdf8" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Naruto">
      <rect width="48" height="48" rx="8" fill="#2a1507" />
      <path d="M10 46 L14 29 L34 29 L38 46 Z" fill="#ea580c" stroke="#0e131b" strokeWidth="1.5" />
      <path d="M14 29 L34 29 L33 35 L15 35 Z" fill="#18181b" />
      <rect x="22.8" y="30" width="2.4" height="16" fill="#f8fafc" />
      <circle cx="24" cy="21" r="9.2" fill="#f4cfb0" stroke="#0e131b" strokeWidth="1.5" />
      <path d="M14 17 L12 10 L18 13 L21 6 L25 12 L30 7 L32 13 L37 11 L34 18 Z" fill="#facc15" stroke="#0e131b" strokeWidth="1.3" />
      <rect x="14.5" y="14.5" width="19" height="4.2" rx="1" fill="#1e293b" />
      <rect x="19" y="15" width="10" height="3.2" rx="0.8" fill="#cbd5e1" />
      <rect x="18.2" y="20.5" width="2.5" height="2.5" fill="#0284c7" />
      <rect x="27.3" y="20.5" width="2.5" height="2.5" fill="#0284c7" />
      <line x1="15.5" y1="23.5" x2="18.5" y2="23.5" stroke="#7c2d12" strokeWidth="1" />
      <line x1="15.5" y1="25.5" x2="18.5" y2="25.5" stroke="#7c2d12" strokeWidth="1" />
      <line x1="29.5" y1="23.5" x2="32.5" y2="23.5" stroke="#7c2d12" strokeWidth="1" />
      <line x1="29.5" y1="25.5" x2="32.5" y2="25.5" stroke="#7c2d12" strokeWidth="1" />
    </svg>
  );
}
