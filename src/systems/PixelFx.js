// Cầu nối chạy hiệu ứng pixelfx (src/vendor/pixelfx, MIT — https://github.com/patch-gg/pixelfx) trong Phaser.
// Mỗi hiệu ứng đang chạy vẽ vào một frame pixel riêng, ghép thành RGBA rồi đẩy lên một CanvasTexture,
// hiển thị bằng một Image trong thế giới game (nên tự có thứ tự vẽ, bị camera zoom/rung như mọi thứ khác).
// Texture được tái sử dụng theo từng loại hiệu ứng để không tạo/xóa texture liên tục.
import { createFrame, clearFrame, createFx, composite } from '../vendor/pixelfx/core/index.js';
import * as muzzlePistol from '../vendor/pixelfx/fx/projectiles/muzzle-pistol.js';
import * as muzzleShotgun from '../vendor/pixelfx/fx/projectiles/muzzle-shotgun.js';
import * as hitSpark from '../vendor/pixelfx/fx/impacts/hit-spark.js';
import * as bluntHit from '../vendor/pixelfx/fx/impacts/blunt-hit.js';
import * as critHit from '../vendor/pixelfx/fx/impacts/crit-hit.js';
import * as poof from '../vendor/pixelfx/fx/spawn/poof.js';
import * as acidSplash from '../vendor/pixelfx/fx/nature/acid-splash.js';
import * as smallExplosion from '../vendor/pixelfx/fx/explosions/small-explosion.js';
import * as thorns from '../vendor/pixelfx/fx/nature/thorns.js';
import * as clawSwipe from '../vendor/pixelfx/fx/melee/claw-swipe.js';
import * as campfire from '../vendor/pixelfx/fx/fire/campfire.js';
import * as collectBurst from '../vendor/pixelfx/fx/pickups/collect-burst.js';
import * as rain from '../vendor/pixelfx/fx/weather/rain.js';
import * as fog from '../vendor/pixelfx/fx/weather/fog.js';

export const FX = { muzzlePistol, muzzleShotgun, hitSpark, bluntHit, critHit, poof, acidSplash, smallExplosion, campfire, collectBurst, rain, fog, thorns, clawSwipe };

// bảng màu đổi theo chủ đề game (tối → sáng)
export const PAL = {
  sap: ['#0e1a0a', '#1f4a14', '#2f7a1e', '#5fb02a', '#a7f070', '#e0ffb0', '#ffffff'], // nhựa cây xanh
  leaf: ['#10200c', '#24401a', '#3f6e2a', '#6fa040', '#b0dc78', '#eaffd0'], // khói lá khi cây chết
  gold: ['#2a1405', '#5c3008', '#9a5a0e', '#d48e18', '#f5b92c', '#ffde5e', '#fff4bc', '#ffffff'],
  heal: ['#08200e', '#124a20', '#1e7a34', '#38b764', '#73e08a', '#a7f070', '#e6ffd8', '#ffffff'],
};

const MAX_ACTIVE = 32; // giới hạn số hiệu ứng cùng lúc (bỏ qua bớt khi quá tải, trừ hiệu ứng quan trọng)
const DEFAULT_SCALE = 0.5; // camera zoom 2 × 0.5 → 1 pixel hiệu ứng = 1 pixel màn hình

export class PixelFxLayer {
  constructor(scene) {
    this.scene = scene;
    this.active = [];
    this.pool = new Map(); // module → các bề mặt vẽ rảnh
    this.seq = 0;
    this.overlays = 0; // số lớp phủ toàn màn hình đang chạy (không tính vào giới hạn)
    this.onUpdate = (_t, dt) => this.update(dt);
    scene.events.on('update', this.onUpdate);
    scene.events.once('shutdown', () => this.destroy());
  }

  /**
   * Chạy một hiệu ứng tại (x, y) trong thế giới game.
   * o: scale, rotation (rad), flip, depth, lift (px hiệu ứng phía trên gốc cần đặt đúng vào x,y, vd chiều cao nòng súng),
   *    important (luôn chạy kể cả khi quá tải), glow (độ sáng đèn cho cảnh đêm), glowMs, speed (nhân tốc độ chạy).
   * fxOpts: tùy chọn riêng của hiệu ứng (palette, size, height…). Trả về đối tượng có stop() cho hiệu ứng lặp.
   */
  play(mod, x, y, o = {}, fxOpts = {}) {
    if (this.active.length - this.overlays >= MAX_ACTIVE && !o.important) return null;
    const meta = mod.meta;
    const [w, h] = meta.size;
    const [ox, oy] = meta.origin;
    const surf = this.takeSurface(mod, w, h);
    const fx = createFx(mod, { seed: (Math.random() * 1e6) | 0, ...fxOpts, x: ox, y: oy });
    const s = o.scale ?? DEFAULT_SCALE;
    const rot = o.rotation ?? 0;
    const flip = !!o.flip;
    const lift = (o.lift ?? 0) * s;
    // đặt sao cho điểm (gốc + lift lên trên), sau khi xoay, rơi đúng vào (x, y)
    const img = surf.img
      .setVisible(true)
      .setScale(s)
      .setFlipX(flip)
      .setOrigin(flip ? 1 - ox / w : ox / w, oy / h)
      .setRotation(rot)
      .setPosition(x - lift * Math.sin(rot), y + lift * Math.cos(rot))
      .setDepth(o.depth ?? 9400);
    const inst = {
      mod, fx, surf, img, x, y, acc: 1, age: 0,
      glow: o.glow || 0, glowMs: o.glowMs ?? 300,
      step: 1 / (meta.fps || 30), speed: o.speed || 1,
      stop: () => fx.stop(),
      setDepth: (d) => img.setDepth(d),
    };
    this.render(inst);
    this.active.push(inst);
    return inst;
  }

  /**
   * Lớp phủ cả khung nhìn camera (thời tiết): dán theo màn hình, không trôi theo thế giới.
   * o: depth, alpha, mirror (thêm một bản lật ngược cả hai chiều để phủ nửa trên với hiệu ứng chỉ vẽ ở nửa dưới).
   */
  overlay(mod, o = {}, fxOpts = {}) {
    const meta = mod.meta;
    const [w, h] = meta.size;
    const [ox, oy] = meta.origin;
    const surf = this.takeSurface(mod, w, h);
    const fx = createFx(mod, { ...fxOpts, x: ox, y: oy });
    const cam = this.scene.cameras.main;
    // vật có scrollFactor 0 vẫn bị zoom quanh tâm camera: vùng thấy được là khung vw×vh ở giữa
    const vw = cam.width / cam.zoom, vh = cam.height / cam.zoom;
    const x0 = (cam.width - vw) / 2, y0 = (cam.height - vh) / 2;
    const place = (img, flip) => img.setVisible(true).setScrollFactor(0).setOrigin(0).setPosition(x0, y0)
      .setDisplaySize(vw, vh).setFlip(flip, flip).setRotation(0).setDepth(o.depth ?? 10001).setAlpha(o.alpha ?? 1);
    place(surf.img, false);
    const extra = o.mirror ? place(this.scene.add.image(0, 0, surf.key), true) : null;
    const inst = {
      mod, fx, surf, img: surf.img, extra, overlay: true, x: 0, y: 0, acc: 1, age: 0, glow: 0,
      step: 1 / (meta.fps || 30),
      stop: () => fx.stop(),
      setAlpha: (a) => { surf.img.setAlpha(a); extra?.setAlpha(a); },
      setMask: (m) => { surf.img.setMask(m); extra?.setMask(m); },
    };
    // chạy sẵn vài giây để mưa/sương đã phủ kín ngay từ đầu
    fx.update(meta.duration ? Math.min(3, meta.duration / 2) : 0);
    this.render(inst);
    this.active.push(inst);
    this.overlays++;
    return inst;
  }

  takeSurface(mod, w, h) {
    const free = this.pool.get(mod);
    if (free?.length) return free.pop();
    const key = `pxfx_${++this.seq}`;
    const tex = this.scene.textures.createCanvas(key, w, h);
    const ctx = tex.getContext();
    return {
      key, tex, ctx,
      data: ctx.createImageData(w, h),
      frame: createFrame(w, h, 0, 0),
      img: this.scene.add.image(0, 0, key),
    };
  }

  render(inst) {
    const { frame, data, ctx, tex } = inst.surf;
    clearFrame(frame);
    inst.fx.draw(frame);
    composite(frame, data.data, null);
    ctx.putImageData(data, 0, 0);
    tex.refresh();
  }

  update(deltaMs) {
    const dt = Math.min(deltaMs, 50) / 1000;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const inst = this.active[i];
      inst.fx.update(dt * (inst.speed || 1));
      inst.age += deltaMs;
      if (inst.fx.done()) {
        this.active.splice(i, 1);
        inst.surf.img.setVisible(false).setScrollFactor(1).setAlpha(1).setFlip(false, false).clearMask();
        if (inst.overlay) { this.overlays--; inst.extra?.destroy(); }
        if (!this.pool.has(inst.mod)) this.pool.set(inst.mod, []);
        this.pool.get(inst.mod).push(inst.surf);
        continue;
      }
      // vẽ lại theo fps của hiệu ứng (30), không phải mỗi khung hình
      inst.acc += dt;
      if (inst.acc >= inst.step) {
        inst.acc %= inst.step;
        this.render(inst);
      }
    }
  }

  /** Các điểm sáng của hiệu ứng đang cháy (để cảnh đêm khoét bóng tối). */
  lights() {
    const out = [];
    for (const inst of this.active) {
      if (!inst.glow || inst.age > inst.glowMs) continue;
      out.push({ x: inst.x, y: inst.y, k: inst.glow * (inst.glowMs === Infinity ? 1 : 1 - inst.age / inst.glowMs) });
    }
    return out;
  }

  destroy() {
    this.scene.events.off('update', this.onUpdate);
    for (const i of this.active) i.extra?.destroy();
    const surfs = [...this.active.map((i) => i.surf), ...[...this.pool.values()].flat()];
    for (const s of surfs) {
      s.img.destroy();
      if (this.scene.textures.exists(s.key)) this.scene.textures.remove(s.key);
    }
    this.active = [];
    this.pool.clear();
    if (this.scene.pxfx === this) this.scene.pxfx = null;
  }
}

/** Lấy (hoặc tạo) lớp hiệu ứng của scene. */
export function pixelFx(scene) {
  if (!scene.pxfx) scene.pxfx = new PixelFxLayer(scene);
  return scene.pxfx;
}

// ---- các hiệu ứng dựng sẵn cho game ----

/** Chớp nòng + khói + vỏ đạn văng ra, tại đầu nòng, theo hướng ngắm. */
export function fxMuzzle(scene, weaponId, x, y, aim) {
  const mod = weaponId === 'shotgun' ? muzzleShotgun : muzzlePistol;
  const left = Math.cos(aim) < 0;
  // hiệu ứng vẽ hướng sang phải; ngắm sang trái thì lật rồi xoay thêm nửa vòng
  pixelFx(scene).play(mod, x, y, {
    scale: 0.45, flip: left, rotation: left ? aim - Math.PI : aim, lift: 16, depth: 9050,
    glow: weaponId === 'shotgun' ? 0.9 : 0.6, glowMs: 120,
  }, { height: 16 });
}

/** Trúng đạn vào cây: tia nhựa xanh (chí mạng: chớp đỏ lớn). */
export function fxBulletHit(scene, x, y, angle, crit = false) {
  // hiệu ứng vẽ đòn đánh từ trái sang; điểm trúng nằm cao `height` px trên gốc
  const left = Math.cos(angle) < 0;
  const rot = left ? angle - Math.PI : angle;
  if (crit) {
    pixelFx(scene).play(critHit, x, y, { scale: 0.35, flip: left, rotation: rot, lift: 26, depth: 9450, important: true, glow: 0.7, glowMs: 200 });
  } else {
    pixelFx(scene).play(hitSpark, x, y, { scale: 0.45, flip: left, rotation: rot, lift: 20, depth: 9450 }, { palette: PAL.sap });
  }
}

/** Đòn cận chiến trúng: cú đập nặng (chí mạng: chớp đỏ). */
export function fxMeleeHit(scene, x, y, angle, crit = false) {
  if (crit) return fxBulletHit(scene, x, y, angle, true);
  pixelFx(scene).play(bluntHit, x, y, { scale: 0.4, flip: Math.cos(angle) < 0, lift: 22, depth: 9450 });
}

/** Cây chết: bụp khói lá (boss: to hơn + nổ). */
export function fxPlantDeath(scene, e) {
  const boss = e.def?.boss;
  const y = e.y + e.displayHeight / 2 - 2;
  pixelFx(scene).play(poof, e.x, y, { scale: boss ? 0.9 : 0.35, depth: e.y + 2, important: boss }, { palette: PAL.leaf, stars: ['#5fb02a', '#a7f070', '#e0ffb0'] });
  if (boss) pixelFx(scene).play(smallExplosion, e.x, y, { scale: 0.5, depth: e.y + 3, important: true, glow: 2.4, glowMs: 1200 }, { size: 1.2 });
}

/** Bào tử độc vỡ: vũng axit sủi bọt. */
export function fxAcid(scene, x, y) {
  pixelFx(scene).play(acidSplash, x, y + 4, { scale: 0.3, depth: y + 1, glow: 0.3, glowMs: 1500 });
}

/** Mực cào cắn: 3 vệt vuốt. Đeo vòng cổ gai thì vết to hơn, ánh thép. */
export function fxDogBite(scene, x, y, angle, spiked) {
  pixelFx(scene).play(clawSwipe, x, y, {
    scale: spiked ? 0.55 : 0.4, flip: Math.cos(angle) < 0, lift: 26, depth: 9450, important: true, glow: spiked ? 0.6 : 0.35, glowMs: 200,
  }, spiked ? { palette: ['#141a2a', '#2c3a55', '#566c86', '#94b0c2', '#c8dcec', '#e8f4ff', '#ffffff', '#ffffff'], sparks: ['#ffffff', '#ffcd75', '#94b0c2', '#566c86'] }
    : { palette: ['#2a1608', '#5a3212', '#9a5a1e', '#d8923a', '#ffcd75', '#ffe9b0', '#fff8e0', '#ffffff'] });
}

/** Áo giáp của Mực đỡ đòn: tóe lửa thép. */
export function fxArmorSpark(scene, x, y) {
  pixelFx(scene).play(hitSpark, x, y, { scale: 0.35, flip: true, lift: 20, depth: 9450 }, { palette: ['#141a2a', '#333c57', '#566c86', '#94b0c2', '#c8dcec', '#f4f4f4', '#ffffff'] });
}

/** Rễ ngầm đâm: hàng gai gỗ trồi khỏi đất, tâm tại (x, y), mọc lan theo chiều dir (1 phải, -1 trái). */
export function fxThorns(scene, x, y, dir = 1) {
  const s = 0.34;
  pixelFx(scene).play(thorns, x - dir * 62 * s, y, { scale: s, flip: dir < 0, depth: y + 2, important: true, glow: 0.5, glowMs: 500, speed: 1.9 }, { count: 5 });
}

/** Bẫy gas nổ. */
export function fxExplosion(scene, x, y) {
  pixelFx(scene).play(smallExplosion, x, y + 6, { scale: 0.5, depth: y + 6, important: true, glow: 2.6, glowMs: 900 });
}

/** Lửa trại động (lặp). */
export function fxCampfire(scene, x, y, depth) {
  return pixelFx(scene).play(campfire, x, y, { scale: 0.42, depth, important: true, glow: 1, glowMs: Infinity });
}

/**
 * Thời tiết ban đêm phủ lên khung nhìn: 'rain' | 'fog' | 'storm' (mưa + sương). Trả về { stop(), setAlpha(a) }.
 * Mưa nhìn từ trên xuống: giọt rơi một đoạn rồi bắn tóe khắp mặt đất. Sương vẽ dải ở nửa dưới khung,
 * nên thêm một bản lật để phủ cả nửa trên.
 * indoor {x, y, w, h}: vùng trong nhà (tọa độ thế giới), mưa/sương chỉ hiện bên ngoài vùng này.
 */
export function fxWeather(scene, kind, indoor = null) {
  const L = pixelFx(scene);
  const parts = [];
  if (kind === 'fog' || kind === 'storm') {
    // sương nằm dưới lớp bóng tối (10000): chìm trong đêm, lộ rõ quanh đèn và người chơi
    parts.push(L.overlay(fog, { depth: 9990, alpha: kind === 'storm' ? 0.6 : 0.75, mirror: true }));
  }
  if (kind === 'rain' || kind === 'storm') {
    parts.push(L.overlay(rain, { depth: 10003, alpha: 0.75 }, {
      haze: false, ground: false, land: [-176, 8], density: kind === 'storm' ? 1.4 : 1,
    }));
  }
  if (indoor) {
    if (!scene.weatherMask) {
      // mặt nạ = mọi chỗ trừ ngôi nhà, chừa lề rộng cho lúc camera rung
      const { x, y, w, h } = indoor, B = 2000;
      const g = scene.make.graphics({ add: false }).fillStyle(0xffffff, 1)
        .fillRect(-B, -B, 2 * B, B + y).fillRect(-B, y + h, 2 * B, B)
        .fillRect(-B, y, B + x, h).fillRect(x + w, y, B, h);
      scene.weatherMask = g.createGeometryMask();
      scene.events.once('shutdown', () => { scene.weatherMask = null; g.destroy(); });
    }
    for (const p of parts) p.setMask(scene.weatherMask);
  }
  return {
    stop: () => parts.forEach((p) => p.stop()),
    setAlpha: (a) => parts.forEach((p, i) => p.setAlpha(a * (p.mod === fog ? (kind === 'storm' ? 0.6 : 0.75) : 0.75))),
  };
}

/** Lóe sáng khi nhặt/lục được đồ hoặc hồi máu. */
export function fxCollect(scene, x, y, kind = 'gold') {
  pixelFx(scene).play(collectBurst, x, y, { scale: 0.4, depth: 20500 }, { palette: PAL[kind] || PAL.gold });
}
