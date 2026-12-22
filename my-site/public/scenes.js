// One stage per project. Sizes are in points, a hundred to a stage unit; the page is
// 1000 wide. `x` is the centre of a piece, `z` its place between hinge (0) and front (1).
// Every stage holds a paper strip in its own shape. Opening a project straightens that strip.
import { cut, wash, grad, roof, matrix, white, black } from './paper.js';
const { sin, cos, PI, abs, min, max, floor, atan2 } = Math;
const TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const smooth = (x) => x * x * (3 - 2 * x);
const mix = (a, b, t) => a + (b - a) * t;
export const DEPTH = 3.3, WIDE = 10, TALL = 4.9;

const rect = (p, x, y, w, h) => p.rect(x, y, w, h);
const poly = (p, ...v) => { p.moveTo(v[0], v[1]); for (let i = 2; i < v.length; i += 2) p.lineTo(v[i], v[i + 1]); p.closePath(); };
const disc = (p, x, y, r) => { p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); };
const solid = (a) => (g) => { g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(0, 0, g.canvas.width, g.canvas.height); };
const ink = (g, a = 0.95) => (g.fillStyle = `rgba(0,0,0,${a})`);
const waves = (w, h, n, a) => (p) => {
  p.moveTo(0, h);
  p.lineTo(0, a + 4);
  const s = w / n;
  for (let i = 0; i < n; i++) {
    p.quadraticCurveTo(s * (i + 0.28), -a * 0.2, s * (i + 0.5), a + 3);
    p.quadraticCurveTo(s * (i + 0.75), a * 2.1, s * (i + 1), a + 4);
  }
  p.lineTo(w, h);
  p.closePath();
};
const tree = (k = 1) => (p) => {
  rect(p, 54 * k, 70 * k, 10 * k, 80 * k);
  for (const [x, y, q] of [[40, 50, 36], [78, 42, 34], [60, 26, 25], [58, 64, 32]]) disc(p, x * k, y * k, q * k);
};
const car = (p) => {
  p.moveTo(4, 44);
  p.bezierCurveTo(6, 30, 22, 30, 34, 27);
  p.bezierCurveTo(48, 8, 60, 6, 84, 6);
  p.bezierCurveTo(108, 6, 118, 16, 128, 28);
  p.bezierCurveTo(146, 30, 150, 34, 150, 48);
  p.lineTo(4, 48);
  p.closePath();
};
const carTone = (g) => {
  wash(0, 0, 0, 60, 0.12, 0.5)(g);
  ink(g);
  g.beginPath();
  g.moveTo(44, 27); g.lineTo(58, 12); g.lineTo(76, 12); g.lineTo(76, 27); g.closePath();
  g.moveTo(82, 27); g.lineTo(82, 12); g.quadraticCurveTo(104, 12, 114, 27); g.closePath();
  g.fill();
};

// Each entry returns pieces. `cut` runs only when the stage is first needed.
const piece = (w, h, x, z, path, tone, o = {}) => ({ w, h, x, z, y: 0, d: 0, tint: 'ink', ...o, make: () => cut(w, h, path, tone, o) });

export const stages = {
  verdant: {
    pieces() {
      const list = [];
      for (let i = 0; i < 6; i++) {
        const R = 322 - i * 43, w = R * 2, h = R + 8, th = 21;
        list.push(piece(w, h, 0, 0.1 + i * 0.075, (p) => {
          const pt = (q, a) => { const v = q + 7 * sin(a * 5 + i * 1.3) * (i % 2 ? 1 : -1); return [R + v * cos(a), h - 1 - v * sin(a)]; };
          // ridges break off and fork, as they do in a print
          const gaps = [[0.34, 0.71], [0.18, 0.55, 0.86], [0.42, 0.66], [0.25, 0.8], [0.52], [0.3]][i], ends = [-0.02, ...gaps, 1.02];
          for (let g = 1; g < ends.length; g++) {
            const a0 = (ends[g - 1] + 0.018) * PI, a1 = (ends[g] - 0.018) * PI, n = 40, fork = g === 2 && i < 4;
            for (let j = 0; j <= n; j++) { const [x, y] = pt(R - 12, mix(a0, a1, j / n)); j ? p.lineTo(x, y) : p.moveTo(x, y); }
            for (let j = n; j >= 0; j--) p.lineTo(...pt(R - 12 - th, mix(a0, a1, j / n)));
            p.closePath();
            if (fork) for (let j = 0; j <= 12; j++) { const q = j / 12, [x, y] = pt(R - 20 - 26 * smooth(q), a0 - q * 0.2); j ? p.lineTo(x, y) : p.moveTo(x, y); if (j === 12) { for (let k = 12; k >= 0; k--) p.lineTo(...pt(R - 32 - 26 * smooth(k / 12), a0 - (k / 12) * 0.2)); p.closePath(); } }
          }
        }, wash(0, 0, w, 0, i % 2 ? 0.95 : 0.25, i % 2 ? 0.45 : 0.9), {
          tint: i % 3 === 2 ? 'deep' : 'ink', cell: 4.4, d: i * 0.55,
          live: (m, t) => { m.tilt = sin(t * 0.9 - i * 0.55) * 0.025; },
        }));
      }
      return list;
    },
    half: 0.44,
    // a whorl, read from the outside in
    strip: (u, t) => {
      const a = PI * 1.04 - u * TAU * 0.9, r = mix(2.5, 1.25, u ** 1.3) + 0.05 * sin(a * 5 + t);
      return [r * cos(a) * 1.04, 1.98 + r * sin(a) * 0.76, 2.35 + 0.35 * sin(u * 5 + t * 0.6), 0, 0.1, -1];
    },
  },

  cryptofactor: {
    pieces() {
      const list = [], v = [0.32, 0.4, 0.34, 0.46, 0.41, 0.55, 0.5, 0.44, 0.58, 0.66, 0.6, 0.72, 0.68, 0.8, 0.74, 0.86, 0.92];
      for (const up of [0, 1])
        list.push(piece(940, 400, 0, up ? 0.2 : 0.08, (p) => {
          v.forEach((k, i) => {
            const prev = i ? v[i - 1] : 0.24;
            if (Number(k > prev) !== up) return;
            const x = 14 + i * 54, top = 390 - max(k, prev) * 380, bottom = 390 - min(k, prev) * 380 + 22;
            p.roundRect(x, top, 34, bottom - top, 4);
            rect(p, x + 15, top - 26, 4, 26);
            rect(p, x + 15, bottom, 4, 400 - bottom);
          });
        }, wash(0, 0, 0, 400, up ? 0.95 : 0.85, up ? 0.35 : 0.2), { tint: up ? 'deep' : 'ink', cell: 3.6, d: up }));
      const board = (x, z, s, d) => piece(s, s + 26, x, z, (p) => { p.roundRect(1, 1, s - 2, s - 2, 6); rect(p, s * 0.2, s, 12, 26); rect(p, s * 0.8 - 12, s, 12, 26); }, (g) => {
        const q = (s - 28) / 8;
        for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { ink(g, 0.08 + 0.9 * abs(matrix[i][j])); g.fillRect(14 + i * q, 14 + j * q, q - 3, q - 3); }
      }, { cell: 2.7, d });
      list.push(board(338, 0.86, 178, 2.4));
      for (const [x, z, n, d] of [[-392, 0.82, 6, 2], [-286, 0.92, 3, 2.6]])
        list.push(piece(112, n * 17 + 26, x, z, (p) => {
          p.moveTo(2, 14); p.ellipse(56, 14, 54, 13, 0, PI, 0); p.lineTo(110, n * 17 + 10); p.ellipse(56, n * 17 + 10, 54, 13, 0, 0, PI); p.closePath();
        }, (g) => {
          wash(0, 0, 112, 0, 0.05, 0.6)(g); g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.95)';
          for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(56, 14 + i * 17, 54, 13, 0, 0, PI); g.stroke(); }
        }, { tint: 'ink', cell: 2.7, d }));
      return list;
    },
    half: 0.46,
    // a folded price line
    strip: (u, t) => {
      const P = [[-4.4, 0.7], [-3, 2.05], [-1.9, 1.15], [-0.4, 2.75], [0.75, 1.75], [2.3, 3.45], [3.05, 2.85], [4.3, 4.15]];
      const k = u * (P.length - 1), i = min(P.length - 2, floor(k)), f = k - i, e = 0.12;
      const at = (n, q) => [mix(P[n][0], P[n + 1][0], q), mix(P[n][1], P[n + 1][1], q)];
      let [x, y] = at(i, f);
      if (f < e && i) { const [a, b] = at(i - 1, 1 - e + f), w = 0.5 - f / e / 2; x = mix(x, a, w * w * 2); y = mix(y, b, w * w * 2) - 0; }
      if (f > 1 - e && i < P.length - 2) { const [a, b] = at(i + 1, f - 1 + e), w = 0.5 - (1 - f) / e / 2; x = mix(x, a, w * w * 2); y = mix(y, b, w * w * 2); }
      return [x, y + 0.04 * sin(t * 1.1 + u * 9), 2.05 + 0.1 * sin(u * 6 + t * 0.7), 0, 0.12, -1];
    },
  },

  globe: {
    pieces() {
      const S = 330, list = [
        piece(290, 56, 0, 0.5, (p) => { p.moveTo(30, 56); p.bezierCurveTo(60, 28, 116, 36, 132, 0); p.lineTo(158, 0); p.bezierCurveTo(174, 36, 230, 28, 260, 56); p.closePath(); }, wash(60, 0, 250, 0, 0.1, 0.8)),
      ];
      const land = (a) => (q) => {
        wash(0, 0, S, S, 0.02, 0.34)(q);
        ink(q, 0.92);
        for (let i = 0; i < 260; i++) {
          const x = (sin(i * 12.9 + a * 7) * 0.5 + 0.5) * S, y = (sin(i * 78.2 + a * 3) * 0.5 + 0.5) * S;
          if (sin(x * 0.025 + a) + cos(y * 0.036 + a * 1.7) + sin((x + y) * 0.02 + a * 2) > 0.75) { q.beginPath(); q.arc(x, y, 12, 0, 7); q.fill(); }
        }
      };
      for (let i = 0; i < 6; i++)
        list.push(piece(S, S, 0, 0.5, (p) => disc(p, S / 2, S / 2, S / 2 - 1), land(i), {
          tint: i % 3 === 1 ? 'deep' : 'ink', cell: 4.2, y: 42, d: 1, lean: -0.24, live: (m, t) => { m.spin = (i * PI) / 6 + t * 0.23; },
        }));
      [[-385, 0.2, 150, 214], [-300, 0.66, 118, 134], [372, 0.18, 160, 236], [306, 0.72, 124, 150]].forEach(([x, z, w, h], i) =>
        list.push(piece(w, h, x, z, (p) => p.roundRect(1, 1, w - 2, h - 2, 6), (g) => {
          ink(g, 0.9); g.fillRect(16, 20, w * 0.5, 9); ink(g, 0.42);
          for (let y = 46; y < h - 24; y += 15) g.fillRect(16, y, (w - 32) * (0.65 + 0.35 * sin(y * 3.1 + i)), 5);
        }, { cell: 2.6, d: 1 + i * 0.6 })));
      return list;
    },
    half: 0.33,
    // the ring a desk globe turns in
    strip: (u, t) => {
      const a = PI * 1.22 - u * TAU * 0.985 + 0.12 * sin(t * 0.5), r = 2.3, k = 0.27, c = cos(k), s = sin(k), x = r * cos(a), z = r * sin(a);
      return [x * c, 2.1 + x * s, 1.65 - z * -1, -s, c, 0];
    },
  },

  tuntun: {
    pieces() {
      const list = [
        piece(1000, 150, 0, 0.05, (p) => { p.moveTo(0, 150); p.lineTo(0, 96); p.bezierCurveTo(130, 20, 210, 70, 330, 92); p.bezierCurveTo(470, 18, 560, 50, 690, 96); p.bezierCurveTo(800, 40, 900, 40, 1000, 92); p.lineTo(1000, 150); p.closePath(); }, wash(0, 10, 0, 150, 0.6, 0.04), { cell: 6 }),
        piece(960, 190, 0, 0.2, (p) => {
          rect(p, 0, 86, 960, 9); rect(p, 0, 122, 960, 7);
          for (let i = 0; i < 24; i++) { const x = i * 40; poly(p, x, 122, x + 20, 92, x + 40, 122, x + 34, 122, x + 20, 101, x + 6, 122); }
          for (const x of [120, 320, 520, 720]) { rect(p, x - 12, 129, 24, 61); rect(p, x - 18, 180, 36, 10); }
          for (const x of [96, 744]) { rect(p, x, 36, 30, 50); poly(p, x - 6, 36, x + 15, 18, x + 36, 36); rect(p, x + 4, 8, 22, 10); }
        }, wash(0, 20, 0, 190, 0.18, 0.8), { cell: 3.8, d: 1 }),
        piece(250, 24, 0, 0.215, (p) => { for (let i = 0; i < 5; i++) p.roundRect(i * 50 + 1, 2, 47, 20, [i === 0 ? 10 : 3, i === 4 ? 10 : 3, 3, 3]); }, (g) => { ink(g); for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) g.fillRect(i * 50 + 7 + j * 10, 7, 6, 6); }, {
          y: 104, tint: 'deep', cell: 2, scale: 2.4, d: 1, live: (m, t) => { const u = (t * 0.075) % 1; m.x = mix(-3.5, 3.5, u); m.show = min(1, u * 14, (1 - u) * 14); },
        }),
        piece(300, 372, 262, 0.4, (p) => {
          const c = 150;
          for (let i = 0; i < 5; i++) { const y = 350 - i * 62, w = 290 - i * 40; roof(p, c, y - 32, w, 30, 22); rect(p, c - w * 0.31, y - 28, w * 0.62, 34); }
          p.moveTo(c - 9, 42); p.quadraticCurveTo(c - 3, 24, c, 2); p.quadraticCurveTo(c + 3, 24, c + 9, 42); p.closePath(); rect(p, c - 140, 356, 280, 16);
        }, (g) => {
          wash(20, 0, 290, 0, 0.05, 0.72)(g); ink(g);
          for (let i = 0; i < 5; i++) { const y = 350 - i * 62, w = (290 - i * 40) * 0.62; for (let k = 0; k < 7; k++) g.fillRect(150 - w / 2 + 6 + (k * (w - 12)) / 7, y - 20, (w - 12) / 7 - 4, 22); g.fillRect(0, y - 32, 300, 4); }
        }, { cell: 3.6, d: 2 }),
        piece(120, 150, -350, 0.44, tree(), wash(10, 0, 120, 90, 0.12, 0.85), { d: 2 }),
        piece(1000, 50, 0, 0.56, waves(1000, 50, 14, 9), wash(0, 0, 0, 56, 0.85, 0.1), { cell: 5, d: 2.5, live: (m, t) => { m.x = sin(t * 0.7) * 0.18; } }),
        piece(1000, 56, 0, 0.99, waves(1000, 56, 11, 12), wash(0, 0, 0, 56, 0.85, 0.1), { cell: 5, d: 4, live: (m, t) => { m.x = sin(t * 0.9 + 2) * 0.22; } }),
        piece(150, 84, -120, 0.62, (p) => {
          p.moveTo(6, 70); p.bezierCurveTo(16, 16, 84, -6, 124, 34); p.bezierCurveTo(134, 40, 146, 42, 148, 48); p.bezierCurveTo(134, 56, 122, 54, 112, 52); p.bezierCurveTo(78, 40, 46, 48, 28, 72); p.lineTo(30, 84); p.lineTo(16, 76); p.lineTo(0, 82); p.closePath(); poly(p, 66, 14, 56, 0, 86, 10);
        }, wash(0, 0, 0, 70, 0.95, 0.15), {
          tint: 'deep', cell: 3, d: 4,
          live: (m, t) => { const u = (t * 0.26) % 1, k = clamp(u / 0.45); m.x = mix(-2.3, 0.5, k); m.y = sin(k * PI) * 1.5 - 0.65; m.roll = mix(0.6, -0.7, k); m.show = k > 0 && k < 1 ? 1 : 0; },
        }),
      ];
      return list;
    },
    half: 0.6,
    // the river
    strip: (u, t) => {
      const x = u * 9.6 - 4.8;
      return [x, 0.42 + 0.2 * sin(u * 11 - t * 1.1) + 0.07 * sin(u * 23 - t * 1.7), 2.5 + 0.16 * sin(u * 6 - t * 0.6), 0, 0.42 + 0.2 * sin(u * 9 - t), -0.9];
    },
  },

  'scent-dialogue': {
    pieces() {
      const leaf = (p, x, y, r, a) => p.ellipse(x, y, r, r * 0.27, a, 0, TAU);
      const sprig = (w, h, s) => (p) => {
        rect(p, w / 2 - 2, 20, 4, h - 20);
        for (let i = 0; i < 9; i++) { const y = 26 + (i * (h - 90)) / 8, r = (26 + i * 3.4) * s; for (const k of [-1, 1]) { const x = w / 2 + k * r * 0.86; p.moveTo(x + r * cos(0.55), y - k * r * sin(0.55)); leaf(p, x, y, r, k * -0.55); } }
      };
      return [
        piece(340, 340, 0, 0.05, (p) => disc(p, 170, 170, 166), wash(0, 0, 0, 340, 0.7, 0.04), { cell: 7, tint: 'deep' }),
        piece(210, 330, -330, 0.26, sprig(210, 330, 1), wash(0, 0, 210, 0, 0.2, 0.9), { d: 1 }),
        piece(210, 280, 336, 0.24, sprig(210, 280, 0.92), wash(0, 0, 210, 0, 0.9, 0.2), { d: 1.4 }),
        piece(206, 312, 0, 0.5, (p) => { p.roundRect(4, 104, 198, 206, 26); rect(p, 76, 80, 54, 26); p.roundRect(58, 4, 90, 78, 8); }, (g) => {
          wash(0, 0, 206, 0, 0.06, 0.62)(g); ink(g); g.fillRect(58, 0, 90, 82); g.fillRect(4, 214, 198, 5);
          g.fillStyle = grad(g, 0, 220, 0, 310, 0.5, 0.9); g.fillRect(4, 220, 198, 92);
          g.clearRect(40, 136, 126, 58); g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeRect(41, 137, 124, 56); ink(g); g.fillRect(56, 154, 94, 7); g.fillRect(74, 171, 58, 5);
        }, { cell: 3, d: 2 }),
        ...[[-250, 0.86, 0], [-158, 0.93, 1], [226, 0.88, 0]].map(([x, z, k], i) => piece(74, 104, x, z, (p) => p.roundRect(8, 2, 58, 100, 29), (g) => { wash(0, 0, 74, 0, 0.1, 0.55)(g); ink(g); g.fillRect(0, 50, 74, 54); }, { tint: k ? 'deep' : 'ink', cell: 2.8, d: 3 + i * 0.4 })),
      ];
    },
    half: 0.3,
    // scent leaving the bottle
    strip: (u, t) => {
      const a = PI * 0.5 + u * TAU * 2.05 - t * 0.35, r = 1.42 + 1.05 * smooth(u);
      return [-r * cos(a) * 1.12, 0.6 + u * 2.35, 1.65 + r * sin(a) * 0.62, 0.05 * sin(t + u * 6), 1, 0.16];
    },
  },

  moviedb: {
    pieces() {
      const reel = (s) => (p) => { disc(p, s, s, s - 2); disc(p, s, s, s * 0.09); for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5; disc(p, s + cos(a) * s * 0.54, s + sin(a) * s * 0.54, s * 0.235); } };
      return [
        piece(300, 300, -300, 0.32, reel(150), wash(0, 0, 300, 300, 0.1, 0.85), { holes: true, cell: 3.8, y: 22, d: 1, live: (m, t) => { m.wheel = -t * 0.5; } }),
        piece(230, 230, 318, 0.32, reel(115), wash(0, 0, 230, 230, 0.15, 0.9), { holes: true, cell: 3.6, y: 84, d: 1.4, live: (m, t) => { m.wheel = -t * 0.72; } }),
        piece(300, 250, 10, 0.3, (p) => { p.roundRect(20, 40, 216, 130, 14); poly(p, 236, 78, 292, 58, 292, 146, 236, 126); poly(p, 70, 170, 96, 170, 62, 250, 40, 250); poly(p, 160, 170, 186, 170, 218, 250, 196, 250); p.roundRect(84, 14, 76, 28, 6); }, (g) => { wash(0, 0, 300, 0, 0.15, 0.7)(g); ink(g); g.beginPath(); g.arc(82, 104, 34, 0, 7); g.arc(168, 104, 34, 0, 7); g.fill(); g.clearRect(76, 98, 12, 12); g.clearRect(162, 98, 12, 12); }, { cell: 3.2, d: 0.5 }),
        piece(190, 160, 338, 0.78, (p) => { p.roundRect(4, 50, 182, 108, 6); poly(p, 4, 46, 8, 20, 186, 2, 188, 28); }, (g) => {
          wash(0, 50, 0, 160, 0.75, 0.95)(g); g.clearRect(0, 0, 190, 48); ink(g);
          for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(10 + i * 34, 48); g.lineTo(26 + i * 34, 0); g.lineTo(42 + i * 34, 0); g.lineTo(26 + i * 34, 48); g.fill(); }
          g.clearRect(18, 76, 154, 4); g.clearRect(18, 104, 154, 4); g.clearRect(94, 80, 4, 24);
        }, { cell: 2.8, d: 3 }),
        piece(940, 96, 0, 0.97, (p) => { for (let i = 0; i < 10; i++) p.roundRect(8 + i * 94, 6, 78, 100, [26, 26, 0, 0]); rect(p, 0, 74, 940, 22); }, wash(0, 0, 0, 96, 0.35, 0.95), { tint: 'deep', cell: 4, d: 3.6 }),
      ];
    },
    half: 0.4,
    // film threaded from one reel to the other
    strip: (u, t) => {
      const wob = 0.05 * sin(t * 1.3 + u * 12);
      if (u < 0.34) { const q = u / 0.34, a = PI * 1.6 - q * TAU * 1.35, r = mix(0.62, 1.18, q); return [-3 + r * cos(a), 1.72 + r * sin(a), 1.95 + q * 0.12, 0, 0.05, -1]; }
      const a0 = PI * 1.6 - TAU * 1.35, x0 = -3 + 1.18 * cos(a0), y0 = 1.72 + 1.18 * sin(a0);
      if (u < 0.74) { const q = (u - 0.34) / 0.4; return [mix(x0, 2.74, q), mix(y0, 2.76, smooth(q)) + sin(q * PI) * (0.42 + wob) * (q < 0.5 ? -1 : -1), 2.07 + sin(q * PI) * 0.35, 0, 0.08, -1]; }
      const q = (u - 0.74) / 0.26, a = PI * 0.62 - q * TAU * 0.98, r = mix(0.86, 0.5, q);
      return [3.18 + r * cos(a) * 1, 1.99 + r * sin(a), 2.07, 0, 0.05, -1];
    },
  },

  studyjourney: {
    pieces() {
      return [
        piece(470, 260, -190, 0.08, (p) => { poly(p, 0, 92, 235, 8, 470, 92); rect(p, 14, 92, 442, 18); for (let i = 0; i < 8; i++) rect(p, 30 + i * 54, 110, 30, 122); rect(p, 0, 232, 470, 28); }, (g) => { wash(0, 0, 470, 0, 0.08, 0.7)(g); ink(g, 0.9); g.beginPath(); g.arc(235, 62, 17, 0, 7); g.fill(); g.fillRect(0, 104, 470, 5); g.fillRect(0, 230, 470, 4); }, { cell: 3.8 }),
        piece(120, 150, -432, 0.4, tree(), wash(10, 0, 120, 90, 0.12, 0.85), { d: 1 }),
        piece(230, 200, 356, 0.12, (p) => { p.roundRect(2, 20, 226, 164, 8); for (let i = 0; i < 5; i++) p.roundRect(30 + i * 40, 4, 9, 30, 4); rect(p, 40, 184, 12, 16); rect(p, 178, 184, 12, 16); }, (g) => {
          ink(g); g.fillRect(0, 20, 230, 34);
          for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { ink(g, [0.16, 0.95, 0.5, 0.1, 0.75][(i * 2 + j * j) % 5]); g.fillRect(16 + i * 41, 66 + j * 28, 35, 22); }
        }, { cell: 2.8, d: 1.6 }),
        piece(170, 118, -330, 0.8, (p) => { for (let i = 0; i < 4; i++) p.roundRect([0, 14, 6, 22][i], 90 - i * 29, [168, 142, 156, 124][i], 27, 4); }, (g) => { for (let i = 0; i < 4; i++) { ink(g, [0.8, 0.2, 0.95, 0.4][i]); g.fillRect(0, 90 - i * 29, 170, 27); g.clearRect(30, 98 - i * 29, 60, 4); } }, { tint: 'deep', cell: 2.8, d: 2.6 }),
        piece(190, 122, 352, 0.56, (p) => { poly(p, 95, 4, 188, 42, 95, 80, 2, 42); p.moveTo(42, 64); p.lineTo(95, 86); p.lineTo(148, 64); p.lineTo(148, 96); p.quadraticCurveTo(95, 122, 42, 96); p.closePath(); rect(p, 168, 46, 5, 50); disc(p, 170, 104, 9); }, wash(0, 0, 190, 0, 0.55, 1), { cell: 2.8, d: 4, live: (m, t) => { m.y = 2.62 + 0.09 * sin(t * 1.5); m.roll = 0.09 * sin(t * 0.9); } }),
      ];
    },
    half: 0.62,
    // stairs, one term at a time
    strip: (u, t) => {
      const n = 6, k = u * n * 2, i = floor(k), f = k - i, run = 1.12, rise = 0.46, e = 0.16;
      const at = (q) => { const j = floor(q), r = q - j, s = floor(j / 2); return j % 2 ? [-2.95 + (s + 1) * run, 0.3 + (s + r) * rise] : [-2.95 + (s + r) * run, 0.3 + s * rise]; };
      let s = [0, 0];
      for (let q = -2; q <= 2; q++) { const v = at(clamp(k + (q * e) / 2, 0, n * 2 - 0.001)); s[0] += v[0] / 5; s[1] += v[1] / 5; }
      return [s[0], s[1] + 0.03 * sin(t * 1.2 - u * 8), 2.1, 0, 0.02, -1];
    },
  },

  quantchain: {
    pieces() {
      const box = (p, x, y) => rect(p, x, y, 96, 44);
      return [
        piece(400, 250, -290, 0.08, (p) => { poly(p, 0, 96, 200, 28, 400, 96, 400, 250, 0, 250); rect(p, 316, 0, 32, 74); }, (g) => { wash(0, 0, 400, 0, 0.05, 0.55)(g); ink(g, 0.92); for (let i = 0; i < 3; i++) g.fillRect(34 + i * 122, 154, 88, 96); g.fillRect(0, 118, 400, 6); g.clearRect(34, 178, 88, 4); g.clearRect(156, 202, 88, 4); }, { cell: 3.8 }),
        piece(300, 400, 330, 0.1, (p) => { rect(p, 60, 60, 16, 340); rect(p, 178, 60, 16, 340); rect(p, 0, 92, 300, 14); poly(p, 120, 4, 134, 4, 296, 92, 280, 92, 127, 14, 12, 92, 0, 92); rect(p, 60, 236, 134, 10); poly(p, 64, 392, 178, 246, 188, 246, 76, 392); rect(p, 238, 106, 3, 92); rect(p, 200, 198, 80, 40); }, wash(0, 0, 300, 0, 0.25, 0.9), { cell: 3.4, d: 1 }),
        piece(300, 140, -300, 0.62, (p) => { box(p, 2, 95); box(p, 101, 95); box(p, 200, 95); box(p, 40, 49); box(p, 139, 49); box(p, 86, 3); }, (g) => { [[2, 95, 0.9], [101, 95, 0.3], [200, 95, 0.6], [40, 49, 0.35], [139, 49, 0.95], [86, 3, 0.55]].forEach(([x, y, a]) => { ink(g, a); g.fillRect(x, y, 96, 44); for (let i = 1; i < 9; i++) g.clearRect(x + i * 10.6, y + 7, 2.4, 30); }); }, { tint: 'deep', cell: 2.8, d: 2 }),
        piece(200, 92, 0, 0.9, (p) => { rect(p, 2, 8, 128, 62); p.roundRect(134, 24, 60, 46, [4, 16, 4, 4]); for (const x of [34, 100, 166]) disc(p, x, 76, 14); }, (g) => { wash(0, 0, 0, 92, 0.12, 0.5)(g); ink(g); g.fillRect(154, 32, 30, 16); g.beginPath(); for (const x of [34, 100, 166]) { g.moveTo(x + 11, 76); g.arc(x, 76, 11, 0, 7); } g.fill(); g.fillRect(18, 30, 92, 6); g.fillRect(18, 44, 60, 6); }, { cell: 2.8, d: 3, live: (m, t) => { const u = (t * 0.06 + 0.35) % 1; m.x = mix(-4, 4, u); m.show = min(1, u * 16, (1 - u) * 16); } }),
        ...[[380, 0.74, 5], [276, 0.8, 3]].map(([x, z, n], i) => piece(96, n * 15 + 22, x, z, (p) => { p.moveTo(2, 12); p.ellipse(48, 12, 46, 11, 0, PI, 0); p.lineTo(94, n * 15 + 9); p.ellipse(48, n * 15 + 9, 46, 11, 0, 0, PI); p.closePath(); }, (g) => { wash(0, 0, 96, 0, 0.05, 0.6)(g); g.lineWidth = 3.6; g.strokeStyle = '#000'; for (let k = 0; k < n; k++) { g.beginPath(); g.ellipse(48, 12 + k * 15, 46, 11, 0, 0, PI); g.stroke(); } }, { cell: 2.6, d: 3 + i * 0.4 })),
      ];
    },
    half: 0.34,
    // two links of one chain
    strip: (u, t) => {
      const a = PI * 0.5 + 0.12 + u * (TAU - 0.24), k = 0.03 * sin(t * 0.9);
      return [2.75 * cos(a), 2.3 + 1.12 * sin(a * 2) + k, 1.75 + 0.42 * cos(a * 1) * sin(a), 0.1 * sin(a), 0.42, -0.95];
    },
  },

  'auto-research': {
    pieces() {
      const arm = (p) => { rect(p, 40, 268, 92, 32); rect(p, 72, 170, 28, 100); disc(p, 86, 166, 25); poly(p, 70, 156, 118, 40, 142, 50, 100, 172); disc(p, 131, 42, 21); poly(p, 128, 28, 208, 74, 198, 92, 122, 56); rect(p, 190, 84, 8, 34); poly(p, 176, 116, 212, 116, 206, 132, 182, 132); };
      const belt = 5.9;
      return [
        piece(900, 250, 0, 0.05, (p) => { p.moveTo(0, 250); p.lineTo(0, 120); for (let i = 0; i < 6; i++) { p.lineTo(i * 150, 62); p.lineTo(i * 150 + 150, 120); } p.lineTo(900, 250); p.closePath(); rect(p, 640, 0, 34, 88); rect(p, 720, 18, 34, 88); }, (g) => { wash(0, 0, 0, 250, 0.7, 0.05)(g); ink(g, 0.85); for (let i = 0; i < 12; i++) g.fillRect(24 + i * 73, 150, 48, 34); }, { cell: 4.6 }),
        piece(220, 300, -330, 0.32, arm, wash(0, 0, 220, 0, 0.2, 0.9), { cell: 3.2, d: 1.4, live: (m, t) => { m.roll = 0.045 * sin(t * 1.4); } }),
        piece(220, 300, 40, 0.32, arm, wash(0, 0, 220, 0, 0.2, 0.9), { cell: 3.2, d: 1.8, live: (m, t) => { m.roll = 0.045 * sin(t * 1.4 + 2); } }),
        ...[0, 1, 2, 3].map((i) => piece(154, 64, 0, 0.6, (p) => { car(p); disc(p, 36, 48, 14); disc(p, 118, 48, 14); }, (g) => { carTone(g); ink(g); g.beginPath(); g.arc(36, 48, 12, 0, 7); g.arc(118, 48, 12, 0, 7); g.fill(); }, { tint: i % 2 ? 'ink' : 'deep', cell: 2.6, d: 3 + i * 0.3, live: (m, t) => { const u = (i / 4 + t * 0.035) % 1; m.x = mix(-belt / 2 - 0.4, belt / 2 + 0.4, u); m.y = 1.32; m.show = min(1, u * 12, (1 - u) * 12); } })),
        ...[-240, 0, 240].map((x, i) => piece(26, 92, x, 0.62, (p) => rect(p, 2, 0, 22, 92), wash(0, 0, 26, 0, 0.3, 0.95), { cell: 2.8, d: 1 + i * 0.2 })),
      ];
    },
    half: 0.62,
    // the belt itself
    strip: (u, t) => {
      const L = 6.6, r = 0.34, c = PI * r, S = 2 * L + 2 * c, y = 1.0;
      let s = u * (S - 0.06);
      const wave = 0.012 * sin(u * 40 - t * 5);
      if (s < L) return [-L / 2 + s, y + r + wave, 1.98, 0, 0, -1];
      s -= L;
      if (s < c) { const a = PI / 2 - s / r; return [L / 2 + r * cos(a), y + r * sin(a), 1.98, 0, 0, -1]; }
      s -= c;
      if (s < L) return [L / 2 - s, y - r, 1.98, 0, 0, -1];
      s -= L;
      const a = -PI / 2 - s / r;
      return [-L / 2 + r * cos(a), y + r * sin(a), 1.98, 0, 0, -1];
    },
  },

  bielanwei: {
    road: (x) => 1.62 + 0.72 * sin(x * 1.05 + 0.6) + 0.34 * sin(x * 2.3) - (x > 2.9 ? (x - 2.9) * 1.1 : 0),
    pieces() {
      const road = stages.bielanwei.road, mesa = { cell: 6, tint: 'deep' };
      const cactus = (k) => (p) => { p.roundRect(44 * k, 4 * k, 22 * k, 166 * k, [11 * k, 11 * k, 0, 0]); p.roundRect(8 * k, 56 * k, 17 * k, 52 * k, 8 * k); p.roundRect(8 * k, 92 * k, 38 * k, 16 * k, [0, 0, 0, 8 * k]); p.roundRect(85 * k, 34 * k, 17 * k, 56 * k, 8 * k); p.roundRect(64 * k, 76 * k, 38 * k, 16 * k, [0, 0, 8 * k, 0]); };
      return [
        piece(420, 220, -270, 0.05, (p) => poly(p, 0, 220, 30, 80, 60, 70, 150, 66, 176, 106, 230, 110, 244, 150, 420, 220), wash(0, 40, 0, 220, 0.7, 0.08), mesa),
        piece(380, 190, 310, 0.08, (p) => poly(p, 0, 190, 70, 104, 110, 40, 220, 34, 244, 98, 320, 110, 380, 190), wash(0, 20, 0, 190, 0.65, 0.1), { ...mesa, d: 0.5 }),
        piece(920, 260, 0, 0.42, (p) => { p.moveTo(0, 260); for (let x = 0; x <= 920; x += 10) p.lineTo(x, 260 - road((x - 460) / 100) * 100 + 8); p.lineTo(920, 260); p.closePath(); }, wash(0, 0, 0, 260, 0.05, 0.55), { cell: 4.2, d: 1 }),
        piece(118, 66, 0, 0.62, (p) => { p.roundRect(3, 6, 104, 44, [14, 16, 6, 6]); disc(p, 28, 52, 12); disc(p, 82, 52, 12); }, (g) => { ink(g); g.fillRect(12, 14, 24, 14); g.fillRect(41, 14, 24, 14); g.fillRect(70, 14, 30, 14); g.beginPath(); g.arc(28, 52, 10, 0, 7); g.arc(82, 52, 10, 0, 7); g.fill(); ink(g, 0.4); g.fillRect(0, 32, 118, 6); }, {
          cell: 2.2, tint: 'ink', d: 3.4,
          live: (m, t) => { const u = (t * 0.075) % 1, x = mix(-4.2, 4.3, u); m.x = x; m.y = road(x) + 0.05 + abs(sin(t * 9)) * 0.015; m.roll = atan2(road(x + 0.1) - road(x - 0.1), 0.2); m.show = min(1, u * 16, (1 - u) * 16); },
        }),
        ...[[-405, 0.88, 1.05], [-190, 0.95, 0.66], [392, 0.9, 1.15], [186, 0.93, 0.75]].map(([x, z, k], i) => piece(110 * k, 170 * k, x, z, cactus(k), wash(0, 0, 110 * k, 0, 0.4, 0.98), { tint: i % 2 ? 'deep' : 'ink', d: 2 + i * 0.4 })),
      ];
    },
    half: 0.44,
    // the road made of ratings
    strip: (u) => { const x = u * 9.2 - 4.6; return [x, stages.bielanwei.road(x), 1.9, 0, 0.12, -1]; },
  },

  fogharbor: {
    pieces() {
      return [
        piece(190, 190, -300, 0.04, (p) => disc(p, 95, 95, 92), wash(0, 0, 0, 190, 0.05, 0.4), { cell: 4, tint: 'deep', y: 128 }),
        piece(1000, 170, 0, 0.07, (p) => { p.moveTo(0, 170); p.lineTo(0, 110); p.bezierCurveTo(120, 40, 200, 84, 300, 96); p.bezierCurveTo(420, 30, 520, 66, 640, 104); p.bezierCurveTo(760, 60, 860, 20, 1000, 74); p.lineTo(1000, 170); p.closePath(); }, wash(0, 20, 0, 170, 0.8, 0.2), { cell: 5.4 }),
        piece(560, 260, -60, 0.34, (p) => poly(p, 560, 90, 0, 66, 0, 258, 560, 112), wash(560, 0, 0, 0, 0.05, 0.35), { tint: 'deep', cell: 4.6, y: 150, d: 3, soft: true, live: (m, t) => { m.fade = 0.55 + 0.35 * sin(t * 0.8); } }),
        piece(170, 390, 262, 0.4, (p) => { poly(p, 48, 116, 122, 116, 146, 372, 24, 372); rect(p, 32, 104, 106, 12); rect(p, 54, 58, 62, 46); p.moveTo(46, 58); p.quadraticCurveTo(85, 6, 124, 58); p.closePath(); rect(p, 83, 4, 4, 28); rect(p, 0, 372, 170, 18); }, (g) => { wash(20, 0, 150, 0, 0.05, 0.5)(g); ink(g); for (let i = 0; i < 3; i++) g.fillRect(0, 156 + i * 76, 170, 38); g.fillRect(54, 58, 14, 46); g.fillRect(102, 58, 14, 46); g.fillRect(0, 0, 170, 58); g.fillRect(74, 336, 24, 36); }, { cell: 3.2, d: 1.6 }),
        piece(380, 96, -290, 0.7, (p) => { rect(p, 0, 20, 380, 13); for (let i = 0; i < 6; i++) rect(p, 14 + i * 68, 4, 11, 92); }, wash(0, 0, 380, 0, 0.9, 0.35), { cell: 3, d: 2.4 }),
        piece(190, 128, 60, 0.6, (p) => { p.moveTo(4, 84); p.lineTo(186, 84); p.quadraticCurveTo(170, 126, 146, 126); p.lineTo(40, 126); p.quadraticCurveTo(16, 118, 4, 84); p.closePath(); rect(p, 60, 48, 62, 36); rect(p, 92, 2, 5, 48); poly(p, 97, 6, 130, 16, 97, 26); }, (g) => { wash(0, 80, 0, 128, 0.5, 0.95)(g); ink(g); g.fillRect(70, 58, 16, 14); g.fillRect(94, 58, 16, 14); }, { cell: 2.8, d: 3, live: (m, t) => { m.y = -0.12 + 0.07 * sin(t * 1.2); m.roll = 0.05 * sin(t * 0.95); m.x = 0.6 + 0.3 * sin(t * 0.22); } }),
        piece(1000, 54, 0, 0.8, waves(1000, 54, 12, 10), wash(0, 0, 0, 54, 0.9, 0.2), { cell: 5, d: 3.4, live: (m, t) => { m.x = sin(t * 0.6) * 0.2; } }),
        piece(1000, 60, 0, 0.99, waves(1000, 60, 10, 12), wash(0, 0, 0, 60, 0.9, 0.2), { tint: 'deep', cell: 5, d: 4, live: (m, t) => { m.x = sin(t * 0.8 + 2) * 0.24; } }),
      ];
    },
    half: 0.34,
    // fog that keeps coming back around the light
    strip: (u, t) => {
      if (u < 0.45) { const q = u / 0.45; return [mix(-4.6, 2.6, q), 0.95 + 0.26 * sin(q * 7 - t * 0.7) + 0.25 * q, 2.35 + 0.1 * sin(q * 5), 0, 1, 0.2]; }
      const q = (u - 0.45) / 0.55, a = PI / 2 - q * TAU * 1.42, r = 1.1 + 0.22 * sin(q * 6 + t * 0.4);
      return [2.62 + r * cos(a) * 1.15, 1.02 + q * 1.75 + 0.06 * sin(q * 9 - t), 1.32 + sin(a) * (r - 0.05) * 0.94, 0, 1, 0.2 * (1 - q)];
    },
  },

  intro: {
    pieces: () => [],
    half: 0.45,
    strip: (u) => [u * 11.4 - 5.7, 0.02, 4.55, 0, 0.0, -1],
  },
};
// Each opening has its own paper, silhouette, title position and point of view.
const LOOK = {
  verdant: { ground: 'rose', arch: true, yaw: 0 },
  cryptofactor: { ground: 'light', title: ['left', 0.76], yaw: -0.2 },
  globe: { ground: 'rose', yaw: 0.08, late: 0.2 },
  tuntun: { ground: 'deep', title: ['left', 0.58], yaw: 0.2 },
  'scent-dialogue': { ground: 'light', arch: true, yaw: 0 },
  moviedb: { ground: 'dark', yaw: -0.12 },
  studyjourney: { ground: 'rose', title: ['left', 0.76], yaw: -0.18 },
  quantchain: { ground: 'deep', title: ['left', 0.66], yaw: 0.16 },
  'auto-research': { ground: 'light', yaw: 0.22 },
  bielanwei: { ground: 'rose', title: ['right', 0.74], yaw: -0.1 },
  fogharbor: { ground: 'dark', arch: true, yaw: 0.1 },
};
for (const id in LOOK) Object.assign(stages[id], LOOK[id]);
export { white, black, waves };
