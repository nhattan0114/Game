// Tiện ích giao diện: chữ, bảng, nút bấm.
import { Sfx } from '../systems/Sfx.js';

export const FONT = '"Segoe UI", Tahoma, Arial, sans-serif';

export function txt(scene, x, y, str, size = 16, color = '#ffffff', extra = {}) {
  return scene.add.text(x, y, str, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color,
    stroke: '#0b0d12',
    strokeThickness: Math.max(2, Math.round(size / 6)),
    resolution: 2,
    ...extra,
  });
}

/** Đặt chữ / màu chỉ khi có thay đổi: mỗi lần đặt là Phaser vẽ lại cả ô chữ, gọi mỗi khung hình sẽ rất nặng. */
export function setTxt(t, str, color = null) {
  if (t.text !== str) t.setText(str);
  if (color && t.style.color !== color) t.setColor(color);
  return t;
}

export function panel(scene, x, y, w, h, color = 0x141a26, alpha = 0.94, stroke = 0x3a4a66) {
  const r = scene.add.rectangle(x, y, w, h, color, alpha).setOrigin(0);
  r.setStrokeStyle(2, stroke);
  return r;
}

/**
 * Nút bấm. Trả về container có thêm .setEnabled(bool).
 */
export function button(scene, x, y, w, h, label, onClick, opts = {}) {
  const { enabled = true, size = 14, color = 0x2b3a55, hover = 0x3d5480, textColor = '#ffffff' } = opts;
  const c = scene.add.container(x, y);
  const bg = scene.add.rectangle(0, 0, w, h, color).setOrigin(0).setStrokeStyle(2, 0x0b0d12);
  const shine = scene.add.rectangle(2, 2, w - 4, 2, 0xffffff, 0.15).setOrigin(0);
  const t = txt(scene, w / 2, h / 2, label, size, textColor).setOrigin(0.5);
  c.add([bg, shine, t]);
  c.label = t;
  c.bg = bg;
  c.enabled = enabled;
  bg.setInteractive({ useHandCursor: true });
  bg.on('pointerover', () => c.enabled && bg.setFillStyle(hover));
  bg.on('pointerout', () => bg.setFillStyle(c.enabled ? color : 0x2a2a2a));
  bg.on('pointerdown', (p, lx, ly, ev) => {
    ev?.stopPropagation?.();
    if (!c.enabled) { Sfx.deny(); return; }
    Sfx.click();
    onClick();
  });
  c.setEnabled = (v) => {
    c.enabled = v;
    bg.setFillStyle(v ? color : 0x2a2a2a);
    t.setColor(v ? textColor : '#777777');
    return c;
  };
  c.setEnabled(enabled);
  return c;
}

/** Hiện thông báo nhỏ trên HUD. */
export function toast(scene, text, color = '#ffffff') {
  scene.game.events.emit('toast', text, color);
}

/** Chữ bay lên trong thế giới game (vd "+5 vàng"). */
export function floatText(scene, x, y, str, color = '#ffcd75') {
  const t = scene.add.text(x, y, str, {
    fontFamily: FONT, fontSize: '8px', color, stroke: '#0b0d12', strokeThickness: 2, resolution: 4,
  }).setOrigin(0.5).setDepth(20000);
  scene.tweens.add({ targets: t, y: y - 16, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  return t;
}

/** Thanh máu đơn giản vẽ bằng graphics. */
export function drawBar(g, x, y, w, h, frac, color, bg = 0x1a1c2c) {
  g.fillStyle(bg, 1).fillRect(x, y, w, h);
  g.fillStyle(color, 1).fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, frac)), h - 2);
}
