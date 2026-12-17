// The true form of each entity: on the result card, and on the opening screen once it has been named.
// During the night they all look the same.
// Violet is the entity colour, so every portrait uses these shades and nothing else.
const D = '#1a0f24', S = '#3d2a63', M = '#6f55b8', V = '#b9a2ff', L = '#efe8ff';
const line = (d, stroke = L, width = 2) => <path d={d} fill="none" stroke={stroke} strokeWidth={width} />;
const eyes = (x1, x2, y, r = 3, fill = L) => <><circle cx={x1} cy={y} r={r} fill={fill} /><circle cx={x2} cy={y} r={r} fill={fill} /></>;

const ART = {
  // A long veil over nothing.
  'Hollow Bride': <>
    <path d="M60 16C38 16 32 36 30 58L14 140h92L90 58C88 36 82 16 60 16z" fill={M} />
    <path d="M60 28c-13 0-18 13-18 28s7 27 18 27 18-12 18-27-5-28-18-28z" fill={D} />
    {eyes(53, 67, 55, 2.6)}
    <path d="M60 14C36 14 26 42 22 78l-12 62h22l12-62c-4-20-2-42 16-46 18 4 20 26 16 46l12 62h22L98 78C94 42 84 14 60 14z" fill={V} opacity=".75" />
    {line('M36 22c8-9 40-9 48 0', L, 4)}
    {[38, 49, 60, 71, 82].map((x, i) => <circle key={x} cx={x} cy={[20, 15, 13, 15, 20][i]} r="4.500" fill={L} />)}
    <path d="M60 106l-8 9 8 14 8-14z" fill={L} />{line('M46 104c6 8 22 8 28 0')}
  </>,
  // Melting wax with a lit wick.
  Tallowman: <>
    <path d="M60 3c9 11 8 19 0 22-8-3-9-11 0-22z" fill={L} />{line('M60 22v12', D, 3)}
    <path d="M36 42c0-9 48-9 48 0v34c22 3 26 22 26 64H10c0-42 4-61 26-64z" fill={V} />
    <path d="M36 42v28c0 8 7 8 7 0V58c0-6 7-6 7 0v10c0 6 6 6 6 0V50M84 42v42c0 8-8 8-8 0V66c0-6-6-6-6 0" fill={L} opacity=".85" />
    <ellipse cx="51" cy="60" rx="5" ry="8" fill={D} /><ellipse cx="70" cy="64" rx="5" ry="10" fill={D} />
    <path d="M50 84c6-6 16-5 20 1-2 12-16 13-20-1z" fill={D} />
    {line('M22 98v22M34 104v30M88 100v26M100 96v16', L, 5)}
  </>,
  // No eyes, too many mouths.
  Murmur: <>
    <path d="M60 14c-21 0-29 17-27 37 1 13 7 22 13 27-22 6-30 25-34 62h96c-4-37-12-56-34-62 6-5 12-14 13-27 2-20-6-37-27-37z" fill={M} />
    {[[60, 60, 13, 8], [47, 36, 8, 4], [73, 36, 8, 4], [38, 106, 11, 5], [82, 106, 11, 5], [60, 124, 12, 6]].map(([x, y, rx, ry]) => (
      <g key={`${x}${y}`}><ellipse cx={x} cy={y} rx={rx} ry={ry} fill={D} stroke={V} strokeWidth="2.500" />{line(`M${x - rx + 3} ${y - 1}h${rx * 2 - 6}`, L, 1.8)}</g>
    ))}
    {line('M22 44c-6 8-6 18 0 26M12 38c-9 12-9 26 0 38M98 44c6 8 6 18 0 26M108 38c9 12 9 26 0 38', V, 2.5)}
  </>,
  // Crouched on the steps, all knees and elbows.
  Stairling: <>
    <path d="M4 140v-16h30v-16h30V92h30V76h26v64z" fill={S} />{line('M4 124h30v-16h30V92h30V76h26', V, 2)}
    {line('M58 60L30 46 16 96l-6 26M64 60l34-24 8 40M52 78L26 72l-4 50M66 78l22-16-2 30', M, 8)}
    <ellipse cx="60" cy="66" rx="16" ry="19" fill={M} />
    <circle cx="56" cy="36" r="20" fill={V} />{eyes(49, 64, 35, 5, D)}{eyes(50, 65, 34, 1.6)}
    {line('M47 47c5 5 13 5 18 0', D, 2.5)}
    {line('M10 122l-6 4M10 122v7M10 122l6 5M106 76l-7 3M106 76v7M106 76l7 4', L, 2.5)}
  </>,
  // A face broken into panes.
  Glasswife: <>
    <path d="M60 78c-30 2-42 26-46 62h92c-4-36-16-60-46-62z" fill={M} />
    <path d="M60 10L36 24l-6 30 12 26 18 12 18-12 12-26-6-30z" fill={V} />
    <path d="M60 10L36 24l20 16zM84 24l6 30-22-8zM42 80l14-24 4 36z" fill={L} /><path d="M30 54l26-14v16zM68 46l10 34-18 12z" fill={M} />
    {line('M60 10l-4 30 12 6 22 8M56 40L30 54M56 40v16l4 36M68 46l-8 46M84 24L68 46M36 24l20 16', D, 2)}
    <path d="M42 46l9 2-7 4zM72 50l10-1-8 6z" fill={D} />
    <path d="M18 60l-8 16 12-4zM102 62l10 12-13-2zM98 18l8-10 2 13zM20 30l-9-7 1 12z" fill={L} />
    {line('M36 104l14 14-8 22M84 100l-12 20 10 20M50 118h22', L, 1.8)}
  </>,
  // Small, burnt through, still glowing.
  'Cinder Child': <>
    <path d="M60 78c-18 0-26 16-28 62h56c-2-46-10-62-28-62z" fill={S} />{line('M38 92L22 120M82 92l16 28', S, 9)}
    <path d="M36 56c0-18 10-28 24-28s24 10 24 28-10 26-24 26-24-8-24-26z" fill={S} />
    <path d="M36 48c-6-16 6-18 4-30 10 4 10 10 14 14 0-10 4-16 10-24 2 12 10 14 8 24 4-2 6-6 6-12 8 10 10 18 6 28-10-12-38-12-48 0z" fill={V} />
    {eyes(51, 69, 57, 5.5)}{line('M52 72h16', V, 3)}
    {line('M48 94l8 10-6 12 10 10-4 14M72 96l-6 14 8 10-4 18M60 84v10', V, 2.8)}
    {[[20, 74, 2.5], [98, 66, 3], [26, 48, 2], [102, 94, 2], [14, 98, 2], [94, 40, 2]].map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill={L} />)}
  </>,
  // Hat, long coat, and a room key.
  'The Lodger': <>
    <path d="M36 74c-18 4-24 22-24 66h96c0-44-6-62-24-66z" fill={M} /><path d="M60 78L42 72l8 68h20l8-68z" fill={S} />
    <path d="M40 40h40v22c0 14-9 22-20 22s-20-8-20-22z" fill={D} />{eyes(52, 68, 54, 2.8)}
    <path d="M38 12c12-5 32-5 44 0l3 26H35z" fill={V} /><path d="M36 29h48l1 9H35z" fill={D} /><ellipse cx="60" cy="40" rx="38" ry="6" fill={V} />
    {line('M42 72l-10 22 18 4M78 72l10 22-18 4', V, 2.5)}
    <circle cx="92" cy="108" r="7" fill="none" stroke={L} strokeWidth="3" />{line('M92 115v20M92 128h7M92 134h6', L, 3)}
  </>,
  // Balanced on a line with a pole.
  Ropewalker: <>
    {line('M0 126q60 14 120 0', L, 2.5)}
    {line('M58 84l-8 24 8 22M64 84l10 22-8 25', M, 8)}
    <path d="M48 46h26l-4 42H52z" fill={M} />{line('M50 50L28 66M72 50l22 8', M, 7)}
    {line('M4 72L116 54', V, 4)}<circle cx="4" cy="72" r="5" fill={L} /><circle cx="116" cy="54" r="5" fill={L} />
    <path d="M46 26c0-11 6-17 15-17s15 6 15 17-6 18-15 18-15-7-15-18z" fill={V} />{eyes(55, 67, 25, 3.2, D)}{line('M54 35h14M57 33v4M61 33v4M65 33v4', D, 1.8)}
    {line('M50 45c8 6 16 6 24 0M72 47c10 6 6 20 14 34M74 46c14 2 16 14 24 24', L, 3)}
  </>,
};

// Stands in for an entity the player has not named yet.
const UNKNOWN = <path d="M60 18C40 18 34 38 33 58 18 68 12 98 10 140h100c-2-42-8-72-23-82-1-20-7-40-27-40z" fill={S} />;

export function Portrait({ name, unknown = false }) {
  return (
    <svg className="portrait" viewBox="0 0 120 140" role="img" aria-label={unknown ? `${name}, true form not seen` : name} strokeLinecap="round" strokeLinejoin="round">
      <rect width="120" height="140" fill={D} />
      {!unknown && <circle cx="60" cy="60" r="56" fill={S} opacity=".55" />}
      {unknown ? UNKNOWN : ART[name]}
    </svg>
  );
}
