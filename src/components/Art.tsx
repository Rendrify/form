// FORM's own line illustrations. They stand in wherever there is no photo yet,
// and take their colours from the theme, so they work in dark and light.

import type { ReactNode } from "react";

const A = "var(--accent)";
const S = "var(--accent-soft)";
const dot = (cx: number, cy: number, r = 0.9) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={A} stroke="none" />;

const ART = {
  // Product shapes
  jar: (
    <>
      <path d="M11 19h26v17a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3z" fill={S} />
      <rect x="9" y="12" width="30" height="7" rx="2" />
      <rect x="17" y="25" width="14" height="7" rx="1" stroke={A} />
    </>
  ),
  tube: (
    <>
      <path d="M15 7h18l-3 27H18z" fill={S} />
      <path d="M16 12h16" stroke={A} />
      <rect x="18" y="34" width="12" height="7" rx="1.5" />
    </>
  ),
  spray: (
    <>
      <rect x="14" y="18" width="18" height="24" rx="3" fill={S} />
      <path d="M16 18c0-3 3-5 7-5s7 2 7 5" />
      <rect x="20" y="7" width="6" height="6" rx="1" />
      <path d="M14 27h18" stroke={A} />
      {[dot(31, 9), dot(35, 6.5), dot(35, 11.5), dot(39, 9)]}
    </>
  ),
  bottle: (
    <>
      <rect x="14" y="20" width="20" height="22" rx="3" fill={S} />
      <path d="M21 20v-5h6v5M24 15V9h9M20 9h4" />
      <rect x="18" y="27" width="12" height="8" rx="1" stroke={A} />
    </>
  ),
  powder: (
    <>
      <rect x="16" y="17" width="16" height="25" rx="3" fill={S} />
      <path d="M18 17v-3a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3" />
      <path d="M16 26h16" stroke={A} />
      {[dot(21, 7.5), dot(27, 7.5), dot(24, 4.5)]}
    </>
  ),
  dryer: (
    <>
      <rect x="7" y="11" width="27" height="15" rx="7.5" fill={S} />
      <path d="M34 14l7-2.500v14L34 23M16 26l2 15h7l-1-15" />
      <circle cx="15" cy="18.500" r="3.500" stroke={A} />
    </>
  ),
  brush: (
    <>
      <rect x="14" y="5" width="20" height="25" rx="8" fill={S} />
      <rect x="21" y="30" width="6" height="13" rx="3" />
      {[13, 18, 23].flatMap((y) => [20, 24, 28].map((x) => dot(x, y)))}
    </>
  ),
  razor: (
    <>
      <rect x="11" y="7" width="26" height="9" rx="2" fill={S} />
      <path d="M15 11.500h18" stroke={A} />
      <path d="M24 16v4" />
      <rect x="21" y="20" width="6" height="22" rx="3" />
    </>
  ),
  scissors: (
    <>
      <circle cx="15" cy="36" r="5.500" fill={S} />
      <circle cx="33" cy="36" r="5.500" fill={S} />
      <path d="M18 31.500L32 6M30 31.500L16 6" />
      {dot(24, 20.500, 1.3)}
    </>
  ),
  dropper: (
    <>
      <rect x="15" y="22" width="18" height="20" rx="3" fill={S} />
      <path d="M20 22v-5h8v5M21 17v-6a3 3 0 0 1 6 0v6" />
      <path d="M24 27.500s3 3.200 3 5.500a3 3 0 0 1-6 0c0-2.300 3-5.500 3-5.500z" stroke={A} />
    </>
  ),
  fragrance: (
    <>
      <rect x="12" y="20" width="24" height="22" rx="3" fill={S} />
      <path d="M20 20v-6h8v6" />
      <rect x="18" y="6" width="12" height="8" rx="1.500" />
      <path d="M17 31h14" stroke={A} />
    </>
  ),
  brow: (
    <>
      <path d="M11 31c4-5.500 22-5.500 26 0-4 5.500-22 5.500-26 0z" fill={S} />
      <circle cx="24" cy="31" r="3.200" />
      <path d="M8 20c7-7 23-8 32-1.500" stroke={A} strokeWidth={2.6} />
    </>
  ),

  // Areas of the app
  hair: (
    <>
      <rect x="7" y="9" width="34" height="9" rx="2" fill={S} />
      <path d="M11 18v13M16 18v13M21 18v13M26 18v13M31 18v13M36 18v13" />
      <path d="M8 40c5-4 9 3 15 0s9-3 17 0" stroke={A} />
    </>
  ),
  skin: (
    <>
      <path d="M24 5s13 13.500 13 23.500a13 13 0 0 1-26 0C11 18.500 24 5 24 5z" fill={S} />
      <path d="M17.500 29.500a6.500 6.500 0 0 0 6.500 6.500" stroke={A} />
    </>
  ),
  photos: (
    <>
      <path d="M15 13V10a2 2 0 0 1 2-2h21a2 2 0 0 1 2 2v21a2 2 0 0 1-2 2h-3" />
      <rect x="8" y="14" width="27" height="27" rx="3" fill={S} />
      <circle cx="16.500" cy="22.500" r="2.500" />
      <path d="M10 37l8-8.500 5 5 4-4 7 7.500" stroke={A} />
    </>
  ),
  goals: (
    <>
      <circle cx="24" cy="24" r="17" />
      <circle cx="24" cy="24" r="10" fill={S} />
      {dot(24, 24, 3)}
    </>
  ),
  insights: (
    <>
      <path d="M12 33l8-10 7 5 11-15v27H12z" fill={S} stroke="none" />
      <path d="M8 8v32h32" />
      <path d="M12 33l8-10 7 5 11-15" stroke={A} />
      {[dot(20, 23, 1.6), dot(27, 28, 1.6), dot(38, 13, 1.6)]}
    </>
  ),
  settings: (
    <>
      <path d="M8 13h32M8 24h32M8 35h32" />
      <circle cx="31" cy="13" r="4" fill={S} />
      <circle cx="16" cy="24" r="4" fill={S} stroke={A} />
      <circle cx="27" cy="35" r="4" fill={S} />
    </>
  ),
  sun: (
    <>
      <circle cx="24" cy="24" r="8.500" fill={S} />
      <path d="M24 6v5M24 37v5M6 24h5M37 24h5M11.300 11.300l3.500 3.500M33.200 33.200l3.500 3.500M11.300 36.700l3.500-3.500M33.200 14.800l3.500-3.500" stroke={A} />
    </>
  ),
  moon: (
    <>
      <path d="M36 29A14 14 0 1 1 19.500 9.500 11 11 0 0 0 36 29z" fill={S} />
      {[dot(33, 10, 1.3), dot(39, 17, 1), dot(28, 16, 0.9)]}
    </>
  ),
  checklist: (
    <>
      <rect x="10" y="7" width="28" height="35" rx="3" fill={S} />
      <path d="M23 16h10M23 25h10M23 34h10" />
      <path d="M14.500 16l2 2 3.500-4M14.500 25l2 2 3.500-4" stroke={A} />
      <circle cx="17" cy="34" r="2" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type ArtName = keyof typeof ART;

export function Art({ name, size = 48, className = "" }: { name: ArtName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {ART[name]}
    </svg>
  );
}

/** An illustration on a square tile, the size of a thumbnail. */
export function ArtTile({ name, size = 48, className = "" }: { name: ArtName; size?: number; className?: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-lg bg-raised text-fg/80 ${className}`} style={{ width: size, height: size }}>
      <Art name={name} size={Math.round(size * 0.68)} />
    </span>
  );
}

const CATEGORY_ART: Record<string, ArtName> = { hud: "dropper", har: "jar", annat: "jar" };

/** Picks a container shape from the product's name, falling back to its category. */
export function productArt(p: { name: string; category: string }): ArtName {
  const n = p.name.toLowerCase();
  if (/dryer|drier|hårtork|hårfön/.test(n)) return "dryer";
  if (/brush|comb|borste|\bkam\b/.test(n)) return "brush";
  if (/razor|shaver|trimmer|blade|rakhyvel|rakapparat/.test(n)) return "razor";
  if (/tooth|tand/.test(n)) return "brush";
  if (/brow|bryn/.test(n)) return "brow";
  if (/deodor|parfym|fragrance|doft/.test(n)) return "fragrance";
  if (/scissor|\bsax/.test(n)) return "scissors";
  if (/powder|dust|puder/.test(n)) return "powder";
  if (/spray|sprej|elnett|mousse|foam|mist|skum|dry shampoo|torrschampo|hairspray|hårspray/.test(n)) return "spray";
  if (/shampoo|schampo|conditioner|balsam|wash|tvätt|cleanser|rengöring|lotion/.test(n)) return "bottle";
  if (/serum|oil|olja|drops|droppar|tan/.test(n)) return "dropper";
  if (/gel|cream|kräm|tube|tub\b|spf|sunscreen|solskydd/.test(n)) return "tube";
  if (/clay|lera|pomad|paste|pasta|wax|vax|fib(er|re)|balm/.test(n)) return "jar";
  return CATEGORY_ART[p.category] ?? "jar";
}

export function groomingArt(name: string): ArtName {
  const n = name.toLowerCase();
  if (/brow|bryn/.test(n)) return "brow";
  if (/wash|shampoo|schampo|shower|tvätt|dusch/.test(n)) return "bottle";
  if (/shav|rakning|raka|beard|skägg|stubb|trim/.test(n)) return "razor";
  if (/skin|hud|face|ansikt|mask/.test(n)) return "skin";
  return "scissors";
}

/** The product's own photo when there is one, otherwise its illustration. */
export function ProductThumb({ product, size = 48, className = "" }: { product: { name: string; category: string; image?: string }; size?: number; className?: string }) {
  return product.image ? (
    <img src={product.image} alt="" className={`shrink-0 rounded-lg object-cover ${className}`} style={{ width: size, height: size }} />
  ) : (
    <ArtTile name={productArt(product)} size={size} className={className} />
  );
}
