// Tiện ích vẽ sprite pixel bằng code: mỗi sprite là mảng chuỗi ký tự + bảng màu.

export const PAL = {
  K: '#1a1c2c', // viền đen
  W: '#f4f4f4', w: '#94b0c2', D: '#566c86', d: '#333c57',
  S: '#f4c49c', s: '#c98a5e',
  H: '#4a2f1f', h: '#9b5a2a',
  B: '#3b5dc9', b: '#29366f', P: '#41485d', F: '#2a2a2a',
  G: '#38b764', g: '#257179', L: '#a7f070',
  R: '#b13e53', r: '#7a2134', Y: '#ffcd75', O: '#ef7d57',
  p: '#e07ab0', V: '#5d275d', N: '#8a5a2b', n: '#5a3a1f', T: '#c8a070',
  C: '#73eff7', A: '#4b692f', a: '#323c1f',
};

/** Tạo texture từ mảng chuỗi. Ký tự không có trong bảng màu (vd '.') là trong suốt. */
export function makeTex(scene, key, rows, overrides = null, scale = 1) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const pal = overrides ? { ...PAL, ...overrides } : PAL;
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const tex = scene.textures.createCanvas(key, w * scale, h * scale);
  const ctx = tex.getContext();
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = pal[row[x]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  });
  tex.refresh();
  return tex;
}

/** Tạo texture bằng hàm vẽ canvas tự do. */
export function makeCanvasTex(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h);
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx, w, h);
  tex.refresh();
  return tex;
}

export function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Hình tròn pixel (không khử răng cưa). */
export function pxCircle(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r) ctx.fillRect(cx + x, cy + y, 1, 1);
    }
  }
}

/** RNG có hạt giống (mulberry32) — để bản đồ cố định theo save. */
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
