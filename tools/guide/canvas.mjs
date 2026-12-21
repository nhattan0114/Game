// Canvas tối giản cho sprite pixel: chỉ fillRect màu phẳng, đủ để chạy buildAllTextures của game và xuất PNG.
import { deflateSync, crc32 } from 'node:zlib';

function parse(c) {
  if (typeof c !== 'string') return null; // gradient: bỏ qua
  let m = /^#([0-9a-f]{3})$/i.exec(c);
  if (m) return [...m[1]].map((h) => parseInt(h + h, 16)).concat(255);
  m = /^#([0-9a-f]{6})$/i.exec(c);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).concat(255);
  m = /^rgba?\(([^)]+)\)$/.exec(c);
  if (m) { const p = m[1].split(',').map(Number); return [p[0], p[1], p[2], Math.round((p[3] ?? 1) * 255)]; }
  throw new Error(`Màu lạ: ${c}`);
}

export class Img {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 4); this.fillStyle = '#000000'; }
  blend(x, y, r, g, b, a) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !a) return;
    const i = (y * this.w + x) * 4;
    const d = this.d;
    const sa = a / 255;
    const da = (d[i + 3] / 255) * (1 - sa);
    const oa = sa + da;
    d[i] = (r * sa + d[i] * da) / oa; d[i + 1] = (g * sa + d[i + 1] * da) / oa; d[i + 2] = (b * sa + d[i + 2] * da) / oa; d[i + 3] = oa * 255;
  }
  fillRect(x, y, w, h) {
    const c = parse(this.fillStyle);
    if (!c) { this.gradient = true; return; }
    if (this.turned) [x, y, w, h] = [this.ox - y - h, this.oy + x, h, w];
    for (let j = Math.round(y); j < Math.round(y + h); j++) for (let i = Math.round(x); i < Math.round(x + w); i++) this.blend(i, j, ...c);
  }
  // xe quay dọc: dời gốc rồi xoay đúng 90 độ, là phép xoay duy nhất game dùng khi vẽ sprite
  translate(x, y) { this.ox = x; this.oy = y; }
  rotate(a) { if (Math.abs(a - Math.PI / 2) > 1e-6) throw new Error('Chỉ hỗ trợ xoay 90 độ'); this.turned = true; }
  get canvas() { return this; }
  drawImage(src, sx, sy, sw, sh, dx, dy) { this.draw(src, dx, dy, sx, sy, sw, sh); } // game chỉ dán nguyên cỡ
  createRadialGradient() { return { addColorStop() {} }; }
  /** Dán ảnh khác, góc trên trái ở (dx, dy). */
  draw(src, dx, dy, sx = 0, sy = 0, sw = src.w, sh = src.h) {
    dx = Math.round(dx); dy = Math.round(dy);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const i = ((sy + y) * src.w + sx + x) * 4;
      this.blend(dx + x, dy + y, src.d[i], src.d[i + 1], src.d[i + 2], src.d[i + 3]);
    }
  }
  center(src, cx, cy) { this.draw(src, cx - src.w / 2, cy - src.h / 2); }
  png() {
    const raw = Buffer.alloc((this.w * 4 + 1) * this.h);
    for (let y = 0; y < this.h; y++) raw.set(this.d.subarray(y * this.w * 4, (y + 1) * this.w * 4), y * (this.w * 4 + 1) + 1);
    const chunk = (type, data) => {
      const body = Buffer.concat([Buffer.from(type), data]);
      const out = Buffer.alloc(body.length + 8);
      out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4);
      return out;
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(this.w, 0); head.writeUInt32BE(this.h, 4); head.set([8, 6, 0, 0, 0], 8);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
  }
}
