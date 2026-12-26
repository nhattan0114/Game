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
  spark: { name: 'Lõi Sét', color: '#ffe97a', desc: (r) => `25% phóng sét truyền nối tiếp qua ${arcs(r)} quái gần nhau, ${pct(arcDmg(r))} sát thương` },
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
    // sét truyền nối tiếp: từ con vừa trúng sang con gần nhất, rồi từ con đó nhảy tiếp
    const hit = new Set([e]);
    let from = e;
    for (let i = 0; i < arcs(r); i++) {
      const gap = (o) => dist(from.x, from.y, o.x, o.y);
      const o = plantsNear(scene, from.x, from.y, 60, from).filter((p) => !hit.has(p)).sort((a, b) => gap(a) - gap(b))[0];
      if (!o) break;
      hit.add(o);
      drawArc(scene, from, o, i * 60);
      scene.damageEnemy(o, dmg * arcDmg(r), 0, 0, 'player');
      from = o;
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

/** Một tia sét từ a tới b: quầng xanh, lõi trắng, nhánh rẽ, gấp khúc đổi liên tục và chớp sáng ở đích. */
function drawArc(scene, a, b, delay = 0) {
  // nhớ tọa độ ngay: quái có thể chết và biến mất trước khi tia vẽ xong
  const x1 = a.x;
  const y1 = a.y;
  const x2 = b.x;
  const y2 = b.y;
  const g = scene.add.graphics().setDepth(19500).setBlendMode('ADD');
  const rand = (k) => (Math.random() - 0.5) * k;
  const draw = () => {
    if (!g.active) return;
    const pts = [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const j = i % 6 ? 14 : 0;
      return { x: x1 + ((x2 - x1) * i) / 6 + rand(j), y: y1 + ((y2 - y1) * i) / 6 + rand(j) };
    });
    g.clear();
    g.lineStyle(5, 0x2a5aff, 0.3).strokePoints(pts);
    g.lineStyle(2.5, 0x73d8ff, 0.9).strokePoints(pts);
    g.lineStyle(1, 0xffffff, 1).strokePoints(pts);
    for (const p of [pts[2], pts[4]]) g.lineStyle(1, 0xfff6a0, 0.9).lineBetween(p.x, p.y, p.x + rand(16), p.y + rand(16));
    g.fillStyle(0x73d8ff, 0.5).fillCircle(x2, y2, 5);
    g.fillStyle(0xffffff, 0.95).fillCircle(x2, y2, 2);
    for (let i = 0; i < 6; i++) {
      const t = Math.random() * Math.PI * 2;
      g.lineStyle(1, 0xffe97a, 1).lineBetween(x2 + Math.cos(t) * 4, y2 + Math.sin(t) * 4, x2 + Math.cos(t) * 9, y2 + Math.sin(t) * 9);
    }
  };
  g.setVisible(false);
  scene.time.delayedCall(delay, () => {
    g.setVisible(true);
    draw();
    for (const t of [60, 120]) scene.time.delayedCall(t, draw);
    scene.tweens.add({ targets: g, alpha: 0, delay: 140, duration: 160, onComplete: () => g.destroy() });
  });
}
