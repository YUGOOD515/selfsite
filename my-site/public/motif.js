const { sin, cos, abs, sqrt } = Math;

// The covers share a dot screen, each with its own silhouette in normalized coordinates.
export function motif(key, x, y) {
  const a = abs(x),
    b = abs(y);
  switch (key) {
    case 'V': {
      const r = Math.hypot(x * 1.1, y),
        theta = Math.atan2(y, x);
      return r < 0.97 && cos(r * 37 + 0.9 * sin(theta * 3)) > 0.02 && cos(theta + 0.65 + r * 3) < 0.88;
    }
    case 'ρ': {
      if (Math.max(a, b) >= 0.96) return 0;
      const j = (x + 0.96) / 0.24,
        k = (y + 0.96) / 0.24;
      return j % 1 < 0.9 && k % 1 < 0.9 ? 0.15 + 0.85 * sqrt(abs(matrix[Math.floor(j)][Math.floor(k)])) : 0;
    }
    case '§': {
      const r = Math.hypot(x, y);
      return r < 0.94 && (r > 0.85 || a < 0.05 || abs(Math.hypot(x * 1.9, y) - 0.9) < 0.07 ||
        b < 0.05 || abs(b - 0.46) < 0.05);
    }
    case 'T': {
      const r = Math.hypot(x, y + 0.29);
      return (r < 0.62 && r > 0.24) || (y > -0.06 && a < (0.94 - y) * 0.56);
    }
    case 'S':
      return (
        (y < -0.26 && Math.hypot(x, Math.min(y + 0.42, 0)) < 0.54) ||
        (y > -0.16 && y < 0.47 && (a < 0.105 || abs(a - 0.3) < 0.105)) ||
        (y > 0.56 && y < 0.92 && a < 0.54)
      );
    case 'M': {
      const u = 0.96 * x - 0.28 * y,
        v = 0.28 * x + 0.96 * y;
      const cutout = abs(v) > 0.39 && abs(v) < 0.52 && abs(u % 0.22) > 0.105;
      const play = u > -0.2 && abs(v) < (0.36 - u) * 0.62;
      return abs(u) < 0.84 && abs(v) < 0.61 && !cutout && !play;
    }
    case 'J': {
      const i = (x + 0.93) / 0.38,
        j = (y + 0.93) / 0.38;
      if (i < 0 || j < 0 || i > 5 || j > 5 || i % 1 > 0.86 || j % 1 > 0.86) return 0;
      return [0.16, 0.52, 1, 0.73, 0.36][(Math.floor(i) * 2 + Math.floor(j) ** 2) % 5];
    }
    case 'Q': {
      const u = abs((x - y) * 0.707),
        v = abs((x + y) * 0.707);
      return abs(Math.hypot(Math.max(abs(u - 0.51) - 0.12, 0), v) - 0.34) < 0.09 || (u < 0.35 && v < 0.085);
    }
    case 'Δ': {
      const trace = [
        274, 283, 272, 292, 283, 269, 257, 244, 226, 305, 304, 324, 289, 314, 327, 330, 332, 343, 325,
      ];
      const t = (x + 1) * 9,
        i = Math.min(17, Math.floor(t));
      const sample = trace[i] + (trace[i + 1] - trace[i]) * (t - i);
      return abs(y - (sample - 280) / 88) < 0.105;
    }
    case 'F': {
      const d = abs(y - 0.32 * sin(4 * x));
      return a < 0.96 && d < 0.42 && !(d > 0.22 && d < 0.35 && abs(x % 0.25) < 0.13);
    }
    case '7':
      return (
        (y > -0.32 && y < 0.58 && a < 0.19 + y * 0.16) ||
        (abs(y + 0.44) < 0.055 && a < 0.32) ||
        (abs(y + 0.68) < 0.105 && a < 0.15) ||
        (a > 0.27 && a < 0.9 && abs(y + 0.61 + 0.25 * a) < 0.045) ||
        abs(0.79 - y + 0.07 * sin(x * 11)) < 0.055
      );
    case '@':
      return a < 0.93 && b < 0.62 && (a > 0.82 || b > 0.52 || abs(y - 0.18 + 0.71 * a) < 0.07);
  }
}

export const matrix = [
  [1, 0.11, 0.07, 0.03, -0.02, -0.01, 0.03, 0.08],
  [0.11, 1, 0.13, 0.15, 0.08, 0.05, 0.29, 0.13],
  [0.07, 0.13, 1, 0.84, 0.25, 0.21, 0.28, 0.43],
  [0.03, 0.15, 0.84, 1, 0.34, 0.14, 0.37, 0.37],
  [-0.02, 0.08, 0.25, 0.34, 1, 0.31, 0.15, 0.04],
  [-0.01, 0.05, 0.21, 0.14, 0.31, 1, 0.05, 0.05],
  [0.03, 0.29, 0.28, 0.37, 0.15, 0.05, 1, 0.17],
  [0.08, 0.13, 0.43, 0.37, 0.04, 0.05, 0.17, 1],
];
