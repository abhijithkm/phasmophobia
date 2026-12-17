// Furniture and hiding-place art for the canvas map, seen from above.
// Mint and apricot are left out on purpose: they mean "evidence" and "warning" in the game.
const C = {
  low: '#523a71', tall: '#7e5fa8', edge: '#dccdf7', soft: 'rgba(220,205,247,0.45)',
  dark: '#1e1430', wood: '#6b4b3d', woodLight: '#8a6450', woodDark: '#3f2a26',
  metal: '#8088a8', metalLight: '#b4bbd6', metalDark: '#40435f',
  paper: '#ddd3ea', cloth: '#8a3f63', clothDark: '#5c2847', brass: '#ab9a6c',
  blue: '#4f6a95', green: '#5d6b58',
};
const BOOKS = [C.cloth, C.blue, C.brass, C.low, C.green, C.paper];

// Small drawing helpers bound to one canvas.
function pen(ctx) {
  const paint = (fill, stroke, lw) => {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  };
  return {
    ctx,
    box(x, y, w, h, fill, stroke, r = 2, lw = 1) {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
      paint(fill, stroke, lw);
    },
    dot(x, y, r, fill, stroke, lw = 1) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); paint(fill, stroke, lw); },
    oval(x, y, rx, ry, rot, fill, stroke, lw = 1) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); paint(fill, stroke, lw); },
    // Each segment is [x1, y1, x2, y2].
    lines(color, lw, segs) {
      ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath();
      for (const [a, b, c, d] of segs) { ctx.moveTo(a, b); ctx.lineTo(c, d); }
      ctx.stroke();
    },
    poly(pts, fill, stroke, lw = 1) {
      ctx.beginPath(); pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); paint(fill, stroke, lw);
    },
  };
}
const range = (n) => Array.from({ length: n }, (_, i) => i);

// --- Shared parts ---
const woodTop = (p, w, h) => {
  p.box(0, 0, w, h, C.wood, C.edge, 4, 1.5);
  p.lines('rgba(30,20,48,0.35)', 1, [[4, h / 3, w - 4, h / 3], [4, (2 * h) / 3, w - 4, (2 * h) / 3]]);
};
const crate = (p, x, y, s) => {
  p.box(x, y, s, s, C.wood, C.edge, 2);
  p.box(x + 4, y + 4, s - 8, s - 8, C.woodLight, C.woodDark, 1);
  p.lines(C.woodDark, 2, [[x + 5, y + 5, x + s - 5, y + s - 5]]);
};
const reel = (p, x, y, r) => {
  p.dot(x, y, r, C.metalDark, C.edge, 1.5);
  for (const i of range(5)) { const a = (i / 5) * Math.PI * 2; p.dot(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.2, C.dark); }
  p.dot(x, y, r * 0.15, C.metalLight);
};
// Tall unit against a wall with drawers stacked along its length.
const drawers = (n) => (p, w, h) => {
  p.box(0, 0, w, h, C.metal, C.edge, 3, 1.5);
  for (const i of range(n)) {
    const y = 3 + (i * (h - 6)) / n;
    p.box(3, y + 1, w - 6, (h - 6) / n - 2, C.metalDark, C.metalLight, 1);
    p.box(w / 2 - 4, y + (h - 6) / n / 2 - 1.5, 8, 3, C.metalLight);
  }
};
// Shelf filled along its long side. `item(p, x, y, w, h, i)` draws one object.
const shelfOf = (step, item) => (p, w, h) => {
  p.box(0, 0, w, h, C.wood, C.edge, 3, 1.5);
  p.box(3, 3, w - 6, h - 6, C.dark, null, 1);
  const upright = h > w;
  const n = Math.floor(((upright ? h : w) - 8) / step);
  for (const i of range(n)) {
    if (upright) item(p, 5, 4 + i * step, w - 10, step - 1, i);
    else item(p, 4 + i * step, 5, step - 1, h - 10, i);
  }
};
const books = shelfOf(5, (p, x, y, w, h, i) => p.box(x, y, w - (w > h ? (i * 3) % 5 : 0), h - (h > w ? (i * 3) % 5 : 0), BOOKS[(i * 5 + (i >> 2)) % BOOKS.length], null, 0.5));
const boxes = shelfOf(21, (p, x, y, w, h, i) => {
  p.box(x, y + 1, w, h - 2, i % 2 ? C.woodLight : C.blue, C.woodDark, 1);
  p.box(x + w / 2 - 3, y + h / 2 - 2, 6, 4, C.paper, null, 0);
});
const jars = shelfOf(11, (p, x, y, w, h, i) => {
  p.dot(x + w * 0.28, y + h / 2, 4, [C.blue, C.cloth, C.green][i % 3], C.metalLight);
  p.dot(x + w * 0.76, y + h / 2, 4, [C.green, C.brass, C.blue][i % 3], C.metalLight);
});
const plate = (p, x, y, r = 6) => { p.dot(x, y, r, C.paper, C.metalDark); p.dot(x, y, r * 0.6, null, C.metal); };
const lamp = (p, x, y) => { p.dot(x, y, 6, C.brass, C.edge); p.dot(x, y, 2.5, C.paper); };
const openBook = (p, x, y) => {
  p.box(x, y, 11, 14, C.paper, C.metalDark, 1); p.box(x + 11, y, 11, 14, C.paper, C.metalDark, 1);
  p.lines(C.metal, 1, range(3).flatMap((i) => [[x + 2, y + 4 + i * 3, x + 9, y + 4 + i * 3], [x + 13, y + 4 + i * 3, x + 20, y + 4 + i * 3]]));
};

// --- Furniture: (pen, width, height), origin at the object's top-left corner ---
export const FURNITURE_ART = {
  // Used on several levels
  bench(p, w, h) {
    for (const x of [8, w - 13]) p.box(x, 1, 5, h - 2, C.metalDark, C.metal, 1);
    for (const i of range(3)) p.box(0, 3 + i * 7.5, w, 6, i ? C.woodLight : C.wood, i ? C.woodDark : C.edge, 2);
  },
  stove(p, w, h) {
    p.box(0, 0, w, h, C.metalDark, C.edge, 3, 1.5);
    const n = Math.max(2, Math.floor((w - 16) / 20));
    for (const i of range(n)) { const x = 13 + i * ((w - 26) / (n - 1)); p.dot(x, 11, 7.5, C.dark, C.metal, 1.5); p.dot(x, 11, 3.5, null, C.metal); p.dot(x, 22.5, 1.6, C.metalLight); }
  },
  piano(p, w, h) {
    p.box(0, 0, w, h, C.woodDark, C.edge, 5, 1.5);
    p.box(5, 4, w - 10, h * 0.42 - 2, C.wood, C.dark, 3); p.box(w / 2 - 12, 5, 24, h * 0.3, C.paper, C.metal, 0);
    const y = h * 0.54; const kh = h * 0.4; const n = Math.floor((w - 8) / 5);
    p.box(4, y, n * 5, kh, C.paper, C.dark, 0); p.lines(C.metal, 1, range(n - 1).map((i) => [9 + i * 5, y, 9 + i * 5, y + kh]));
    p.lines(C.dark, 2.5, range(n - 1).filter((i) => ![2, 6].includes(i % 7)).map((i) => [9 + i * 5, y, 9 + i * 5, y + kh * 0.6]));
  },

  // Hollow House
  longClock(p, w, h) {
    p.box(0, 0, w, h, C.wood, C.edge, 5, 1.5); p.dot(w / 2, 13, 9.5, C.paper, C.brass, 2);
    p.lines(C.dark, 1.5, [[w / 2, 13, w / 2, 7], [w / 2, 13, w / 2 + 4, 15]]);
    p.box(7, 27, w - 14, h - 33, C.dark, C.brass, 2); p.lines(C.brass, 1.5, [[w / 2, 28, w / 2, h - 16]]); p.dot(w / 2, h - 14, 4, C.brass);
  },
  pew(p, w, h) {
    p.box(0, 8, w, h - 10, C.wood, C.edge, 2, 1.5); p.box(0, 2, w, 7, C.woodLight, C.edge, 2); p.box(6, 13, w - 12, h - 19, C.clothDark, null, 2);
    for (const x of [0, w - 5]) p.box(x, 1, 5, h - 2, C.woodDark, C.soft, 1);
  },
  sofa(p, w, h) {
    p.box(0, 0, w, h, C.clothDark, C.edge, 7, 1.5);
    for (const i of range(3)) p.box(9 + (i * (w - 18)) / 3, 9, (w - 18) / 3 - 1.5, h - 12, C.cloth, C.soft, 3);
    p.poly([[13, 9], [23, 7], [25, 17], [15, 19]], C.blue, C.soft);
  },
  harp(p, w, h) {
    p.lines(C.paper, 0.75, range(5).map((i) => [6 + i * 3, h - 5 - i * 2.4, 8 + i * 3.4, 6 + i * 1.6]));
    p.ctx.beginPath(); p.ctx.moveTo(4, h - 2); p.ctx.lineTo(6, 3); p.ctx.quadraticCurveTo(15, 10, w - 3, 8); p.ctx.quadraticCurveTo(w - 4, h - 8, 4, h - 2);
    p.ctx.strokeStyle = C.brass; p.ctx.lineWidth = 3; p.ctx.stroke();
  },
  stairBlock(p, w, h) {
    const n = 8;
    for (const i of range(n)) { p.box((i * w) / n, 0, w / n, h, C.woodLight, C.woodDark, 0); p.box((i * w) / n, 0, w / n, h, `rgba(14,8,22,${i * 0.1})`, null, 0); }
    p.box(0, h * 0.25, w, h * 0.5, 'rgba(138,63,99,0.55)', null, 0); p.box(0, 0, w, h, null, C.edge, 2, 1.5);
  },
  linenRack: (p, w, h) => FURNITURE_ART.dryRack(p, w, h),
  altar(p, w, h) {
    p.box(0, 0, w, h, C.metal, C.edge, 2, 1.5); p.box(4, 0, w - 8, h, C.paper, C.metalDark, 0); p.lines(C.cloth, 2, [[7, 2, 7, h - 2], [w - 7, 2, w - 7, h - 2]]);
    p.lines(C.brass, 3, [[w / 2, h * 0.36, w / 2, h * 0.6], [w / 2 - 6, h * 0.43, w / 2 + 6, h * 0.43]]);
    for (const y of [h * 0.14, h * 0.86]) { p.dot(w / 2, y, 5, C.brass, C.woodDark); p.dot(w / 2, y, 2, '#fff6e0'); }
  },
  cellarHatch(p, w, h) {
    p.box(0, 0, w, h, C.metalDark, C.edge, 2, 1.5);
    for (const s of [0, 1]) {
      const x = 4 + s * (w / 2 - 3);
      p.box(x, 4, w / 2 - 5, h - 8, C.wood, C.woodDark, 1); p.lines(C.woodDark, 1, range(3).map((i) => [x + 5.5 + i * 5.5, 5, x + 5.5 + i * 5.5, h - 5]));
      for (const y of [h * 0.22, h * 0.72]) p.box(x, y, w / 2 - 5, 4, C.metal, C.metalDark, 0);
      p.dot(w / 2 + (s ? 6 : -6), h / 2, 3.5, null, C.metalLight, 2);
    }
  },

  // Saltmarsh Ferry Station
  ticketCounter(p, w, h) {
    woodTop(p, w, h);
    for (const i of range(3)) {
      const x = w * (0.08 + i * 0.32);
      p.box(x, 4, w * 0.2, 9, 'rgba(180,187,214,0.35)', C.metalLight, 1);
      p.box(x + w * 0.06, 16, w * 0.08, 5, C.paper, null, 0);
    }
  },
  timetable(p, w, h) {
    p.box(0, 0, w, h, C.metalDark, C.edge, 2, 1.5);
    p.box(3, 3, w - 6, h - 6, C.dark);
    p.box(5, 5, w - 10, 4, C.brass, null, 0);
    for (const i of range(6)) { const y = 14 + i * 6.5; p.box(5, y, 8, 2.5, C.paper, null, 0); p.box(15, y, i % 3 ? 6 : 4, 2.5, C.metal, null, 0); }
  },
  vending(p, w, h) {
    p.box(0, 0, w, h, C.cloth, C.edge, 3, 1.5);
    p.box(3, 4, w - 6, h * 0.62, C.dark, C.metalLight, 1);
    for (const r of range(4)) for (const c of range(3)) p.box(5.5 + c * 5.5, 7 + r * 8, 4, 5.5, BOOKS[(r * 3 + c * 2) % 6], null, 1);
    p.box(5, h - 13, w - 10, 7, C.dark, C.metalLight, 1);
  },
  counterBar(p, w, h) {
    woodTop(p, w, h);
    p.box(8, 3, 34, 20, C.metal, C.edge, 2); p.dot(17, 13, 4, C.dark); p.dot(32, 13, 4, C.dark); p.box(12, 5, 26, 2, C.metalLight, null, 0);
    for (const i of range(3)) { p.dot(58 + i * 13, 13, 4.5, C.paper, C.metalDark); p.dot(58 + i * 13, 13, 2.5, C.woodDark); }
    p.box(w - 72, 4, 40, 18, 'rgba(180,187,214,0.3)', C.metalLight, 3);
    for (const i of range(3)) p.dot(w - 63 + i * 11, 13, 4, C.woodLight, C.woodDark);
    plate(p, w - 15, 13, 8);
  },
  table(p, w, h) {
    for (const [x, y] of [[w / 2 - 9, 0], [w / 2 - 9, h - 8]]) p.box(x, y, 18, 8, C.low, C.soft, 3);
    p.box(3, 6, w - 6, h - 12, C.wood, C.edge, 8, 1.5);
    plate(p, w * 0.32, h / 2, 7); plate(p, w * 0.68, h / 2, 7);
    p.box(w / 2 - 2.5, h / 2 - 3, 5, 6, C.metalLight, null, 1);
  },
  fridge(p, w, h) {
    p.box(0, 0, w, h, C.metalLight, C.edge, 4, 1.5);
    p.lines(C.metalDark, 1.5, [[2, h * 0.36, w - 2, h * 0.36]]);
    p.lines(C.metalDark, 2.5, [[w - 6, h * 0.14, w - 6, h * 0.29], [w - 6, h * 0.43, w - 6, h * 0.68]]);
    p.box(5, h * 0.48, 7, 8, C.paper, C.metal, 0); p.dot(8, h * 0.48, 1.5, C.cloth);
  },
  desk(p, w, h) {
    woodTop(p, w, h);
    p.box(w / 2 - 12, 4, 24, 16, C.metalDark, C.edge, 3); p.box(w / 2 - 8, 2, 16, 6, C.paper, null, 0);
    for (const r of range(2)) for (const c of range(5)) p.dot(w / 2 - 8 + c * 4, 12 + r * 4, 1.2, C.metalLight);
    p.box(7, 6, 13, 15, C.paper, C.metal, 0); p.lines(C.metal, 1, [[9, 10, 18, 10], [9, 13, 18, 13], [9, 16, 15, 16]]);
    lamp(p, w - 12, 12);
  },
  filing: drawers(4),
  boatHull(p, w, h) {
    const hull = (m) => {
      p.ctx.beginPath(); p.ctx.moveTo(m, h * 0.2 + m * 0.6); p.ctx.lineTo(w * 0.55, m);
      p.ctx.quadraticCurveTo(w * 0.85, m, w - m * 1.6, h / 2);
      p.ctx.quadraticCurveTo(w * 0.85, h - m, w * 0.55, h - m); p.ctx.lineTo(m, h * 0.8 - m * 0.6); p.ctx.closePath();
    };
    hull(1); p.ctx.fillStyle = C.woodLight; p.ctx.fill(); p.ctx.strokeStyle = C.edge; p.ctx.lineWidth = 1.5; p.ctx.stroke();
    hull(7); p.ctx.fillStyle = C.woodDark; p.ctx.fill();
    for (const x of [w * 0.2, w * 0.43, w * 0.65]) p.box(x, h * 0.2, 8, h * 0.6, C.wood, C.woodLight, 1);
    p.lines(C.brass, 2, [[w * 0.12, h * 0.28, w * 0.72, h * 0.72]]);
  },
  rowRack(p, w, h) {
    p.box(0, 0, w, h, C.woodDark, C.edge, 3, 1.5);
    for (const i of range(3)) {
      const x = 6 + i * 7; const top = i % 2 ? h - 20 : 14;
      p.lines(C.woodLight, 2.5, [[x, 5, x, h - 5]]); p.oval(x, top, 3, 10, 0, C.brass, C.woodDark);
    }
    for (const y of [h * 0.36, h * 0.64]) p.box(1, y, w - 2, 4, C.wood, C.soft, 1);
  },
  crates(p, w, h) {
    const n = Math.round((w + 6) / 32); const m = Math.round((h + 6) / 32);
    const sx = w / n; const sy = h / m;
    for (const r of range(m)) for (const c of range(n)) if (!(r === 0 && c === n - 1)) crate(p, c * sx + 1, r * sy + 1, Math.min(sx, sy) - 2);
    const x = w - sx / 2; const y = sy / 2; // coil of rope where one crate is missing
    p.dot(x, y, 11, C.brass, C.woodDark); p.dot(x, y, 7.5, null, C.woodDark); p.dot(x, y, 4, C.dark);
  },
  crateStack(p, w, h) {
    for (const r of range(2)) for (const c of range(2)) crate(p, (c * w) / 2 + 0.5, (r * h) / 2 + 0.5, w / 2 - 1);
    p.box(w / 2 - 14, h / 2 - 12, 34, 32, 'rgba(14,8,22,0.5)', null, 2);
    crate(p, w / 2 - 17, h / 2 - 17, 32);
  },
  bollard(p, w, h) {
    p.dot(w / 2, h / 2, 12, C.metalDark, C.edge, 1.5); p.dot(w / 2, h / 2, 9, null, C.brass, 3); p.dot(w / 2, h / 2, 5.5, C.metal, C.metalLight);
  },
  rail(p, w, h) {
    p.lines(C.metalLight, 3, [[2, h * 0.35, w - 2, h * 0.35], [2, h * 0.7, w - 2, h * 0.7]]);
    for (const i of range(4)) p.box(1 + (i * (w - 8)) / 3, h * 0.2, 6, h * 0.65, C.metal, C.edge, 2);
    p.dot(w / 2, h / 2, 9, null, C.paper, 4); // lifebuoy
    p.lines(C.cloth, 4, [[w / 2 - 11, h / 2, w / 2 - 7, h / 2], [w / 2 + 7, h / 2, w / 2 + 11, h / 2]]);
  },

  // Verity Theatre
  boxOffice(p, w, h) {
    p.box(0, 0, w, h, C.cloth, C.edge, 4, 1.5);
    p.box(5, 4, w - 10, 11, C.dark, C.brass, 5); p.lines(C.brass, 1, range(5).map((i) => [12 + i * 8.5, 5, 12 + i * 8.5, 14]));
    p.box(w / 2 - 8, 18, 16, 4, C.paper, null, 0);
  },
  poster(p, w, h) {
    p.box(0, 0, w, h, C.brass, C.edge, 2, 1.5); p.box(3, 3, w - 6, h - 6, C.clothDark);
    p.oval(w / 2, h * 0.36, 7, 9, 0, C.paper, C.dark);
    p.lines(C.dark, 1.5, [[w / 2 - 4, h * 0.33, w / 2 - 1, h * 0.33], [w / 2 + 1, h * 0.33, w / 2 + 4, h * 0.33]]);
    p.ctx.beginPath(); p.ctx.arc(w / 2, h * 0.37, 4, 0.3, Math.PI - 0.3); p.ctx.stroke();
    p.box(6, h * 0.68, w - 12, 4, C.paper, null, 0); p.box(8, h * 0.8, w - 16, 2.5, C.brass, null, 0);
  },
  seatRow(p, w, h) {
    const n = Math.round((w + 6) / 32); const s = w / n;
    for (const i of range(n)) {
      p.box(i * s + 2, 4, s - 4, h - 6, C.cloth, C.soft, 5);
      p.box(i * s + 2, h - 8, s - 4, 7, C.clothDark, C.edge, 3);
    }
    p.lines(C.brass, 2.5, range(n + 1).map((i) => [Math.min(w - 1, Math.max(1, i * s)), 6, Math.min(w - 1, Math.max(1, i * s)), h - 2]));
  },
  organ(p, w, h) {
    p.box(0, 0, w, h, C.wood, C.edge, 3, 1.5);
    for (const i of range(9)) p.dot(6 + i * 5.8, 6, 2.6, C.metalLight, C.metalDark);
    p.box(5, 12, w - 10, 10, C.paper, C.dark, 1);
    p.lines(C.dark, 2, range(10).map((i) => [9 + i * 4.4, 12, 9 + i * 4.4, 17]));
  },
  flat(p, w, h) {
    p.box(0, 0, w, h, C.blue, C.edge, 1, 1.5);
    p.dot(w * 0.78, 8, 5, C.paper);
    p.poly([[1, h - 1], [w * 0.2, 9], [w * 0.38, h - 6], [w * 0.55, 11], [w * 0.8, h - 1]], C.green);
    p.poly([[w * 0.45, h - 1], [w * 0.75, 15], [w - 1, h - 1]], C.dark);
  },
  propShelf: shelfOf(21, (p, x, y, w, h, i) => {
    const cx = x + w / 2; const cy = y + h / 2;
    p.lines(C.wood, 2, [[x - 1, y + h + 0.5, x + w + 1, y + h + 0.5]]);
    if (i % 4 === 0) { p.oval(cx, cy, 5.5, 7, 0, C.paper); p.dot(cx - 2, cy - 1, 1.2, C.dark); p.dot(cx + 2, cy - 1, 1.2, C.dark); } // mask
    else if (i % 4 === 1) p.poly([[cx - 7, cy + 5], [cx - 7, cy - 5], [cx - 3, cy], [cx, cy - 6], [cx + 3, cy], [cx + 7, cy - 5], [cx + 7, cy + 5]], C.brass, C.paper); // crown
    else if (i % 4 === 2) { p.dot(cx, cy, 6, C.blue, C.metalLight); p.dot(cx, cy, 2.5, C.dark); } // vase
    else { p.lines(C.metalLight, 2, [[cx - 7, cy + 5, cx + 7, cy - 5]]); p.lines(C.brass, 3, [[cx - 5, cy, cx - 1, cy + 5]]); } // sword
  }),
  trunk(p, w, h) {
    p.box(0, 5, w, h - 10, C.wood, C.edge, 5, 1.5);
    p.lines(C.woodDark, 1, [[3, h * 0.36, w - 3, h * 0.36], [3, h * 0.64, w - 3, h * 0.64]]);
    for (const x of [w * 0.2, w * 0.72]) p.box(x, 5, 5, h - 10, C.brass, C.woodDark, 0);
    p.box(w / 2 - 5, h - 13, 10, 8, C.brass, C.dark, 1); p.dot(w / 2, h - 9, 1.5, C.dark);
  },
  projector(p, w, h) {
    p.poly([[w - 9, h / 2 - 3], [w, 2], [w, h - 2], [w - 9, h / 2 + 3]], 'rgba(221,211,234,0.35)');
    p.box(0, 1, w - 14, h - 2, C.metal, C.edge, 3, 1.5); p.box(w - 15, h / 2 - 5, 8, 10, C.metalDark, C.metalLight, 1);
    reel(p, 12, h / 2, 9); reel(p, 32, h / 2, 9);
  },
  reelStand(p, w, h) {
    p.box(0, 0, w, h, C.tall, C.edge, 4, 1.5);
    reel(p, w * 0.27, h * 0.27, 12); reel(p, w * 0.73, h * 0.27, 12); reel(p, w * 0.27, h * 0.73, 12);
    p.box(w * 0.52, h * 0.54, 24, 22, C.metalDark, C.metalLight, 11); p.box(w * 0.6, h * 0.7, 15, 4, C.paper, null, 0);
  },
  vanity(p, w, h) {
    woodTop(p, w, h);
    p.box(w * 0.2, 1, w * 0.6, 11, C.metalLight, C.brass, 2, 2);
    for (const i of range(7)) p.dot(w * 0.22 + (i * w * 0.56) / 6, 2, 1.8, '#fff6e0');
    p.box(7, 14, 7, 8, C.cloth, C.edge, 2); p.dot(w - 11, 17, 4.5, C.paper, C.cloth);
    p.lines(C.metalLight, 2, [[w * 0.4, 18, w * 0.55, 18]]); p.dot(w * 0.64, 18, 2.5, C.cloth);
  },
  costumeRack(p, w, h) {
    p.box(0, 0, w, h, 'rgba(30,20,48,0.75)', C.soft, 3);
    const tone = [C.cloth, C.blue, C.brass, C.tall, C.green, C.paper];
    for (const i of range(11)) p.oval(w / 2 + ((i * 7) % 3) - 1, 11 + i * 10, 10, 4, 0.12 * ((i % 3) - 1), tone[(i * 5) % 6], C.dark);
    p.lines(C.metalLight, 2, [[w / 2, 2, w / 2, h - 2]]);
    for (const y of [3, h - 3]) p.lines(C.metalLight, 3, [[3, y, w - 3, y]]);
  },
  chair(p, w, h) {
    for (const x of [1, w / 2 + 2]) {
      p.box(x, 3, w / 2 - 4, h - 4, C.cloth, C.edge, 5); p.box(x, 0, w / 2 - 4, 7, C.wood, C.edge, 3);
      p.dot(x + w / 4 - 2, h * 0.6, 1.5, C.clothDark);
    }
  },

  // Copperline Laundry
  washer(p, w, h) {
    p.box(0, 0, w, h, C.metal, C.edge, 4, 1.5); p.box(3, 3, w - 6, 10, C.metalDark, null, 2);
    p.dot(w - 11, 8, 3, C.metalLight); p.box(7, 6, 14, 4, C.paper, null, 1); p.dot(w - 21, 8, 2, C.cloth);
    const cy = h * 0.6;
    p.dot(w / 2, cy, 18, C.metalLight, C.metalDark, 2); p.dot(w / 2, cy, 13.5, C.dark, C.metalDark, 2);
    p.ctx.beginPath(); p.ctx.arc(w / 2, cy, 12.5, 0.15, Math.PI - 0.15); p.ctx.closePath(); p.ctx.fillStyle = C.blue; p.ctx.fill();
    p.oval(w / 2 - 3, cy + 5, 6, 3, 0.4, C.paper); p.oval(w / 2 - 5, cy - 6, 4, 2, -0.6, 'rgba(255,255,255,0.35)');
  },
  sink(p, w, h) {
    p.box(0, 0, w, h, C.metalLight, C.edge, 3, 1.5);
    for (const i of range(2)) {
      const x = 5 + i * (w / 2 - 2);
      p.box(x, 6, w / 2 - 8, h - 10, C.blue, C.metalDark, 4); p.dot(x + w / 4 - 4, h * 0.6, 2, C.dark);
      p.lines(C.metalDark, 3, [[x + w / 4 - 4, 2, x + w / 4 - 4, 10]]);
    }
  },
  dryRack(p, w, h) {
    const tone = [C.paper, C.metalLight, C.paper, '#b9a6cf', C.paper];
    for (const i of range(5)) { const x = 6 + (i * (w - 10)) / 5; p.box(x, 3, (w - 10) / 5 - 4, h - 6 - (i % 2) * 4, tone[i], C.metalDark, 1); p.lines('rgba(64,67,95,0.5)', 1, [[x + 7, 8, x + 7, h - 9], [x + 13, 8, x + 13, h - 9]]); }
    p.lines(C.metal, 2.5, [[1, 5, w - 1, 5]]);
    for (const x of [0, w - 4]) p.box(x, 0, 4, h, C.metal, C.edge, 1);
  },
  mangle(p, w, h) {
    p.box(0, 0, w, h, C.metalDark, C.edge, 3, 1.5);
    for (const y of [8, 20]) { p.box(3, y, w - 6, 10, C.paper, C.metal, 4); p.lines(C.metal, 1, [[5, y + 3, w - 5, y + 3]]); }
    p.dot(w / 2, h - 14, 9, null, C.metalLight, 2.5); p.lines(C.metalLight, 1.5, [[w / 2 - 9, h - 14, w / 2 + 9, h - 14], [w / 2, h - 23, w / 2, h - 5]]);
  },
  boiler(p, w, h) {
    p.box(0, 2, w, h - 4, C.metal, C.edge, 22, 1.5); p.box(8, 8, w - 16, 7, 'rgba(255,255,255,0.18)', null, 4);
    for (const x of [w * 0.28, w * 0.72]) { p.box(x - 3, 2, 6, h - 4, C.metalDark); for (const i of range(6)) p.dot(x, 8 + i * 8.4, 1.3, C.metalLight); }
    p.box(w / 2 - 14, h / 2, 28, 18, C.dark, C.metalLight, 3); p.lines(C.cloth, 2.5, range(4).map((i) => [w / 2 - 9 + i * 6, h / 2 + 4, w / 2 - 9 + i * 6, h / 2 + 14]));
    p.dot(w / 2, 17, 7, C.paper, C.metalDark, 2); p.lines(C.dark, 1.5, [[w / 2, 17, w / 2 + 4, 13]]);
  },
  pipes(p, w, h) {
    p.box(0, 0, w, h, C.dark, C.soft, 2);
    [[2, C.metal], [10, C.brass], [18, C.metal]].forEach(([x, c], i) => {
      p.box(x, 1, 6, h - 2, c, C.metalDark, 2); p.lines('rgba(255,255,255,0.3)', 1, [[x + 2, 3, x + 2, h - 3]]);
      for (const k of range(3)) p.box(x - 1, 16 + i * 9 + k * 46, 8, 5, C.metalLight, C.metalDark, 1);
    });
    p.dot(w / 2, h / 2, 8, null, C.cloth, 3); p.lines(C.cloth, 2, [[w / 2 - 7, h / 2, w / 2 + 7, h / 2], [w / 2, h / 2 - 7, w / 2, h / 2 + 7]]);
  },
  foldTable(p, w, h) {
    woodTop(p, w, h);
    [C.paper, '#b9a6cf', C.paper, C.metalLight].forEach((c, i) => {
      const x = 6 + i * ((w - 8) / 4);
      p.box(x + 2, 6, 20, 16, C.dark, null, 2); p.box(x, 3, 20, 16, c, C.metalDark, 2); p.lines(C.metal, 1, [[x + 2, 8, x + 18, 8], [x + 2, 13, x + 18, 13]]);
    });
  },
  hamper(p, w, h) {
    p.box(0, 0, w, h, C.woodLight, C.edge, 8, 1.5);
    p.lines(C.woodDark, 1, range(8).flatMap((i) => [[4 + i * 7, 2, 4 + i * 7, h - 2], [2, 4 + i * 7, w - 2, 4 + i * 7]]));
    p.box(8, 8, w - 16, h - 16, C.dark, C.wood, 6, 2);
    p.oval(w * 0.4, h * 0.42, 13, 9, 0.4, C.paper, C.metal); p.oval(w * 0.62, h * 0.55, 12, 9, -0.5, '#b9a6cf', C.metal); p.oval(w * 0.42, h * 0.66, 10, 7, 0.1, C.cloth, C.clothDark);
  },
  cabinet: drawers(3),
  trolley(p, w, h) {
    for (const [x, y] of [[8, 1], [8, h - 1], [w - 14, 1], [w - 14, h - 1]]) p.box(x - 4, y - 3, 9, 6, C.dark, C.metal, 2);
    p.box(1, 3, w - 9, h - 6, C.metal, C.edge, 2, 1.5); p.lines(C.metalLight, 3, [[w - 3, 4, w - 3, h - 4], [w - 9, 5, w - 3, 5], [w - 9, h - 5, w - 3, h - 5]]);
    p.box(6, 6, 18, 14, C.woodLight, C.woodDark, 1); p.box(27, 7, 14, 12, C.paper, C.metalDark, 3);
  },
  shelves: boxes,

  // Blackthorn Observatory
  shelf: books,
  readingDesk(p, w, h) { woodTop(p, w, h); openBook(p, w / 2 - 11, 6); lamp(p, 12, 12); p.box(w - 22, 6, 14, 5, C.cloth, C.dark, 1); p.box(w - 20, 11, 14, 5, C.blue, C.dark, 1); },
  globe(p, w, h) {
    p.dot(w / 2, h / 2, 12.5, C.wood, C.brass, 2); p.dot(w / 2, h / 2, 9.5, C.blue, C.edge);
    p.oval(w / 2 - 3, h / 2 - 2, 3.5, 5, 0.4, C.green); p.oval(w / 2 + 4, h / 2 + 3, 3, 3.5, -0.3, C.green);
    p.oval(w / 2, h / 2, 4, 9.5, 0, null, C.soft);
  },
  telescope(p, w, h) {
    p.dot(w / 2, h / 2, w / 2 - 1, C.metalDark, C.edge, 1.5); p.dot(w / 2, h / 2, w / 2 - 8, null, C.metal, 2);
    for (const i of range(24)) { const a = (i / 24) * Math.PI * 2; const R = w / 2 - 4.5; p.dot(w / 2 + Math.cos(a) * R, h / 2 + Math.sin(a) * R, 1, C.metalLight); }
    p.ctx.save(); p.ctx.translate(w / 2, h / 2); p.ctx.rotate(-Math.PI / 4);
    p.box(-14, -16, 24, 32, C.metal, C.edge, 4);
    p.box(-34, -8, 48, 16, C.tall, C.edge, 3, 1.5); p.box(8, -11, 30, 22, C.tall, C.edge, 3, 1.5);
    p.box(35, -12, 5, 24, C.brass, C.edge, 1); p.box(-40, -5, 8, 10, C.brass, C.edge, 2); p.box(-28, -5, 60, 3, 'rgba(255,255,255,0.25)', null, 1);
    p.ctx.restore();
  },
  lensTable(p, w, h) {
    woodTop(p, w, h);
    for (const [x, y, r] of [[20, 20, 12], [50, 17, 8], [72, 22, 10], [44, 42, 9]]) { p.dot(x, y, r, 'rgba(180,187,214,0.45)', C.brass, 2.5); p.oval(x - r * 0.3, y - r * 0.35, r * 0.35, r * 0.18, -0.7, 'rgba(255,255,255,0.6)'); }
    p.box(8, 38, 22, 14, C.paper, C.metal, 1); p.lines(C.metalLight, 2, [[62, 48, 82, 40]]);
  },
  orrery(p, w, h) {
    p.dot(w / 2, h / 2, w / 2 - 1, C.dark, C.edge, 1.5);
    for (const [r, a, s, c] of [[9, 0.6, 2.2, C.metalLight], [15, 2.6, 3, C.cloth], [22, 4.4, 4, C.blue]]) { p.dot(w / 2, h / 2, r, null, C.brass); p.dot(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, s, c, C.edge, 0.75); }
    p.dot(w / 2, h / 2, 5, C.brass, C.paper);
  },
  chart(p, w, h) {
    p.box(0, 0, w, h, C.wood, C.edge, 2, 1.5); p.box(3, 4, w - 6, h - 8, '#26305a', C.paper, 0);
    const s = [[8, 12], [16, 18], [12, 27], [19, 34], [9, 42], [16, 48]];
    p.lines(C.soft, 1, s.slice(1).map((b, i) => [...s[i], ...b])); for (const [x, y] of s) p.dot(x, y, 1.8, '#fff');
  },
  mapTable(p, w, h) {
    woodTop(p, w, h); p.box(10, 6, w - 34, h - 12, C.paper, C.metalDark, 1);
    p.poly([[18, 14], [38, 10], [52, 20], [46, 34], [30, 44], [20, 34]], C.green, C.metalDark); p.poly([[66, 24], [84, 18], [90, 34], [74, 46]], C.green, C.metalDark);
    p.ctx.setLineDash([3, 3]); p.lines(C.cloth, 2, [[34, 26, 60, 38], [60, 38, 78, 30]]); p.ctx.setLineDash([]);
    p.dot(w - 12, 16, 7, C.brass, C.edge); p.lines(C.cloth, 1.5, [[w - 12, 11, w - 12, 21]]); p.lines(C.metalLight, 2, [[w - 16, 32, w - 10, 48], [w - 10, 32, w - 16, 48]]);
  },
  mapDrawer(p, w, h) {
    p.box(0, 0, w, h, C.wood, C.edge, 3, 1.5);
    for (const i of range(3)) { p.box(3, 3 + i * 7, w - 6, 5.5, C.woodLight, C.woodDark, 1); for (const x of [w * 0.3, w * 0.7]) p.box(x - 3, 5 + i * 7, 6, 1.8, C.brass, null, 0); }
  },
  dresser(p, w, h) { p.box(0, 0, w, h, C.wood, C.edge, 3, 1.5); for (const i of range(3)) plate(p, 11 + i * 18, 10, 7); p.lines(C.woodDark, 1.5, [[2, 20, w - 2, 20]]); p.dot(w * 0.35, 23, 1.5, C.brass); p.dot(w * 0.65, 23, 1.5, C.brass); },
  barrels(p, w, h) {
    for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const cx = w * x; const cy = h * y;
      p.dot(cx, cy, 13.5, C.metalDark, C.edge, 1.5); p.dot(cx, cy, 11, C.woodLight, C.woodDark);
      p.lines(C.woodDark, 1, [-6, 0, 6].map((k) => [cx + k, cy - Math.sqrt(121 - k * k), cx + k, cy + Math.sqrt(121 - k * k)])); p.dot(cx + 3, cy + 5, 2, C.dark);
    }
  },
  shelfRack: jars,
};

// --- Hiding places: one 32 px tile each. The mint frame is added by the caller. ---
const gap = (p, x, y, w, h) => p.box(x, y, w, h, '#0f0919', null, 1); // the dark space you slip into
export const HIDE_ART = {
  phoneBooth(p) { p.box(4, 4, 24, 24, C.cloth, C.edge, 2); gap(p, 8, 8, 16, 16); p.lines('rgba(180,187,214,0.6)', 1.5, [[16, 8, 16, 24], [8, 16, 24, 16]]); p.box(10, 5, 12, 2.5, C.paper, null, 0); },
  pantry(p) { p.box(4, 4, 24, 24, C.wood, C.edge, 1); gap(p, 12, 7, 16, 21); for (const y of [7, 14, 21]) { p.box(5, y, 8, 6, C.woodDark, null, 0); p.dot(9, y + 3, 2.5, [C.cloth, C.brass, C.blue][(y / 7) % 3 | 0], C.paper, 0.75); } },
  supplyCloset(p) { p.box(4, 4, 24, 24, C.metalDark, C.metalLight, 1); gap(p, 6, 6, 13, 20); p.poly([[19, 5], [28, 9], [28, 28], [19, 25]], C.metal, C.edge); p.dot(22, 17, 1.5, C.brass); p.lines(C.woodLight, 2, [[9, 8, 9, 22]]); p.box(6, 21, 7, 4, C.brass); },
  hullTarp(p) { p.poly([[4, 26], [8, 9], [18, 4], [28, 10], [28, 27], [18, 24]], C.blue, C.edge); p.poly([[11, 26], [15, 13], [21, 25]], '#0f0919'); p.lines('rgba(220,205,247,0.5)', 1, [[8, 10, 12, 20], [18, 5, 17, 12], [27, 11, 22, 20]]); },
  shelter(p) { p.box(4, 4, 24, 24, C.wood, C.edge, 1); gap(p, 7, 12, 18, 15); p.lines(C.woodDark, 1.5, [[8, 5, 8, 11], [13, 5, 13, 11], [18, 5, 18, 11], [23, 5, 23, 11]]); p.box(9, 14, 14, 5, C.woodLight, C.woodDark, 1); },
  sideBox(p) { p.box(4, 4, 24, 24, C.cloth, C.brass, 3, 1.5); gap(p, 8, 7, 16, 14); p.box(11, 9, 10, 9, C.clothDark, C.soft, 4); p.box(5, 22, 22, 5, C.brass, C.woodDark, 2); },
  crateNook(p) { gap(p, 4, 4, 24, 24); crate(p, 4, 4, 14); crate(p, 4, 16, 13); p.box(19, 4, 9, 11, C.woodLight, C.woodDark, 1); },
  cabinetHide(p) { p.box(4, 4, 24, 24, C.metal, C.edge, 2); gap(p, 10, 7, 12, 20); p.poly([[10, 7], [4, 11], [4, 28], [10, 27]], C.metalLight, C.metalDark); p.poly([[22, 7], [28, 11], [28, 28], [22, 27]], C.metalLight, C.metalDark); },
  screenCorner(p) { gap(p, 4, 12, 24, 16); p.poly([[4, 8], [12, 13], [12, 28], [4, 23]], C.cloth, C.edge); p.poly([[12, 13], [20, 8], [20, 23], [12, 28]], C.tall, C.edge); p.poly([[20, 8], [28, 13], [28, 28], [20, 23]], C.cloth, C.edge); p.dot(8, 18, 2, C.brass); p.dot(16, 18, 2, C.brass); p.dot(24, 18, 2, C.brass); },
  linenChute(p) { p.box(4, 4, 24, 24, C.metal, C.edge, 2); gap(p, 8, 10, 16, 14); p.box(7, 5, 18, 6, C.metalLight, C.metalDark, 1); p.oval(16, 21, 7, 4, 0.2, C.paper, C.metalDark); },
  sheetTent(p) { p.poly([[4, 28], [16, 5], [28, 28]], C.paper, C.metalDark); p.poly([[11, 28], [16, 14], [21, 28]], '#0f0919'); p.lines(C.metal, 1, [[16, 6, 8, 27], [16, 6, 24, 27]]); p.lines(C.metalLight, 2, [[4, 5, 28, 5]]); },
  boilerNook(p) { gap(p, 4, 4, 24, 24); p.box(5, 4, 5, 24, C.metal, C.metalLight, 2); p.box(12, 4, 4, 24, C.brass, C.woodDark, 2); p.box(4, 11, 13, 4, C.metalLight, C.metalDark, 1); p.dot(23, 9, 4, C.paper, C.metalDark); p.lines(C.dark, 1, [[23, 9, 25, 7]]); },
  hamperCorner(p) { p.box(4, 8, 24, 20, C.woodLight, C.edge, 4); p.lines(C.woodDark, 1, [[5, 23, 27, 23], [5, 26, 27, 26], [10, 20, 10, 28], [16, 20, 16, 28], [22, 20, 22, 28]]); gap(p, 7, 10, 18, 10); p.oval(12, 10, 7, 4, -0.2, C.paper, C.metal); p.oval(21, 11, 5, 3, 0.3, C.cloth); },
  safeCorner(p) { p.box(4, 4, 24, 24, C.metalDark, C.metalLight, 2); gap(p, 18, 6, 9, 21); p.box(6, 7, 13, 18, C.metal, C.edge, 2); p.dot(12.5, 16, 4, C.metalDark, C.metalLight, 1.5); p.lines(C.metalLight, 1, [[12.5, 12, 12.5, 20], [8.5, 16, 16.5, 16]]); },
  trailerNook(p) { p.box(4, 4, 24, 20, C.metal, C.edge, 1); gap(p, 7, 7, 18, 16); p.lines(C.metalDark, 1.5, [[7, 9, 25, 9], [7, 12, 25, 12]]); p.box(5, 23, 7, 5, C.dark, C.metalLight, 2); p.box(20, 23, 7, 5, C.dark, C.metalLight, 2); },
  bookNook(p) { p.box(4, 4, 24, 24, C.wood, C.edge, 1); gap(p, 11, 10, 10, 18); for (const i of range(6)) p.box(5.5 + i * 3.6, 5, 3, 5, BOOKS[i], null, 0); for (const i of range(4)) { p.box(5, 12 + i * 4, 5.5, 3, BOOKS[(i + 2) % 6], null, 0); p.box(21.5, 12 + i * 4, 5.5, 3, BOOKS[(i + 4) % 6], null, 0); } },
  brassCase(p) { p.box(4, 4, 24, 24, C.brass, C.edge, 2); gap(p, 7, 8, 18, 18); p.box(7, 8, 18, 18, 'rgba(180,187,214,0.18)', C.woodDark, 1); p.lines('rgba(255,255,255,0.5)', 1.5, [[10, 18, 17, 10], [10, 23, 22, 10]]); p.dot(16, 6, 1.3, C.woodDark); },
  mapCase(p) { p.box(4, 4, 24, 24, C.wood, C.edge, 2); gap(p, 7, 16, 18, 11); for (const i of range(4)) { p.box(6 + i * 5.2, 5, 4.4, 13, C.paper, C.woodDark, 2); p.dot(8.2 + i * 5.2, 7, 1.2, C.woodDark); } },
  vault(p) { p.box(4, 4, 24, 24, C.metalDark, C.metalLight, 2); gap(p, 7, 7, 18, 18); p.dot(13, 16, 8.5, C.metal, C.edge); p.dot(13, 16, 4, null, C.metalLight, 1.5); p.lines(C.metalLight, 1.5, [[8, 16, 18, 16], [13, 11, 13, 21]]); },
};

// Draws a type from a table at (x, y). Returns false when the type has no art.
export function drawProp(ctx, table, type, x, y, w, h) {
  const art = Object.hasOwn(table, type) && table[type];
  if (!art) return false;
  ctx.save();
  ctx.translate(x, y);
  art(pen(ctx), w, h);
  ctx.restore();
  return true;
}
