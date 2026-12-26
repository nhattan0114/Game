// Mốc đặc biệt của vũ khí ở chế độ Sinh tồn (bảng mô tả: TRAITS trong data/weapons.js).
// Mốc chỉ đổi con số thì nằm ở STAT; mốc gây hiệu ứng thì móc vào lúc vung, lúc trúng và lúc quái chết.
// Các mức Dễ/Thường/Khó luôn có tier = 0 nên không đổi gì.
import Phaser from 'phaser';
import { GS } from './GameState.js';
import { diff } from '../data/difficulty.js';
import { WEAPONS, weaponStats, traitTier } from '../data/weapons.js';
import { fxAcid, fxBulletHit } from './PixelFx.js';
import { applyCore, coreOf, plantsNear as others, venomTick } from './Cores.js';
import { rateMul } from './Growth.js';

const dist = Phaser.Math.Distance.Between;

const STAT = {
  pipe(st, t) { if (t >= 2) { st.range += 4; st.arc += 0.5; } },
  bat(st) { st.knock *= 1.6; },
  slingshot(st, t) {
    st.bounce = t >= 4 ? 3 : 1;
    // đá không tốn đạn nên mỗi lần nảy yếu đi, và hai viên thì mỗi viên chỉ còn 70% sức
    st.bounceFall = 0.6;
    if (t >= 3) { st.pellets = 2; st.spread = 0.12; st.dmg *= 0.7; }
  },
  pistol(st, t) {
    st.pierce = t >= 4 ? 3 : 1;
    if (t >= 2) st.reload *= 0.65;
    if (t >= 3) st.crit = 0.15;
  },
  shotgun(st, t) {
    st.knockShot = 90;
    st.dmg *= 1.3;
    if (t >= 2) st.pellets += 2;
    if (t >= 3) st.mag += 2;
  },
  flamer(st, t) { if (t >= 2) st.mag = Math.round(st.mag * 1.5); },
};

/** Chỉ số thật của vũ khí bạn đang có: cấp + mốc đặc biệt. */
export function heldStats(id = GS.s.current) {
  const lvl = GS.s.weapons[id]?.lvl || 1;
  const st = weaponStats(id, lvl, diff().weaponStep);
  st.id = id;
  st.tier = diff().endless ? traitTier(lvl) : 0;
  if (st.tier) STAT[id]?.(st, st.tier);
  st.core = coreOf(id);
  st.rate *= rateMul();
  return st;
}

// ---------- hiệu ứng dùng chung ----------
const alive = (e) => e.active && !e.dying;

function stun(scene, e, ms) {
  if (!alive(e) || e.def.boss) return;
  const until = scene.time.now + (e.def.heavy ? ms / 2 : ms);
  if (until <= e.stunUntil) return;
  e.stunUntil = until;
  // bị đẩy lùi một đoạn ngắn rồi đứng khựng, không trượt đi suốt lúc choáng
  scene.time.delayedCall(160, () => { if (alive(e) && scene.time.now < e.stunUntil) e.setVelocity(0, 0); });
}

/** Chảy máu: rút dần trong 2 giây, không cộng dồn. */
function bleed(scene, e, total) {
  const now = scene.time.now;
  if (!alive(e) || now < (e.bleedUntil || 0)) return;
  e.bleedUntil = now + 2000;
  for (let i = 1; i <= 4; i++) {
    scene.time.delayedCall(i * 490, () => { if (alive(e) && !scene.ending) scene.damageEnemy(e, total / 4, 0, 0, 'player'); });
  }
}

function blast(scene, x, y, r, dmg, skip = null) {
  const c = scene.add.circle(x, y, r, 0xff9a3c, 0.55).setStrokeStyle(2, 0xffe9b0, 0.9).setDepth(9500).setScale(0.3);
  scene.tweens.add({ targets: c, scale: 1, alpha: 0, duration: 260, ease: 'Quad.easeOut', onComplete: () => c.destroy() });
  for (const o of others(scene, x, y, r, skip)) scene.damageEnemy(o, dmg, Math.atan2(o.y - y, o.x - x), 60, 'fire');
}

function ignite(scene, e, ms, st) {
  const now = scene.time.now;
  if (!alive(e) || now <= e.wetUntil) return;
  e.burnUntil = Math.max(e.burnUntil, now + ms);
  if (!st?.tier) return;
  e.burnDmg = 2.5 * (st.dmg / WEAPONS[st.id].dmg);
  if (st.id === 'flamer' && st.tier >= 5) {
    e.onDeath = () => {
      if (scene.time.now >= e.burnUntil) return;
      const { x, y } = e;
      scene.time.delayedCall(90, () => { if (!scene.ending) blast(scene, x, y, 30, st.dmg * 6, e); });
    };
  }
}

/** Cháy và độc: mỗi nhịp gọi deal(sát thương, nguồn). */
export function tickDots(e, time, deal) {
  if (e.dying) return;
  if (time < e.burnUntil && time > (e.nextBurn || 0)) {
    e.nextBurn = time + 300;
    deal(e.burnDmg || 2.5, 'fire');
  }
  const v = e.dying ? 0 : venomTick(e, time);
  if (v) deal(v, 'venom');
}

// ---------- cận chiến ----------
/** Chuẩn bị một cú vung: đếm nhịp để biết đây có phải đòn mạnh không. */
export function windUp(player, st) {
  const n = player.swingCount = (player.swingId === st.id ? player.swingCount : 0) + 1;
  player.swingId = st.id;
  st.mul = 1;
  if (st.id === 'pipe' && st.tier >= 3 && n % 3 === 0) {
    st.mul = 2;
    if (st.tier >= 4) st.knock *= 3;
    st.wave = st.tier >= 5;
  }
  if (st.id === 'axe' && st.tier >= 5 && n % 4 === 0) st.arc = Math.PI * 2;
}

/** Một con trúng cú vung. */
export function strike(scene, e, dmg, a, src, st) {
  const { id, tier } = st;
  if (id === 'axe' && tier >= 2 && e.def.heavy) dmg *= 1.3;
  scene.damageEnemy(e, dmg, a, st.knock, src);
  applyCore(scene, e, dmg, st.core, true);
  if (!tier) return;
  if (id === 'axe') {
    if (tier >= 3 && alive(e) && !e.def.boss && e.hp < e.maxHp * 0.15) scene.damageEnemy(e, (e.hp + 1) / e.taken, a, 0, 'crit');
    if (e.dying) {
      const p = GS.s.player;
      if (tier >= 4 && p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + 2);
    } else bleed(scene, e, dmg * 0.4);
  } else if (id === 'pipe') {
    if (Math.random() < 0.3) stun(scene, e, 500);
  } else if (id === 'bat') {
    if (tier >= 4 && Math.random() < 0.35) stun(scene, e, 900);
    // quái bị đánh bật đập vào những con đứng sau nó
    if (tier >= 3 && !e.def.heavy) {
      for (const o of others(scene, e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14, 12, e)) scene.damageEnemy(o, dmg * 0.35, a, st.knock * 0.5, 'player');
    }
  }
}

/** Sau khi vung xong: sóng chấn động của ống thép, gậy đánh tan / bật bào tử. */
export function followThrough(scene, player, st) {
  const { x, y, aim } = player;
  if (st.wave) {
    const r = 46;
    const ring = scene.add.ellipse(x, y + 6, r * 2, r * 1.4).setStrokeStyle(3, 0xc8d8ff, 1).setDepth(9400).setScale(0.2);
    scene.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 300, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
    scene.cameras.main.shake(90, 0.004);
    for (const e of others(scene, x, y, r)) {
      scene.damageEnemy(e, st.dmg * 0.6, Math.atan2(e.y - y, e.x - x), 60, 'player');
      stun(scene, e, 500);
    }
  }
  if (st.id === 'bat' && st.tier >= 2) {
    const shots = scene.sporeShots || scene.spores; // thành phố / ban đêm
    for (const sp of shots.getChildren().slice()) {
      if (dist(x, y, sp.x, sp.y) > st.range + 8) continue;
      if (Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(sp.y - y, sp.x - x) - aim)) > st.arc / 2 + 0.4) continue;
      fxAcid(scene, sp.x, sp.y);
      if (st.tier >= 5) {
        const b = scene.bullets.create(sp.x, sp.y, 'b_spore');
        b.setDepth(9000).body.setCircle(3);
        b.setVelocity(Math.cos(aim) * 260, Math.sin(aim) * 260);
        Object.assign(b, { dmg: st.dmg, boom: true, dieAt: scene.time.now + 900 });
      }
      sp.destroy();
    }
  }
}

// ---------- đạn ----------
/** Gắn mốc của súng vào viên đạn vừa bắn. */
export function loadShot(b, st) {
  if (!st.tier && !st.core) return;
  b.st = st;
  b.pierce = st.pierce || 0;
  b.bounce = st.bounce || 0;
}

/** Đạn chạm quái (của bạn lẫn đồng đội, ở thành phố lẫn ban đêm). burns: lửa thường có làm quái cháy ở màn này không. */
export function bulletHit(scene, b, e, { src = 'player', burns = false } = {}) {
  if (!b.active || e.dying || e.emerging || b.hits?.has(e)) return;
  const { st, dmg, fire, crit, owner, boom, x, y } = b;
  const tier = st?.tier || 0;
  const id = st?.id;
  const now = scene.time.now;
  const a = Math.atan2(b.body.velocity.y, b.body.velocity.x);
  if (fire && (burns || tier)) ignite(scene, e, tier ? 2800 : 1500, st);
  if (!fire) fxBulletHit(scene, x, y, a, crit);

  // đạn bay tiếp (xuyên / nảy) hay dừng ở đây
  let flies = false;
  if (b.pierce > 0) {
    b.pierce--;
    flies = true;
  } else if (b.bounce > 0) {
    const gap = (o) => dist(e.x, e.y, o.x, o.y);
    const next = others(scene, e.x, e.y, 90, e).filter((o) => !b.hits?.has(o)).sort((p, q) => gap(p) - gap(q))[0];
    if (next) {
      b.bounce--;
      b.dmg = dmg * (st.bounceFall ?? 1);
      flies = true;
      const na = Math.atan2(next.y - y, next.x - x);
      b.setRotation(na).setVelocity(Math.cos(na) * st.speed, Math.sin(na) * st.speed);
      b.dieAt = now + 450;
    }
  }
  if (flies) (b.hits ??= new Set()).add(e);
  else b.destroy();

  scene.damageEnemy(e, dmg, a, fire ? 0 : st?.knockShot || 40, crit ? 'crit' : src, owner);
  if (boom) blast(scene, x, y, 28, dmg, e);
  applyCore(scene, e, dmg, st?.core);
  if (!tier) return;
  if (id === 'slingshot') {
    if (tier >= 2) e.chill(now + 1500, 0.6);
    if (tier >= 5 && Math.random() < 0.15) blast(scene, x, y, 26, dmg * 0.6, e);
  } else if (id === 'pistol') {
    const w = GS.s.weapons.pistol;
    if (tier >= 5 && e.dying && w.mag < st.mag) w.mag++;
  } else if (id === 'shotgun') {
    if (tier >= 4 && dist(scene.player.x, scene.player.y, e.x, e.y) < 60) stun(scene, e, 450);
    if (tier >= 5) ignite(scene, e, 1500, st);
  } else if (id === 'flamer') {
    if (tier >= 3) for (const o of others(scene, e.x, e.y, 14, e)) ignite(scene, o, 1500, st);
    if (tier >= 4 && now > (scene.nextFirePatch || 0)) {
      scene.nextFirePatch = now + 250;
      firePatch(scene, e.x, e.y + 4, st);
    }
  }
}

/** Vệt lửa cháy trên đất 1,8 giây, quái giẫm vào là bắt lửa. */
function firePatch(scene, x, y, st) {
  const img = scene.add.ellipse(x, y, 22, 10, 0xff7a30, 0.55).setDepth(3);
  scene.tweens.add({ targets: img, alpha: 0.15, scaleX: 1.15, duration: 300, yoyo: true, repeat: 2, onComplete: () => img.destroy() });
  for (let i = 1; i <= 6; i++) {
    scene.time.delayedCall(i * 300, () => { if (!scene.ending) for (const o of others(scene, x, y, 8)) ignite(scene, o, 800, st); });
  }
}
