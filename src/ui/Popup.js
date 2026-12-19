// Popup thông báo, chú thích khi rê chuột, và hàng biểu tượng chi phí. Dùng chung cho các màn ở nhà.
import { txt, button, panel } from './Panel.js';

/** Bảng thông báo giữa màn hình. lines: [{text, color}]. Bấm nút hoặc bấm ra ngoài để đóng. */
export function openNotice(scene, title, lines, opts = {}) {
  scene.noticeLayer?.destroy(true);
  const { color = '#ffcd75', stroke = 0xffcd75, icon = null } = opts;
  const W = 520;
  const L = scene.add.container(0, 0).setDepth(1100);
  scene.noticeLayer = L;
  const close = () => { L.destroy(true); if (scene.noticeLayer === L) scene.noticeLayer = null; };
  const shade = scene.add.rectangle(0, 0, 960, 540, 0x000000, 0.65).setOrigin(0).setInteractive();
  shade.on('pointerdown', close);
  const rows = [];
  let h = icon ? 104 : 58;
  for (const l of lines) {
    const t = txt(scene, 0, h, l.text, 14, l.color || '#ffffff', { wordWrap: { width: W - 64 } });
    rows.push({ t, y: h });
    h += t.height + 8;
  }
  h += 56;
  const x = (960 - W) / 2;
  const y = Math.max(10, (540 - h) / 2);
  const box = panel(scene, x, y, W, h, 0x141a26, 0.98, stroke).setInteractive(); // chặn bấm xuyên xuống nền
  L.add([shade, box]);
  if (icon) L.add(scene.add.image(480, y + 68, icon).setScale(2));
  L.add(txt(scene, 480, y + 14, title, 20, color).setOrigin(0.5, 0));
  for (const { t, y: ry } of rows) {
    L.add(scene.add.rectangle(x + 24, y + ry + 10, 5, 5, 0xffcd75));
    L.add(t.setPosition(x + 38, y + ry));
  }
  L.add(button(scene, 410, y + h - 46, 140, 32, 'Đã hiểu', close, { size: 14, color: 0x2d6a3a, hover: 0x3d8a4a }));
  return L;
}

/** Rê chuột lên `obj` thì hiện chú thích cạnh nó. lines: chuỗi hoặc mảng chuỗi (dòng đầu là tiêu đề). */
export function hoverTip(scene, obj, lines) {
  if (!obj.input) obj.setInteractive();
  obj.on('pointerover', (p) => {
    hideTip(scene);
    const arr = Array.isArray(lines) ? lines : [lines];
    const c = scene.add.container(0, 0).setDepth(1200);
    let y = 8;
    let w = 0;
    const ts = arr.map((ln, i) => {
      const t = txt(scene, 10, y, ln, i || arr.length === 1 ? 12 : 14, i || arr.length === 1 ? '#c8d8ff' : '#ffcd75', { wordWrap: { width: 290 } });
      y += t.height + 3;
      w = Math.max(w, t.width);
      return t;
    });
    c.add([panel(scene, 0, 0, w + 20, y + 5, 0x0b0d12, 0.97, 0xffcd75), ...ts]);
    c.setPosition(Math.min(p.x + 14, 950 - w - 20), Math.min(p.y + 16, 530 - y));
    scene.tipLayer = c;
  });
  obj.on('pointerout', () => hideTip(scene));
  return obj;
}
export function hideTip(scene) {
  scene.tipLayer?.destroy(true);
  scene.tipLayer = null;
}

/** Nút có nhãn bên trái và chi phí bằng biểu tượng + số bên phải. cost: { item: số lượng }. */
export function costButton(scene, x, y, w, h, label, cost, onClick, opts = {}) {
  const b = button(scene, x, y, w, h, label, onClick, opts);
  b.label.setOrigin(0, 0.5).setX(8);
  let cx = w - 6;
  for (const [k, n] of Object.entries(cost).reverse()) {
    const t = txt(scene, cx, h / 2, String(n), opts.size || 12, b.enabled ? '#ffffff' : '#777777').setOrigin(1, 0.5);
    cx -= t.width + 10;
    const img = scene.add.image(cx, h / 2, `i_${k}`).setScale(1.5).setAlpha(b.enabled ? 1 : 0.45);
    cx -= 12;
    b.add([t, img]);
  }
  return b;
}
