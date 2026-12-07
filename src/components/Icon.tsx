const PATHS: Record<string, React.ReactNode> = {
  today: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4M8.5 14.5l2.5 2.5 4.5-5" />
    </>
  ),
  products: (
    <>
      <path d="M9 3h6v4H9zM7.5 7h9a1.5 1.5 0 0 1 1.5 1.5V19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8.5A1.5 1.5 0 0 1 7.5 7z" />
      <path d="M6 12h12" />
    </>
  ),
  hair: (
    <>
      <path d="M9 3v6l-4.5 8.5A2.5 2.5 0 0 0 6.7 21h10.6a2.5 2.5 0 0 0 2.2-3.5L15 9V3" />
      <path d="M8 3h8M7.5 15h9" />
    </>
  ),
  skin: (
    <>
      <path d="M12 3s6 6.2 6 11a6 6 0 0 1-12 0c0-4.800 6-11 6-11z" />
      <path d="M9.500 14.500a2.500 2.500 0 0 0 2.500 2.500" />
    </>
  ),
  progress: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2" />
      <path d="M12 5v14M6.500 15l2-2.500 1.500 1.500M14.500 15l1.500-2 2 2" />
    </>
  ),
  grooming: (
    <>
      <circle cx="6.500" cy="6.500" r="2.500" />
      <circle cx="6.500" cy="17.500" r="2.500" />
      <path d="M8.600 8l11.400 9M8.600 16l11.400-9" />
    </>
  ),
  goals: (
    <>
      <circle cx="12" cy="12" r="8.500" />
      <circle cx="12" cy="12" r="4.500" />
      <circle cx="12" cy="12" r="0.800" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1.200" />
      <circle cx="12" cy="12" r="1.200" />
      <circle cx="19" cy="12" r="1.200" />
    </>
  ),
  insights: <path d="M4 20V4M4 20h16M7.500 15.500l3.500-4.500 3 2.500L19 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M5 12.500l4.500 4.500L19 7.500" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  chevronRight: <path d="M9 5l7 7-7 7" />,
  chevronLeft: <path d="M15 5l-7 7 7 7" />,
  chevronDown: <path d="M5 9l7 7 7-7" />,
  up: <path d="M12 19V5M6 11l6-6 6 6" />,
  down: <path d="M12 5v14M6 13l6 6 6-6" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />,
  camera: (
    <>
      <path d="M4 8h3l1.500-2.500h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13" r="3.500" />
    </>
  ),
  image: (
    <>
      <rect x="3.500" y="4.500" width="17" height="15" rx="2" />
      <circle cx="9" cy="10" r="1.500" />
      <path d="M4 17l5-4.500 3.500 3 3-2.500 5 4" />
    </>
  ),
  swap: <path d="M7 4L3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.500" />
      <path d="M12 7.500V12l3 2" />
    </>
  ),
  edit: <path d="M4 20h4L19.500 8.500l-4-4L4 16v4zM13.500 6.500l4 4" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.500" />
      <path d="M16 16l4.500 4.500" />
    </>
  ),
  routines: (
    <>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <path d="M3.5 6l1.200 1.200L7 5M3.5 12l1.200 1.200L7 11" />
      <circle cx="5" cy="18" r="1.300" />
    </>
  ),
  development: (
    <>
      <path d="M4 20V4M4 20h16" />
      <path d="M7.5 15.500l3.500-4 3 2.500 5-6.500" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.500" width="14" height="10" rx="2" />
      <path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" />
    </>
  ),
  play: <path d="M8 5.500v13l10.500-6.500z" />,
  list: <path d="M5 7h14M5 12h14M5 17h14" />,
  alert: (
    <>
      <path d="M12 4l9 16H3z" />
      <path d="M12 10v4.500M12 17.300v.200" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.500" />
      <path d="M12 11v5.500M12 7.800v.200" />
    </>
  ),
  undo: <path d="M9 7L4.500 11.500 9 16M5 11.500h9.500a5 5 0 0 1 0 10H11" />,
  skip: <path d="M6 6l7 6-7 6zM17 6v12" />,
  timer: (
    <>
      <circle cx="12" cy="13.500" r="7" />
      <path d="M12 10v3.500l2.500 1.500M10 3h4" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.500" y="5" width="17" height="15.500" rx="2" />
      <path d="M3.500 9.500h17M8 3v4M16 3v4" />
    </>
  ),
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20, className = "" }: { name: string; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {PATHS[name]}
    </svg>
  );
}
