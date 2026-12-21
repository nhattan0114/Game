// Kỹ năng riêng của từng loại cây quái. Mở khóa theo ngày: xem SKILLS trong data/enemies.js.
// Dùng chung cho ban đêm và thành phố; mọi đòn đều có động tác báo trước để né được.
import Phaser from 'phaser';
import { Sfx } from './Sfx.js';

const dist = Phaser.Math.Distance.Between;

/** Thời gian hồi chiêu: đêm trăng rằm cây ra đòn dày hơn. */
const cd = (e, ms) => ms * (e.moon ? 0.75 : 1) * (0.85 + Math.random() * 0.3);

/** Bắt đầu vận đòn. Trả về hàm cho biết đòn này đã hỏng chưa (quái chết hoặc bị ngắt). onCancel: dọn hình báo trước. */
function beginCast(e, onCancel = () => {}) {
  const id = e.castId = (e.castId || 0) + 1;
  e.cancelCast = onCancel;
  return () => !e.active || e.dying || e.castId !== id;
}

/** Ngắt đòn đang vận (quất roi, đập đất, ném gỗ). Trả về true nếu có đòn bị ngắt; đòn đó vẫn phải hồi chiêu. */
export function interruptCast(e) {
  const cancel = e.cancelCast;
  if (!cancel) return false;
  e.cancelCast = null;
  e.castId++;
  e.castUntil = 0;
  cancel();
  return true;
}

/**
 * Nấm nổ — Châm ngòi: phồng lên, vòng đỏ báo trước ~0.75s rồi nổ. Ngắt được bằng choáng hoặc súng nước.
 * onBlow() gọi lúc nổ.
 */
export function puffFuse(scene, e, r, onBlow) {
  const now = scene.time.now;
  e.castUntil = now + 800;
  e.nextSkill = now + 1500;
  e.setVelocity(0, 0);
  e.wob?.pause();
  const warn = scene.add.ellipse(e.x, e.y + 5, r * 2, r * 1.4, 0xff7a3a, 0.2).setStrokeStyle(1, 0xff5a5a, 0.9).setDepth(3).setScale(0.3);
  scene.tweens.add({ targets: warn, scale: 1, duration: 720 });
  const swell = scene.tweens.add({ targets: e, scaleX: 1.5, scaleY: 1.4, duration: 740, ease: 'Quad.easeIn' });
  // quái chết giữa chừng cũng phải dọn vòng báo
  const done = () => { warn.destroy(); swell.stop(); };
  const broken = beginCast(e, () => { done(); e.setScale(1); e.wob?.resume(); });
  e.once('destroy', done);
  scene.time.delayedCall(750, () => {
    if (broken()) { warn.destroy(); return; }
    e.cancelCast = null;
    done();
    if (!scene.ending) onBlow();
  });
}

export const WHIP_RANGE = 36;
export const SLAM_R = 34;

/**
 * Dây leo bò — Quất roi: khựng lại rồi phóng dây leo quất tới. Rất nhanh nhưng sát thương bé.
 * Bậc 2: quất hai roi liên tiếp, roi sau quấn chân làm chậm.
 * target(): vị trí mục tiêu hiện tại (null = mất mục tiêu). onHit(inTip, i): inTip(x, y) cho biết điểm có trúng đầu roi không.
 */
export function vineWhip(scene, e, target, onHit) {
  const now = scene.time.now;
  const lashes = e.tier >= 2 ? 2 : 1;
  e.castUntil = now + 280 + lashes * 220;
  e.nextSkill = now + cd(e, 2600);
  e.setVelocity(0, 0);
  const broken = beginCast(e);
  scene.tweens.add({ targets: e, angle: { from: -10, to: 10 }, duration: 60, yoyo: true, repeat: 1, onComplete: () => e.active && e.setAngle(0) });
  for (let i = 0; i < lashes; i++) {
    scene.time.delayedCall(260 + i * 240, () => {
      if (broken()) return;
      if (i === lashes - 1) e.cancelCast = null;
      const t = scene.ending ? null : target();
      if (!t) return;
      const a = Math.atan2(t.y - e.y, t.x - e.x);
      const len = Math.min(WHIP_RANGE + 6, dist(e.x, e.y, t.x, t.y) + 5);
      const tip = { x: e.x + Math.cos(a) * len, y: e.y + Math.sin(a) * len };
      drawLash(scene, e, a, len, i % 2 ? -1 : 1);
      Sfx.whip();
      scene.time.delayedCall(80, () => {
        if (!scene.ending) onHit((x, y) => dist(x, y, tip.x, tip.y) < 13, i);
      });
    });
  }
}

/** Vẽ sợi roi dây leo cong, vươn ra rồi rụt lại. */
export function drawLash(scene, e, a, len, side = 1) {
  const g = scene.add.graphics().setDepth(9300);
  const x = e.x;
  const y = e.y;
  const color = e.tier >= 2 ? 0xc04a8a : 0x38b764;
  scene.tweens.addCounter({
    from: 0, to: 1, duration: 230,
    onUpdate: (tw) => {
      const p = tw.getValue();
      const reach = len * (p < 0.4 ? p / 0.4 : 1 - (p - 0.4) / 0.6);
      const bend = side * 13 * (1 - p * 1.4);
      const pts = [];
      for (let k = 0; k <= 8; k++) {
        const u = k / 8;
        const b = Math.sin(u * Math.PI) * bend;
        pts.push({ x: x + Math.cos(a) * reach * u - Math.sin(a) * b, y: y + Math.sin(a) * reach * u + Math.cos(a) * b });
      }
      g.clear();
      g.lineStyle(4, 0x1a1c2c, 1).strokePoints(pts);
      g.lineStyle(2, color, 1).strokePoints(pts);
      g.fillStyle(0xa7f070, 1).fillRect(pts[8].x - 1.5, pts[8].y - 1.5, 3, 3);
      for (const k of [3, 6]) g.fillRect(pts[k].x, pts[k].y - 2, 2, 2);
    },
    onComplete: () => g.destroy(),
  });
}

/**
 * Gốc cây khổng lồ — Đập đất: vươn mình (vòng đỏ dưới chân báo trước ~0.7s) rồi nện xuống, sóng đất lan ra.
 * onHit(inArea) gọi lúc chạm đất. r: bán kính vùng trúng.
 */
export function bruteSlam(scene, e, onHit, r = SLAM_R) {
  const now = scene.time.now;
  e.castUntil = now + 1050;
  e.nextSkill = now + cd(e, 4600);
  e.setVelocity(0, 0);
  const fy = e.y + e.def.r - 1;
  const warn = scene.add.ellipse(e.x, fy, r * 2, r * 1.34, 0xb13e53, 0.18).setStrokeStyle(1, 0xff5a5a, 0.9).setDepth(3).setScale(0.3);
  scene.tweens.add({ targets: warn, scale: 1, duration: 680 });
  e.wob?.pause();
  const windup = scene.tweens.chain({ targets: e, tweens: [
    { scaleY: 1.28, scaleX: 0.88, duration: 620, ease: 'Quad.easeOut' },
    { scaleY: 0.72, scaleX: 1.25, duration: 70, ease: 'Quad.easeIn' },
    { scaleY: 1, scaleX: 1, duration: 260, onComplete: () => { if (e.active && !e.dying) e.wob?.resume(); } },
  ] });
  const broken = beginCast(e, () => { warn.destroy(); windup.stop(); e.setScale(1); e.wob?.resume(); });
  scene.time.delayedCall(690, () => {
    warn.destroy();
    if (broken()) return;
    e.cancelCast = null;
    if (scene.ending) return;
    const x = e.x;
    Sfx.slam();
    scene.cameras.main.shake(160, 0.006);
    scene.dirtFx.explode(16, x, fy);
    [0xffcd75, 0x8a5a2b].forEach((col, i) => {
      const ring = scene.add.ellipse(x, fy, 20, 12).setStrokeStyle(3 - i, col, 1).setDepth(fy + 1);
      scene.tweens.add({ targets: ring, scaleX: r / 10, scaleY: r / 9, alpha: 0, delay: i * 70, duration: 330, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
    });
    const crack = scene.add.graphics({ x, y: fy }).setDepth(2);
    crack.lineStyle(1, 0x1a0e08, 0.9);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + Math.random() * 0.5;
      const len = r * (0.4 + Math.random() * 0.42);
      crack.lineBetween(0, 0, Math.cos(a) * len, Math.sin(a) * len * 0.6);
    }
    scene.tweens.add({ targets: crack, alpha: 0, delay: 900, duration: 700, onComplete: () => crack.destroy() });
    onHit((px, py) => Math.hypot(px - x, (py - fy) * 1.5) < r);
  });
}

/** Gốc cây khổng lồ bậc 2 — Ném khúc gỗ: bay vòng cung tới công trình, chỗ rơi có bóng báo trước. */
export function bruteThrow(scene, e, tx, ty, onLand) {
  const now = scene.time.now;
  e.castUntil = now + 700;
  e.nextThrow = now + cd(e, 7500);
  e.setVelocity(0, 0);
  e.setFlipX(tx < e.x);
  const broken = beginCast(e);
  scene.tweens.add({ targets: e, angle: tx < e.x ? 14 : -14, duration: 260, yoyo: true, onComplete: () => e.active && e.setAngle(0) });
  scene.time.delayedCall(280, () => {
    if (broken()) return;
    e.cancelCast = null;
    if (scene.ending) return;
    Sfx.swing();
    const x0 = e.x;
    const y0 = e.y - 10;
    const log = scene.add.image(x0, y0, 'b_log').setDepth(9350);
    const sh = scene.add.ellipse(tx, ty, 22, 10, 0x000000, 0.4).setStrokeStyle(1, 0xff5a5a, 0.9).setDepth(3);
    scene.tweens.addCounter({
      from: 0, to: 1, duration: 780,
      onUpdate: (tw) => {
        const p = tw.getValue();
        log.setPosition(x0 + (tx - x0) * p, y0 + (ty - y0) * p - Math.sin(p * Math.PI) * 42).setRotation(p * -9);
        sh.setScale(0.5 + p * 0.5);
      },
      onComplete: () => {
        log.destroy();
        sh.destroy();
        if (scene.ending) return;
        Sfx.slam();
        scene.cameras.main.shake(90, 0.004);
        scene.dirtFx.explode(10, tx, ty);
        onLand((px, py) => Math.hypot(px - tx, py - ty) < 15);
      },
    });
  });
}
