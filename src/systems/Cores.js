// Lõi cây (chế độ Sinh tồn): boss rơi ra, gắn vào vũ khí để có thêm một hiệu ứng.
// Mỗi vũ khí một loại lõi; gắn thêm cùng loại thì lõi lên bậc, đổi loại thì mất lõi cũ.
import Phaser from 'phaser';
import { GS } from './GameState.js';
import { isEndless } from '../data/difficulty.js';

const dist = Phaser.Math.Distance.Between;
const pct = (v) => `${Math.round(v * 100)}%`;
export const CORE_MAX = 5;

const slow = (r) => 0.16 + 0.05 * r;
const weaken = (r) => 0.05 * r; // chỉ cận chiến
const FROST_SPREAD = 45; // cận chiến: băng lan sang quái đứng gần con bị trúng
const venom = (r) => 0.1 + 0.05 * r;
const leech = (r) => 0.5 + 0.5 * r; // máu tối đa hút được mỗi giây
const arcs = (r) => 1 + Math.floor(r / 2);
const arcDmg = (r) => 0.3 + 0.05 * r;

export const CORES = {
  frost: { name: 'Lõi Băng', color: '#9ad8ff', desc: (r) => `Chậm ${pct(slow(r))} trong 1,5 giây. Cận chiến: lan rộng, quái đánh yếu đi ${pct(weaken(r))}` },
  venom: { name: 'Lõi Độc', color: '#b8f05a', desc: (r) => `Gây thêm ${pct(venom(r))} sát thương dưới dạng độc ngấm dần` },
  leech: { name: 'Lõi Hút Máu', color: '#ff7a9a', desc: (r) => `Hồi 3% sát thương gây ra, tối đa ${String(leech(r)).replace('.', ',')} máu mỗi giây` },
  spark: { name: 'Lõi Sét', color: '#ffe97a', desc: (r) => `25% phóng sét sang ${arcs(r)} quái gần đó, ${pct(arcDmg(r))} sát thương` },
};

export const coreCount = () => GS.s.cores || 0;
export const addCores = (n) => { GS.s.cores = coreCount() + n; };
/** Giá ép thêm 1 lõi ở nhà: mỗi lần ép lại đắt hơn, để vàng và nhựa dư về sau có chỗ dùng. */
export const forgePrice = (made = GS.s.coresMade || 0) => ({ gold: 2000 + 1000 * made, sap: 30 + 10 * made });
export const canForge = () => GS.has(forgePrice());
export function forgeCore() {
  if (!GS.pay(forgePrice())) return false;
  GS.s.coresMade = (GS.s.coresMade || 0) + 1;
  addCores(1);
  return true;
}
/** Lõi đang gắn: { id, r } hoặc null. */
export const coreOf = (wid) => (isEndless() && GS.s.weapons[wid]?.core) || null;

/** Gắn 1 lõi loại `id` vào vũ khí. Trả về false nếu hết lõi hoặc đã đủ bậc. */
export function fitCore(wid, id) {
  const w = GS.s.weapons[wid];
  const same = w.core?.id === id;
  if (coreCount() <= 0 || (same && w.core.r >= CORE_MAX)) return false;
  GS.s.cores--;
  w.core = { id, r: same ? w.core.r + 1 : 1 };
  return true;
}

/** Những cây còn sống trong bán kính r quanh (x, y). */
export const plantsNear = (scene, x, y, r, skip) => scene.enemies.getChildren()
  .filter((o) => o !== skip && o.active && !o.dying && !o.emerging && dist(x, y, o.x, o.y) < r + o.def.r);

/** Hiệu ứng lõi khi một đòn của bạn trúng quái. */
export function applyCore(scene, e, dmg, core, melee = false) {
  if (!core) return;
  const { id, r } = core;
  const now = scene.time.now;
  if (id === 'leech') {
    // ngân sách hồi máu theo giây, để vũ khí bắn nhanh không thành bất tử
    if (!scene.leechBudget || now >= scene.leechBudget.until) scene.leechBudget = { until: now + 1000, left: leech(r) };
    const p = GS.s.player;
    const heal = Math.min(scene.leechBudget.left, dmg * 0.03);
    scene.leechBudget.left -= heal;
    if (p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + heal);
  } else if (id === 'spark') {
    if (Math.random() >= 0.25) return;
    const gap = (o) => dist(e.x, e.y, o.x, o.y);
    for (const o of plantsNear(scene, e.x, e.y, 60, e).sort((a, b) => gap(a) - gap(b)).slice(0, arcs(r))) {
      drawArc(scene, e, o);
      scene.damageEnemy(o, dmg * arcDmg(r), 0, 0, 'player');
    }
  } else if (id === 'frost') {
    // plantsNear chỉ trả về quái còn sống, gồm cả con vừa trúng
    if (melee) for (const o of plantsNear(scene, e.x, e.y, FROST_SPREAD)) o.chill(now + 1500, 1 - slow(r), 1 - weaken(r));
    else if (e.active && !e.dying) e.chill(now + 1500, 1 - slow(r));
  } else if (id === 'venom' && e.active && !e.dying) e.venom += dmg * venom(r);
}

/** Một nhịp độc: rút 1/4 lượng độc còn trong người quái mỗi 0,4 giây. Trả về 0 nếu chưa tới nhịp. */
export function venomTick(e, time) {
  if (!e.venom || time < e.nextVenom) return 0;
  e.nextVenom = time + 400;
  const d = e.venom < 2 ? e.venom : e.venom / 4;
  e.venom -= d;
  return d;
}

function drawArc(scene, a, b) {
  const g = scene.add.graphics().setDepth(9500);
  const jitter = (i) => (i % 4 ? (Math.random() - 0.5) * 12 : 0);
  const pts = [0, 1, 2, 3, 4].map((i) => ({ x: a.x + ((b.x - a.x) * i) / 4 + jitter(i), y: a.y + ((b.y - a.y) * i) / 4 + jitter(i) }));
  g.lineStyle(3, 0x3a5a9a, 0.8).strokePoints(pts);
  g.lineStyle(1, 0xffe97a, 1).strokePoints(pts);
  scene.tweens.add({ targets: g, alpha: 0, duration: 180, onComplete: () => g.destroy() });
}
