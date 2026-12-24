// Each illusion draws into a 400 x 300 frame. `k` (0 to 1) is the reveal amount:
// 0 is the full illusion, 1 is the context taken away so the truth is plain.
// Every round is generated with random sizes and colours, and sometimes the two
// things really are different, so you can't just answer "Same" every time.

export type Answer = 0 | 1 | 2; // first, same, second
export type Round = {
  id: string;
  name: string;
  question: string;
  labels: [string, string, string];
  answer: Answer;
  illusionPull: Answer; // what the illusion tempts you to say
  why: string;
  draw(g: CanvasRenderingContext2D, k: number): void;
};

type Rand = () => number;
const between = (r: Rand, a: number, b: number) => a + r() * (b - a);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const grey = (v: number) => `rgb(${v},${v},${v})`;

// Decide whether the two things are truly equal, and if not, which way the real difference goes.
// The real difference always goes against the illusion, so the illusion still tempts the wrong answer.
function truth(r: Rand, against: 0 | 2): { answer: Answer; delta: number } {
  if (r() < 0.6) return { answer: 1, delta: 0 };
  return { answer: against === 0 ? 2 : 0, delta: 1 };
}

function guides(g: CanvasRenderingContext2D, k: number, ys: number[], x0: number, x1: number) {
  if (k < 0.4) return;
  g.save();
  g.globalAlpha = Math.min(1, (k - 0.4) / 0.4);
  g.strokeStyle = "#d6336c";
  g.setLineDash([5, 5]);
  g.lineWidth = 1.5;
  for (const y of ys) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
  g.restore();
}

// ---------- 1. Shade on two backgrounds ----------
function shade(r: Rand): Round {
  const base = Math.round(between(r, 110, 150));
  const darkSide = r() < 0.5 ? 0 : 2; // which square sits on the dark background
  // On a dark background a grey looks lighter, so the illusion pulls towards the OTHER square being darker.
  const pull: Answer = darkSide === 0 ? 2 : 0;
  const t = truth(r, pull as 0 | 2);
  const diff = 16;
  const a = base + (t.answer === 0 ? -diff / 2 : t.answer === 2 ? diff / 2 : 0);
  const b = base + (t.answer === 2 ? -diff / 2 : t.answer === 0 ? diff / 2 : 0);
  return {
    id: "shade", name: "Same grey?", question: "Which square is darker?", labels: ["Left", "Same", "Right"], answer: t.answer, illusionPull: pull,
    why: "Your brain judges a shade by what's around it. Next to dark, grey looks light, and next to light it looks dark.",
    draw(g, k) {
      const l = darkSide === 0 ? 30 : 225, rr = darkSide === 0 ? 225 : 30;
      g.fillStyle = grey(Math.round(lerp(l, 128, k))); g.fillRect(0, 0, 200, 300);
      g.fillStyle = grey(Math.round(lerp(rr, 128, k))); g.fillRect(200, 0, 200, 300);
      g.fillStyle = grey(a); g.fillRect(65, 115, 70, 70);
      g.fillStyle = grey(b); g.fillRect(265, 115, 70, 70);
      if (k > 0.5) { g.globalAlpha = (k - 0.5) * 2; g.fillStyle = grey(a); g.fillRect(135, 140, 65, 20); g.fillStyle = grey(b); g.fillRect(200, 140, 65, 20); g.globalAlpha = 1; }
    },
  };
}

// ---------- 2. Arrow tips (Müller-Lyer) ----------
function arrows(r: Rand): Round {
  const L = between(r, 170, 210);
  const inwardTop = r() < 0.5; // top line has fins pointing in (looks shorter)
  const pull: Answer = inwardTop ? 2 : 0;
  const t = truth(r, pull as 0 | 2);
  const d = 14;
  const lt = L + (t.answer === 0 ? d : t.answer === 2 ? -d : 0);
  const lb = L;
  return {
    id: "arrows", name: "Arrow tips", question: "Which line is longer?", labels: ["Top", "Same", "Bottom"], answer: t.answer, illusionPull: pull,
    why: "The fins trick your sense of where each line ends. Fins pointing out make a line seem longer.",
    draw(g, k) {
      g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 400, 300);
      const line = (y: number, len: number, inward: boolean) => {
        const x0 = 200 - len / 2, x1 = 200 + len / 2, f = 26, dir = inward ? 1 : -1;
        g.strokeStyle = "#1f1f1f"; g.lineWidth = 4; g.lineCap = "round";
        g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
        g.globalAlpha = 1 - k;
        g.beginPath();
        g.moveTo(x0 + dir * f * 0.8, y - f * 0.6); g.lineTo(x0, y); g.lineTo(x0 + dir * f * 0.8, y + f * 0.6);
        g.moveTo(x1 - dir * f * 0.8, y - f * 0.6); g.lineTo(x1, y); g.lineTo(x1 - dir * f * 0.8, y + f * 0.6);
        g.stroke();
        g.globalAlpha = 1;
        return [x0, x1];
      };
      const [a0, a1] = line(100, lt, inwardTop);
      const [b0, b1] = line(200, lb, !inwardTop);
      if (k > 0.4) {
        g.globalAlpha = Math.min(1, (k - 0.4) / 0.4); g.strokeStyle = "#d6336c"; g.setLineDash([5, 5]); g.lineWidth = 1.5;
        for (const x of [a0, a1, b0, b1]) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x, 230); g.stroke(); }
        g.setLineDash([]); g.globalAlpha = 1;
      }
    },
  };
}

// ---------- 3. Big and small neighbours (Ebbinghaus) ----------
function circles(r: Rand): Round {
  const R = between(r, 20, 26);
  const bigRingLeft = r() < 0.5; // big neighbours make the centre look small
  const pull: Answer = bigRingLeft ? 2 : 0;
  const t = truth(r, pull as 0 | 2);
  const d = 3;
  const ra = R + (t.answer === 0 ? d : t.answer === 2 ? -d : 0), rb = R;
  const hue = Math.floor(between(r, 0, 360));
  return {
    id: "circles", name: "Crowded circles", question: "Which middle circle is bigger?", labels: ["Left", "Same", "Right"], answer: t.answer, illusionPull: pull,
    why: "Sizes are judged against neighbours. Ringed by big circles, a circle looks small, and ringed by tiny ones it looks big.",
    draw(g, k) {
      g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 400, 300);
      const ring = (cx: number, big: boolean) => {
        g.fillStyle = "#9aa5b1"; g.globalAlpha = 1 - k;
        const n = big ? 6 : 8, dist = big ? 68 : 40, rad = big ? 26 : 8;
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.beginPath(); g.arc(cx + Math.cos(a) * dist, 150 + Math.sin(a) * dist, rad, 0, 6.28); g.fill(); }
        g.globalAlpha = 1;
      };
      ring(105, bigRingLeft); ring(295, !bigRingLeft);
      g.fillStyle = `hsl(${hue} 80% 55%)`;
      g.beginPath(); g.arc(105, 150, ra, 0, 6.28); g.fill();
      g.beginPath(); g.arc(295, 150, rb, 0, 6.28); g.fill();
      guides(g, k, [150 - ra, 150 + ra], 60, 150);
      guides(g, k, [150 - rb, 150 + rb], 250, 340);
    },
  };
}

// ---------- 4. Railway lines (Ponzo) ----------
function rails(r: Rand): Round {
  const L = between(r, 90, 120);
  const pull: Answer = 0; // the top bar, further "away", looks longer
  const t = truth(r, 0);
  const d = 9;
  const lt = L + (t.answer === 2 ? -d : 0), lb = L + (t.answer === 0 ? -d : 0);
  return {
    id: "rails", name: "Railway lines", question: "Which yellow bar is longer?", labels: ["Top", "Same", "Bottom"], answer: t.answer, illusionPull: pull,
    why: "The lines look like a track going into the distance, so your brain thinks the top bar is further away and must be bigger.",
    draw(g, k) {
      g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 400, 300);
      g.globalAlpha = 1 - k;
      g.strokeStyle = "#5c4a3a"; g.lineWidth = 4;
      g.beginPath(); g.moveTo(185, 10); g.lineTo(40, 295); g.moveTo(215, 10); g.lineTo(360, 295); g.stroke();
      g.lineWidth = 3; g.strokeStyle = "#a08c78";
      for (let i = 0; i < 9; i++) { const y = 30 + i * i * 3.4; const half = 15 + (y - 10) * 0.51; g.beginPath(); g.moveTo(200 - half, y); g.lineTo(200 + half, y); g.stroke(); }
      g.globalAlpha = 1;
      g.fillStyle = "#f2b705";
      g.fillRect(200 - lt / 2, 80, lt, 12);
      g.fillRect(200 - lb / 2, 220, lb, 12);
      if (k > 0.4) {
        g.globalAlpha = Math.min(1, (k - 0.4) / 0.4); g.strokeStyle = "#d6336c"; g.setLineDash([5, 5]); g.lineWidth = 1.5;
        for (const x of [200 - lt / 2, 200 + lt / 2, 200 - lb / 2, 200 + lb / 2]) { g.beginPath(); g.moveTo(x, 60); g.lineTo(x, 250); g.stroke(); }
        g.setLineDash([]); g.globalAlpha = 1;
      }
    },
  };
}

// ---------- 5. Bar on a gradient ----------
function gradientBar(r: Rand): Round {
  const v = Math.round(between(r, 115, 140));
  const darkLeft = r() < 0.5;
  const pull: Answer = darkLeft ? 2 : 0; // the end on the light background looks darker
  const t = truth(r, pull as 0 | 2);
  const d = 14;
  const vl = v + (t.answer === 0 ? -d / 2 : t.answer === 2 ? d / 2 : 0);
  const vr = v + (t.answer === 2 ? -d / 2 : t.answer === 0 ? d / 2 : 0);
  return {
    id: "gradient", name: "Fading bar", question: "Which end of the bar is darker?", labels: ["Left end", "Same", "Right end"], answer: t.answer, illusionPull: pull,
    why: "The background fades from dark to light, and the bar seems to fade the opposite way. It's the same contrast trick as the grey squares.",
    draw(g, k) {
      const gr = g.createLinearGradient(0, 0, 400, 0);
      const a = darkLeft ? 20 : 235, b = darkLeft ? 235 : 20;
      gr.addColorStop(0, grey(Math.round(lerp(a, 128, k)))); gr.addColorStop(1, grey(Math.round(lerp(b, 128, k))));
      g.fillStyle = gr; g.fillRect(0, 0, 400, 300);
      const bar = g.createLinearGradient(40, 0, 360, 0);
      bar.addColorStop(0, grey(vl)); bar.addColorStop(1, grey(vr));
      g.fillStyle = bar; g.fillRect(40, 130, 320, 40);
    },
  };
}

// ---------- 6. Upside-down T ----------
function tee(r: Rand): Round {
  const L = between(r, 150, 190);
  const pull: Answer = 0; // the upright line looks longer
  const t = truth(r, 0);
  const d = 14;
  const vert = L + (t.answer === 2 ? -d : 0), hor = L + (t.answer === 0 ? -d : 0);
  return {
    id: "tee", name: "Upside-down T", question: "Which line is longer?", labels: ["Upright", "Same", "Flat"], answer: t.answer, illusionPull: pull,
    why: "We overestimate upright lengths, and the flat line is cut in half by the upright, which makes each half seem short.",
    draw(g, k) {
      g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 400, 300);
      g.strokeStyle = "#1f1f1f"; g.lineWidth = 5; g.lineCap = "butt";
      const base = 250;
      // reveal: swing the upright down so it lies beside the flat line
      const ang = -Math.PI / 2 * (1 - k);
      g.beginPath(); g.moveTo(200 - hor / 2, base); g.lineTo(200 + hor / 2, base); g.stroke();
      g.strokeStyle = k > 0 ? "#d6336c" : "#1f1f1f";
      const ox = lerp(200, 200 - hor / 2, k), oy = lerp(base, base - 16, k);
      g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + Math.cos(ang) * vert, oy + Math.sin(ang) * vert); g.stroke();
    },
  };
}

// ---------- 7. Two arcs (Jastrow) ----------
function arcs(r: Rand): Round {
  const pull: Answer = 2; // the lower shape looks bigger
  const t = truth(r, 2);
  const s = 1, sTop = t.answer === 0 ? 1.08 : 1, sBot = t.answer === 2 ? 1.08 : 1;
  const hue = Math.floor(between(r, 0, 360));
  const shape = (g: CanvasRenderingContext2D, x: number, y: number, sc: number, col: string) => {
    g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = col;
    g.beginPath(); g.arc(0, 260, 260, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42); g.arc(0, 260, 200, -Math.PI / 2 + 0.42, -Math.PI / 2 - 0.42, true); g.closePath(); g.fill();
    g.restore();
  };
  return {
    id: "arcs", name: "Curved blocks", question: "Which shape is bigger?", labels: ["Top", "Same", "Bottom"], answer: t.answer, illusionPull: pull,
    why: "Your brain compares the short inner edge of the top shape with the long outer edge of the bottom one, so the bottom looks bigger.",
    draw(g, k) {
      g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 400, 300);
      const topY = lerp(10, 40, k), botY = lerp(85, 40, k);
      const topX = lerp(200, 120, k), botX = lerp(200, 280, k);
      shape(g, topX, topY, sTop * 0.95, `hsl(${hue} 70% 55%)`);
      shape(g, botX, botY, sBot * 0.95, `hsl(${(hue + 150) % 360} 60% 50%)`);
    },
  };
}

// ---------- 8. Coloured squares on stripes (colour assimilation) ----------
function stripes(r: Rand): Round {
  const hue = Math.floor(between(r, 0, 360));
  const pull: Answer = 0; // the square on the light stripes looks lighter
  const t = truth(r, 0);
  const lA = 58, lB = t.answer === 2 ? 64 : 58;
  return {
    id: "stripes", name: "Striped squares", question: "Which coloured square is lighter?", labels: ["Left", "Same", "Right"], answer: t.answer, illusionPull: pull,
    why: "Thin stripes blend into the colour beside them. White stripes make a colour look paler, and black stripes make it look deeper.",
    draw(g, k) {
      g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 400, 300);
      for (let y = 40; y < 260; y += 10) {
        g.globalAlpha = 1 - k;
        g.fillStyle = "#ffffff"; g.fillRect(20, y, 170, 5);
        g.fillStyle = "#111111"; g.fillRect(210, y, 170, 5);
        g.globalAlpha = 1;
        if (y >= 110 && y < 190) {
          g.fillStyle = `hsl(${hue} 75% ${lA}%)`; g.fillRect(65, y + 5, 80, 5);
          g.fillStyle = `hsl(${hue} 75% ${lB}%)`; g.fillRect(255, y + 5, 80, 5);
          if (k > 0) { g.globalAlpha = k; g.fillStyle = `hsl(${hue} 75% ${lA}%)`; g.fillRect(65, y, 80, 5); g.fillStyle = `hsl(${hue} 75% ${lB}%)`; g.fillRect(255, y, 80, 5); g.globalAlpha = 1; }
        }
      }
      g.strokeStyle = "#cfc8b8"; g.lineWidth = 1; g.strokeRect(20, 40, 170, 220); g.strokeRect(210, 40, 170, 220);
    },
  };
}

// ---------- 9. Square in a frame (Delboeuf) ----------
function rings(r: Rand): Round {
  const R = between(r, 26, 32);
  const tightLeft = r() < 0.5; // a tight ring makes the dot look bigger
  const pull: Answer = tightLeft ? 0 : 2;
  const t = truth(r, pull as 0 | 2);
  const d = 3;
  const ra = R + (t.answer === 0 ? d : 0) - (t.answer === 2 ? 0 : 0), rb = R + (t.answer === 2 ? d : 0);
  return {
    id: "rings", name: "Dot in a ring", question: "Which dark dot is bigger?", labels: ["Left", "Same", "Right"], answer: t.answer, illusionPull: pull,
    why: "A ring hugging the dot makes the dot seem to fill more space. A wide ring leaves empty space, so the dot looks small.",
    draw(g, k) {
      g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 400, 300);
      g.strokeStyle = "#7d8691"; g.lineWidth = 3; g.globalAlpha = 1 - k;
      g.beginPath(); g.arc(105, 150, (tightLeft ? ra : ra) + (tightLeft ? 6 : 50), 0, 6.28); g.stroke();
      g.beginPath(); g.arc(295, 150, rb + (tightLeft ? 50 : 6), 0, 6.28); g.stroke();
      g.globalAlpha = 1;
      g.fillStyle = "#26323f";
      g.beginPath(); g.arc(105, 150, ra, 0, 6.28); g.fill();
      g.beginPath(); g.arc(295, 150, rb, 0, 6.28); g.fill();
      guides(g, k, [150 - ra, 150 + ra], 60, 150);
      guides(g, k, [150 - rb, 150 + rb], 250, 340);
    },
  };
}

// ---------- 10. Wonky wall (café wall) ----------
function wall(r: Rand): Round {
  const shift = between(r, 0.22, 0.3);
  const tilted = false; // always straight: this one is about seeing slopes that aren't there
  return {
    id: "wall", name: "Wonky wall", question: "Are the grey lines between the rows straight across?", labels: ["Sloping", "Straight", "Curved"], answer: tilted ? 0 : 1, illusionPull: 0,
    why: "The staggered black and white tiles blur together along each line and fool your eye into seeing wedges. The lines are dead straight.",
    draw(g, k) {
      g.fillStyle = "#888"; g.fillRect(0, 0, 400, 300);
      const s = 36, rows = 7;
      for (let row = 0; row < rows; row++) {
        const y = 18 + row * (s + 3) + (tilted ? row * 0 : 0);
        const off = ((row % 4 === 1 || row % 4 === 3) ? shift : row % 4 === 2 ? shift * 2 : 0) * s * 2 * (1 - k);
        for (let col = -2; col < 14; col++) {
          g.fillStyle = col % 2 === 0 ? "#111" : "#fff";
          const tilt = tilted ? (col * s) * 0.012 : 0;
          g.fillRect(col * s + off, y + tilt, s, s);
        }
      }
      if (k > 0.4) { g.globalAlpha = Math.min(1, (k - 0.4) / 0.4); g.strokeStyle = "#d6336c"; g.lineWidth = 1.5; g.setLineDash([6, 5]); for (let row = 1; row < rows; row++) { const y = 18 + row * (s + 3) - 1.5; g.beginPath(); g.moveTo(0, y); g.lineTo(400, y); g.stroke(); } g.setLineDash([]); g.globalAlpha = 1; }
    },
  };
}

export const MAKERS = [shade, arrows, circles, rails, gradientBar, tee, arcs, stripes, rings, wall];

export function makeGame(rand: Rand, count = 12): Round[] {
  // Every illusion once, in a shuffled order, then two repeats with new numbers.
  const order = MAKERS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  while (order.length < count) order.push(Math.floor(rand() * MAKERS.length));
  return order.slice(0, count).map((i) => MAKERS[i](rand));
}
