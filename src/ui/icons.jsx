// One symbol per evidence type. The bell board, the casebook and the result card all use the same six,
// in the same order, so nobody has to learn a key.
const EV_ART = {
  COLD: <path d="M10 4.5a2 2 0 0 1 4 0v9a4.2 4.2 0 1 1-4 0zM12 9v7" />,
  BENT: <path d="M14 3c1 4-5 5-5 10a4.5 4.5 0 0 0 9 .5c0-3-2-4-2-6M8 21h8" />,
  KNOCK: <path d="M5 3v18M9 9.5a3.5 3.5 0 0 1 0 5M12.5 7a7 7 0 0 1 0 10M16 4.5a11 11 0 0 1 0 15" />,
  WET: <path d="M8 3.5c2 0 3 2 2.700 4.500S9.500 12 8 12s-2.500-1.500-2.700-4S6 3.500 8 3.500zM6.500 14.500h3v1a1.500 1.500 0 0 1-3 0zM16 8c2 0 3 2 2.700 4.500s-1.200 4-2.700 4-2.500-1.500-2.700-4S14 8 16 8zM14.500 19h3v.5a1.500 1.500 0 0 1-3 0z" />,
  STOP: <><circle cx="12" cy="13.500" r="7" /><path d="M12 9.500v4l-2.500 2M10 3h4M12 3v3.500" /></>,
  SALT: <path d="M3 18.500h18M5.500 18.500C8 17 9.500 10 12 10s4 7 6.500 8.500M9 5.500h.01M12.500 3.500h.01M15.500 6h.01" />,
};
const ART = {
  flash: <path d="M9 3h6l-1 5h-4zM10 8v11a2 2 0 0 0 4 0V8M4 5l2 1M20 5l-2 1" />,
  door: <><path d="M6 21V3h12v18M3 21h18" /><circle cx="14.500" cy="12.500" r=".8" /></>,
  examine: <><circle cx="10.500" cy="10.500" r="6" /><path d="M15 15l5.500 5.500" /></>,
  hide: <path d="M4 4h16M6 4v16c2-3 3-9 3-16M18 4v16c-2-3-3-9-3-16M12 4v3" />,
  book: <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11" />,
  sound: <path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15 9a4.500 4.500 0 0 1 0 6M17.500 6.500a8 8 0 0 1 0 11" />,
  muted: <path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9.500l5 5M20.500 9.500l-5 5" />,
  bell: <path d="M12 4.500V3M6.500 16.500c1.500-1.500 1.300-4 1.700-7a3.900 3.900 0 0 1 7.600 0c.4 3 .2 5.500 1.700 7zM10.500 19.500a1.600 1.600 0 0 0 3 0" />,
};

export const EV_ORDER = ['COLD', 'BENT', 'KNOCK', 'WET', 'STOP', 'SALT'];

export function Icon({ name, size = 24 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {EV_ART[name] || ART[name]}
    </svg>
  );
}
