// Dipinge il tavolo visto dall'alto (e il pavimento della cabina attorno) su un canvas 1600×900.
// Stile Sea of Thieves: legno "intagliato" a piani di colore puliti, assi un po' storte e smussate,
// venature larghe a pennellata, nessun contorno nero e nessuna grana fine. La luce calda arriva dopo,
// dai livelli .light-* in table.css: qui i colori sono quelli del legno in luce neutra.
// Il disegno è deterministico (seme fisso): ogni avvio dà lo stesso tavolo.

/** Rettangolo del piano del tavolo nel palco: gli oggetti in Lobby/Props stanno qui dentro. */
export const TABLE = { x: 26, y: 62, w: 1548, h: 790, frame: 22 };

function rng(seed) {
  let s = seed;
  return (a = 1, b) => {
    s = (s * 16807) % 2147483647;
    const u = s / 2147483647;
    return b === undefined ? u * a : a + u * (b - a);
  };
}
const hsl = (h, s, l, a = 1) => `hsla(${h} ${s}% ${l}% / ${a})`;

/** Pennellata affusolata lungo la venatura: una lente lunga e sottile, leggermente incurvata. */
function lens(ctx, x, y, len, thick, bend) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + len / 2, y - thick + bend, x + len, y);
  ctx.quadraticCurveTo(x + len / 2, y + thick + bend, x, y);
  ctx.fill();
}

/** Contorno irregolare di un'asse: bordi ondulati e teste tagliate storte, con gli spigoli consumati. */
function outline(r, len, wid) {
  const pts = [];
  const steps = Math.max(2, Math.round(len / 85));
  const wob = Math.min(2.6, wid * 0.05);
  for (let i = 0; i <= steps; i++) pts.push([(len * i) / steps + (i % steps ? r(-6, 6) : 0), r(-wob, wob)]);
  pts.push([len + r(-1, 3), wid * r(0.12, 0.3)], [len + r(-1, 3), wid * r(0.7, 0.88)]);
  for (let i = steps; i >= 0; i--) pts.push([(len * i) / steps + (i % steps ? r(-6, 6) : 0), wid + r(-wob, wob)]);
  pts.push([r(-3, 1), wid * r(0.7, 0.88)], [r(-3, 1), wid * r(0.12, 0.3)]);
  return pts;
}
/** Traccia il contorno passando morbido tra i punti (curve per i punti medi). */
function trace(ctx, pts, dx = 0, dy = 0) {
  const n = pts.length;
  const mid = (i) => [(pts[i][0] + pts[(i + 1) % n][0]) / 2 + dx, (pts[i][1] + pts[(i + 1) % n][1]) / 2 + dy];
  ctx.beginPath();
  ctx.moveTo(...mid(n - 1));
  for (let i = 0; i < n; i++) ctx.quadraticCurveTo(pts[i][0] + dx, pts[i][1] + dy, ...mid(i));
  ctx.closePath();
}

/**
 * Un'asse dipinta a strati, come una texture fatta a mano: tinta di fondo, chiazze larghe di tono,
 * venature a pennellata, fili di venatura sottili, pennello asciutto, nodi, crepe e spigoli consumati.
 * x,y = angolo; len lungo la venatura, wid di traverso. Con vertical l'asse corre dall'alto in basso.
 */
function board(ctx, r, { x, y, len, wid, hue, sat, lum, vertical = false }) {
  ctx.save();
  if (vertical) ctx.transform(0, 1, 1, 0, 0, 0); // scambia gli assi: si disegna sempre "in orizzontale"
  ctx.translate(x, y);
  const pts = outline(r, len, wid);
  trace(ctx, pts);
  ctx.fillStyle = hsl(hue, sat, lum);
  ctx.fill();
  ctx.save();
  ctx.clip();

  // chiazze larghe: il legno non ha mai una tinta sola
  for (let i = 0, n = Math.round(len / 260) + 2; i < n; i++) {
    const dark = r() < 0.5;
    ctx.fillStyle = hsl(hue + r(-5, 5), sat + r(-8, 6), lum + (dark ? r(-7, -3) : r(3, 7)), r(0.25, 0.45));
    lens(ctx, r(-0.2, 0.8) * len, r(0, 1) * wid, r(0.25, 0.6) * len, r(0.25, 0.55) * wid, r(-6, 6));
  }
  // venature a pennellata
  for (let i = 0, n = Math.round((len * wid) / 5200) + 4; i < n; i++) {
    const dark = r() < 0.62;
    ctx.fillStyle = hsl(hue + r(-4, 3), sat + r(-6, 6), lum + (dark ? r(-10, -4) : r(4, 9)), r(0.35, 0.7));
    lens(ctx, r(-0.1, 0.9) * len, r(0.06, 0.94) * wid, r(0.12, 0.6) * len, r() < 0.6 ? r(0.8, 2.4) : r(2.4, wid * 0.1), r(-3, 3));
  }
  // fili di venatura: linee sottili e ondulate che seguono l'asse
  ctx.lineCap = 'round';
  for (let i = 0, n = Math.round(wid / 7) + 3; i < n; i++) {
    const yy = r(0.05, 0.95) * wid;
    const x0 = r(-0.1, 0.7) * len;
    const l = r(0.15, 0.55) * len;
    ctx.strokeStyle = hsl(hue - 3, sat, lum - r(8, 14), r(0.2, 0.4));
    ctx.lineWidth = r(0.7, 1.5);
    ctx.beginPath();
    ctx.moveTo(x0, yy);
    ctx.bezierCurveTo(x0 + l * 0.3, yy + r(-3, 3), x0 + l * 0.7, yy + r(-3, 3), x0 + l, yy + r(-2, 2));
    ctx.stroke();
  }
  // pennello asciutto: ciuffi di tratti corti e chiari
  for (let i = 0, n = Math.round(len / 200) + 1; i < n; i++) {
    const cx = r(0, 1) * len;
    const cy = r(0.15, 0.85) * wid;
    ctx.strokeStyle = hsl(hue + 4, sat - 4, lum + r(9, 15), r(0.14, 0.26));
    for (let k = 0; k < 7; k++) {
      ctx.lineWidth = r(0.8, 2);
      ctx.beginPath();
      const sx = cx + r(-40, 40);
      const sy = cy + r(-8, 8);
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + r(18, 60), sy + r(-1.5, 1.5));
      ctx.stroke();
    }
  }
  // nodo, ogni tanto: anelli schiacciati con il cuore scuro
  if (r() < 0.3 && len > 260) {
    const kx = r(0.15, 0.85) * len;
    const ky = r(0.3, 0.7) * wid;
    const kr = r(5, 9);
    for (let k = 3; k > 0; k--) {
      ctx.fillStyle = hsl(hue - 3, sat, lum - 4 - (3 - k) * 6, 0.75);
      ctx.beginPath();
      ctx.ellipse(kx + r(-1, 1), ky + r(-1, 1), k * kr, k * kr * r(0.38, 0.5), r(-0.15, 0.15), 0, 7);
      ctx.fill();
    }
  }
  // crepa che parte da una testa
  if (r() < 0.35) {
    const fromLeft = r() < 0.5;
    const l = r(40, 170);
    ctx.fillStyle = hsl(16, 45, 12, 0.8);
    lens(ctx, fromLeft ? -4 : len - l + 4, r(0.2, 0.8) * wid, l, r(1, 2.2), r(-2, 2));
  }
  // spigoli consumati: bordo in ombra tutt'attorno, poi il filo di luce verso la lanterna
  trace(ctx, pts);
  ctx.strokeStyle = hsl(hue - 4, sat, lum - 14, 0.7);
  ctx.lineWidth = 8;
  ctx.stroke();
  trace(ctx, pts, vertical ? 3 : -2, vertical ? -2 : 3);
  ctx.strokeStyle = hsl(hue + 5, sat + 4, lum + 14, 0.6);
  ctx.lineWidth = 4;
  ctx.setLineDash([r(40, 120), r(6, 30), r(60, 200), r(4, 18)]); // la luce si interrompe dove lo spigolo è rovinato
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // scheggiature sul bordo: piccoli triangoli che lasciano vedere il fondo scuro
  ctx.fillStyle = hsl(16, 45, 11);
  for (let i = 0; i < 3; i++) {
    if (r() < 0.5) {
      const a = r(0.05, 0.95) * len;
      const top = r() < 0.5;
      ctx.beginPath();
      ctx.moveTo(a, top ? -3 : wid + 3);
      ctx.lineTo(a + r(10, 30), top ? -3 : wid + 3);
      ctx.lineTo(a + r(4, 16), top ? r(3, 7) : wid - r(3, 7));
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Dipinge file di assi consumate (stesso stile del tavolo della cabina) su un canvas w×h: serve come texture
 * per il bordo del tavolo di cristallo. rows = larghezze delle assi; hue/sat/lum = tinta di base.
 */
export function paintPlanks(ctx, w, h, { seed = 1, rows = [h], hue = 24, sat = 56, lum = 40 } = {}) {
  const r = rng(seed);
  ctx.fillStyle = hsl(16, 45, 11);
  ctx.fillRect(0, 0, w, h);
  let y = 0;
  for (const wid of rows) {
    // due o tre assi in fila, con i giunti in punti a caso
    const cuts = [0, ...Array.from({ length: Math.round(r(1, 2.4)) }, () => r(0.2, 0.8) * w).sort((a, b) => a - b), w];
    for (let i = 0; i < cuts.length - 1; i++) {
      board(ctx, r, { x: cuts[i] + 2, y: y + 2, len: cuts[i + 1] - cuts[i] - 4, wid: wid - 4, hue: hue + r(-3, 3), sat: sat + r(-5, 5), lum: lum + r(-4, 4) });
      if (i) for (const dy of [0.3, 0.7]) nail(ctx, cuts[i] + 12, y + wid * dy);
    }
    y += wid;
  }
}

function nail(ctx, x, y) {
  ctx.fillStyle = hsl(20, 30, 12);
  ctx.beginPath();
  ctx.arc(x, y, 3.4, 0, 7);
  ctx.fill();
  ctx.fillStyle = hsl(30, 25, 45, 0.8);
  ctx.beginPath();
  ctx.arc(x + 0.9, y - 0.9, 1.3, 0, 7);
  ctx.fill();
}

export function paintTable(ctx) {
  const r = rng(20261231);
  const { x: TX, y: TY, w: TW, h: TH, frame: F } = TABLE;

  // ── pavimento della cabina: assi verticali, fredde e in ombra ──
  ctx.fillStyle = hsl(210, 30, 6);
  ctx.fillRect(0, 0, 1600, 900);
  for (let x = -20; x < 1600; ) {
    const w = r(96, 132);
    board(ctx, r, { x: -10, y: x, len: 920, wid: w - 4, hue: r(200, 214), sat: r(22, 30), lum: r(13, 17), vertical: true });
    x += w;
  }

  // ── ombra del tavolo sul pavimento (la lanterna è in alto a destra) ──
  ctx.save();
  ctx.filter = 'blur(14px)';
  ctx.fillStyle = 'rgba(4, 6, 12, .7)';
  ctx.fillRect(TX - 22, TY + 8, TW + 16, TH + 22);
  ctx.restore();

  // ── fondo scuro del tavolo: si intravede nelle fessure ──
  ctx.fillStyle = hsl(16, 45, 11);
  ctx.fillRect(TX, TY, TW, TH);

  // ── assi del piano: strette (un manifesto ne copre due o tre), a correre in orizzontale ──
  const ix = TX + F;
  const iw = TW - 2 * F;
  for (let y = TY + F; y < TY + TH - F - 8; ) {
    const wid = Math.min(r(54, 74), TY + TH - F - y);
    const hue = r(21, 28);
    const sat = r(52, 62);
    const lum = r(37, 45);
    // una o due assi in fila, con il giunto in un punto a caso
    const joint = r() < 0.7 ? r(0.25, 0.75) * iw : 0;
    const parts = joint ? [[ix, joint - 2], [ix + joint + 1, iw - joint - 1]] : [[ix, iw]];
    parts.forEach(([bx, len], i) => {
      board(ctx, r, { x: bx, y: y, len, wid: wid - 3, hue: hue + i * r(-2, 2), sat, lum: lum + i * r(-3, 3) });
    });
    if (joint) {
      for (const dx of [-13, 14]) for (const dy of [0.28, 0.72]) nail(ctx, ix + joint + dx, y + wid * dy);
    }
    y += wid;
  }

  // ── cornice: quattro assi più scure tutt'attorno, inchiodate agli angoli ──
  const fr = { hue: 19, sat: 56, lum: 29 };
  board(ctx, r, { x: TX, y: TY, len: TW, wid: F, ...fr });
  board(ctx, r, { x: TX, y: TY + TH - F, len: TW, wid: F, ...fr, lum: 25 });
  board(ctx, r, { x: TY + F + 1, y: TX, len: TH - 2 * F - 2, wid: F, ...fr, lum: 26, vertical: true });
  board(ctx, r, { x: TY + F + 1, y: TX + TW - F, len: TH - 2 * F - 2, wid: F, ...fr, vertical: true });
  for (const cx of [TX + F / 2, TX + TW - F / 2]) for (const cy of [TY + F / 2, TY + TH - F / 2]) nail(ctx, cx, cy);

  // ── segni d'uso: l'alone di un boccale e qualche graffio ──
  ctx.strokeStyle = hsl(18, 50, 20, 0.35);
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(1250, 792, 40, 38, 0.2, 0.4, 5.6);
  ctx.stroke();
  // macchie scure larghe (vino, bruciature) e gocce di cera vicino alle candele
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = hsl(15, 50, 14, r(0.12, 0.22));
    ctx.beginPath();
    ctx.ellipse(r(120, 1480), r(120, 800), r(18, 60), r(12, 36), r(0, 3), 0, 7);
    ctx.fill();
  }
  for (const [cx, cy] of [[1318, 786], [462, 786]]) {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = hsl(4, 66, r(30, 38));
      ctx.beginPath();
      ctx.ellipse(cx + r(-62, 62), cy + r(-44, 44), r(2.5, 7), r(2, 5), r(0, 3), 0, 7);
      ctx.fill();
    }
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const sx = r(120, 1480);
    const sy = r(120, 800);
    const a = r(-0.5, 0.5) + (r() < 0.5 ? 0 : 1.2);
    const l = r(30, 110);
    ctx.strokeStyle = hsl(28, 55, 58, 0.3);
    ctx.lineWidth = r(1, 2.2);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l);
    ctx.stroke();
  }
}
