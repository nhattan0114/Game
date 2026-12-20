// Boss ban đêm. Mỗi boss là một mục trong BRAINS: cách di chuyển, ngưỡng máu đổi giai đoạn và danh sách chiêu,
// mỗi chiêu có nhịp hồi riêng (every, first: ms) và chỉ mở từ giai đoạn `from`. Chỉ số và lịch xuất hiện ở data/enemies.js.
// Mọi đòn mạnh đều có vùng đỏ báo trước, vùng báo không nhỏ hơn vùng trúng.
import Phaser from 'phaser';
import { GS } from './GameState.js';
import { SIEGE } from '../data/enemies.js';
import { isEndless } from '../data/difficulty.js';
import { W, LANE_TOP, LANE_BOT, HOUSE_X1, OPENINGS } from '../data/night.js';
import { FENCE_X } from './Team.js';
import { rootStrike } from './Plant.js';
import { bruteSlam, bruteThrow } from './Skills.js';
import { fxThorns } from './PixelFx.js';
import { Sfx } from './Sfx.js';
import { toast, txt } from '../ui/Panel.js';

const dist = Phaser.Math.Distance.Between;
const pick = Phaser.Utils.Array.GetRandom;
const MID_Y = (LANE_TOP + LANE_BOT) / 2 + 8;

// ---------- chiêu dùng chung (f: NightEnemies, e: boss) ----------
function summon(f, e, types) {
  for (const type of types) {
    if (f.crowded()) return;
    const v = f.spawn(type);
    v.setPosition(e.x + (Math.random() - 0.5) * 50, Phaser.Math.Clamp(e.y + (Math.random() - 0.5) * 50, LANE_TOP + 8, LANE_BOT - 8));
  }
}

/** Vòng bào tử tỏa ra mọi phía. */
function burst(f, e, n) {
  const base = Math.random() * Math.PI;
  for (let i = 0; i < n; i++) {
    const a = base + (i / n) * Math.PI * 2;
    f.shootSpore(e, e.x + Math.cos(a) * 100, e.y + Math.sin(a) * 100);
  }
}

/** Ném cầu nấm vòng cung: vòng đỏ ở chỗ rơi báo trước 1 giây. */
function lob(f, e, x, y, r = 26) {
  const { scene } = f;
  const x0 = e.x;
  const y0 = e.y - 14;
  const warn = scene.add.ellipse(x, y, r * 2, r * 2, 0xb13e53, 0.2).setStrokeStyle(1, 0xff5a5a, 0.9).setDepth(3);
  const ball = scene.add.image(x0, y0, 'e_puff').setDepth(9350);
  const born = scene.time.now;
  const step = scene.time.addEvent({ delay: 16, loop: true, callback: () => {
    const p = Math.min(1, (scene.time.now - born) / 1000);
    ball.setPosition(x0 + (x - x0) * p, y0 + (y - y0) * p - Math.sin(p * Math.PI) * 60).setRotation(p * -7);
    if (p < 1) return;
    step.remove();
    warn.destroy();
    ball.destroy();
    if (!scene.ending) f.blast(x, y, r, e.def.dmg * 0.8 * e.dmgMul, SIEGE.log * 0.6 * e.dmgMul);
  } });
}

/** Ném n quả: ưu tiên người ngoài sân, còn lại rơi vào hàng rào hoặc lỗ thủ còn đứng. */
function bombs(f, e, n) {
  const spots = f.victimsNear(e, 400).map((v) => ({ x: v.o.x, y: v.o.y + 4 }));
  while (spots.length < n) {
    const y = LANE_TOP + 20 + Math.random() * (LANE_BOT - LANE_TOP - 40);
    const key = pick(Object.keys(OPENINGS).filter((k) => f.scene.openingState(k).hp > 0));
    if (f.scene.team.alive(f.scene.team.segOf(y))) spots.push({ x: FENCE_X, y });
    else if (key) spots.push({ x: OPENINGS[key].ax, y: OPENINGS[key].ay });
    else spots.push({ x: 160 + Math.random() * 90, y }); // rào đã vỡ hết: rơi ra sân, không nện tiếp vào nhà
  }
  Sfx.swing();
  for (const s of spots.slice(0, n)) lob(f, e, s.x, s.y);
}

/** Gai trồi dưới chân tối đa n người đang ở ngoài sân. Trả về false nếu không có ai. */
function thornsAt(f, e, n) {
  const list = f.victimsNear(e, 260).slice(0, n);
  for (const v of list) {
    rootStrike(f.scene, e, v.o.x, v.o.y + 6, (inArea) => {
      for (const t of f.victimsNear(e, 400)) if (inArea(t.o.x, t.o.y + 6)) t.hurt(e.def.dmg * 0.9 * e.dmgMul, { bleed: 0.2 });
    });
  }
  return list.length > 0;
}

/** Xoáy bào tử: bắn liên tục trong khi quay vòng. arms: số nhánh. */
function spiral(f, e, arms, over = false) {
  const { scene } = f;
  const a0 = Math.random() * Math.PI * 2;
  let i = 0;
  scene.time.addEvent({ delay: 110, repeat: 15, callback: () => {
    if (!e.active || e.dying || scene.ending) return;
    for (let k = 0; k < arms; k++) {
      const a = a0 + i * 0.42 + (k / arms) * Math.PI * 2;
      const sp = f.shootSpore(e, e.x + Math.cos(a) * 100, e.y + Math.sin(a) * 100);
      if (over) sp.beyondFence = false; // bắn từ trên cao: bay qua rào
    }
    i++;
  } });
}

/** Cổ Thụ: đập đất sát rào hoặc cửa. */
function bigSlam(f, e, fi, atDoor) {
  bruteSlam(f.scene, e, (inArea) => {
    const dmg = SIEGE.slam * 1.3 * e.dmgMul;
    if (fi >= 0) f.scene.team.hitFence(fi, dmg, true);
    else if (atDoor) f.hitOpening('door', f.scene.openingState('door').hp > 0 ? dmg : dmg * 0.35, null, 0);
    for (const v of f.victimsNear(e, 90)) if (inArea(v.o.x, v.o.y + 5)) v.hurt(e.def.dmg * e.dmgMul, { bleed: 0.3 });
  }, 50);
}

// ---------- Rễ Chúa: chui xuống đất rồi trồi lên chỗ khác ----------
const DIVE = { travel: 900, warn: 1000, r: 34 };

function dive(f, e, time) {
  e.emerging = true; // dưới đất: không ai đánh trúng được
  e.under = { from: { x: e.x, y: e.y }, warnAt: time + DIVE.travel, upAt: time + DIVE.travel + DIVE.warn, spot: null };
  e.setVelocity(0, 0).setAlpha(0);
  e.body.enable = false;
  f.scene.dirtFx.explode(16, e.x, e.y + 8);
  Sfx.roots();
}

function underground(f, e, time) {
  const { scene } = f;
  const u = e.under;
  if (!u.spot && time >= u.warnAt) {
    // bạn ở ngoài sân thì trồi ngay dưới chân, không thì trồi phía trong rào, sát một lỗ thủ
    const v = f.victimsNear(e, 999)[0];
    const key = pick(Object.keys(OPENINGS));
    u.spot = v ? { x: v.o.x, y: v.o.y + 4 } : { x: OPENINGS[key].ax + 18, y: OPENINGS[key].ay };
    u.spot.key = v ? null : key;
    u.warn = scene.add.ellipse(u.spot.x, u.spot.y, DIVE.r * 2, DIVE.r * 2, 0xb13e53, 0.22).setStrokeStyle(1, 0xff5a5a, 0.9).setDepth(3);
    e.once('destroy', () => u.warn.destroy());
  }
  if (time > (u.dustAt || 0)) {
    u.dustAt = time + 90;
    if (u.spot) scene.dirtFx.explode(2, u.spot.x + (Math.random() - 0.5) * 30, u.spot.y + (Math.random() - 0.5) * 20);
    else scene.dirtFx.explode(2, u.from.x + (Math.random() - 0.5) * 40, u.from.y + 6);
  }
  if (time < u.upAt) return;
  const { x, y, key } = u.spot;
  u.warn.destroy();
  e.under = null;
  e.emerging = false;
  e.spot = key;
  e.body.enable = true;
  e.body.reset(x, y);
  e.setAlpha(1);
  e.diveAt = time + (e.phase ? 5000 : 7500);
  scene.cameras.main.shake(220, 0.008);
  scene.dirtFx.explode(18, x, y);
  fxThorns(scene, x, y + 6, -1);
  Sfx.slam();
  f.blast(x, y, DIVE.r, e.def.dmg * 1.2 * e.dmgMul, 0, true);
  summon(f, e, e.phase ? ['root', 'root', 'root'] : ['root', 'root']);
}

// ---------- Bão Hoa: gió xoáy quanh thân ----------
// mỗi dải gió: độ cao so với tâm, bán kính ngang, tốc độ quay (rad/giây), góc đầu
const GUSTS = [[-16, 44, 3.2, 0], [-4, 38, 4, 2.1], [8, 32, 4.8, 4.2], [20, 24, 5.6, 1]];

/** Dải gió và hạt bồ công anh bay vòng, nửa sau khuất sau thân. Lúc hút bạn thì gió rộng và nhanh hơn. */
function wind(f, e, time) {
  if (!e.gusts) {
    const back = f.scene.add.graphics();
    const front = f.scene.add.graphics();
    e.gusts = { back, front };
    e.once('destroy', () => { back.destroy(); front.destroy(); });
  }
  const { back, front } = e.gusts;
  back.clear().setPosition(Math.round(e.x), Math.round(e.y)).setDepth(e.depth - 1);
  front.clear().setPosition(Math.round(e.x), Math.round(e.y)).setDepth(e.depth + 1);
  const pull = time < (e.pullUntil || 0) ? 1.35 : 1;
  const dot = (a, dy, rx, color, alpha, size) => {
    const g = Math.sin(a) > 0 ? front : back;
    g.fillStyle(color, alpha).fillRect(Math.round(Math.cos(a) * rx), Math.round(dy + Math.sin(a) * rx * 0.28), size, size);
  };
  for (const [dy, r, w, a0] of GUSTS) {
    const rx = r * pull;
    const head = a0 + (time / 1000) * w * pull;
    for (const half of [0, Math.PI]) { // hai dải đối nhau: lúc nào cũng có một dải ở phía trước
      for (let k = 0; k < 36; k++) dot(head + half - k * 0.05, dy, rx, k < 14 ? 0xffffff : 0x9ad8ff, 1 - (k / 36) ** 2, k < 20 ? 2 : 1);
    }
    // hạt bồ công anh: chùm tơ trắng và cuống nâu
    const s = head + 1;
    const g = Math.sin(s) > 0 ? front : back;
    const x = Math.round(Math.cos(s) * (rx + 6));
    const y = Math.round(dy + Math.sin(s) * rx * 0.28);
    g.fillStyle(0xf4f4f4, 1).fillRect(x - 2, y - 2, 1, 1).fillRect(x, y - 3, 1, 2).fillRect(x + 2, y - 2, 1, 1).fillRect(x - 1, y - 1, 3, 1);
    g.fillStyle(0xc8a070, 1).fillRect(x, y, 1, 3);
  }
}

// ---------- bộ não ----------
/** Tiến tới x rồi đứng lại. */
const advance = (x) => (f, e, time, dt, speed) => {
  if (e.x > x + 10) f.moveTo(e, x, MID_Y, speed);
  else e.setVelocity(0, 0);
};

const BRAINS = {
  mother: {
    move: advance(250),
    moves: [
      // ngoài Sinh tồn gọi thưa và ít hơn: đêm 10 vốn đã là đợt quái đông nhất ván
      { every: () => (isEndless() ? 6500 : 9000), first: 4000, run: (f, e) => summon(f, e, isEndless() ? ['vine', 'vine', 'vine'] : ['vine', 'vine']) },
      { every: () => (GS.s.day >= 10 ? 3500 : 4500), first: 2500, run: (f, e) => burst(f, e, 10) },
    ],
  },

  // Cổ Thụ: lầm lũi tiến tới phá rào rồi phá cửa; vỏ dày đỡ bớt đòn tới khi còn 60% máu
  elder: {
    phases: [0.6],
    start: (e) => { e.taken = 0.6; },
    onPhase: (f, e) => {
      e.taken = 1;
      f.scene.leafFx.explode(30, e.x, e.y);
      Sfx.break();
      toast(f.scene, 'Vỏ CỔ THỤ đã vỡ! Nó nổi điên, đi nhanh hơn và gọi thêm gốc cây.', '#ffcd75');
    },
    move: (f, e, time, dt, speed) => {
      e.fi = f.scene.team.blocks(e, 110);
      const stop = e.fi >= 0 ? FENCE_X + e.def.r + 5 : 110 + e.def.r;
      e.atWall = e.x <= stop + 3;
      if (e.atWall) e.setVelocity(0, 0);
      else f.moveTo(e, stop, OPENINGS.door.ay, speed * (e.phase ? 1.6 : 1));
    },
    moves: [
      { every: 4800, first: 1500, when: (f, e) => e.atWall || f.victimsNear(e, 45).length, run: (f, e) => bigSlam(f, e, e.fi, e.atWall) },
      { every: 7000, first: 3500, when: (f, e) => e.x < W - 20 && !e.atWall, run: (f, e) => {
        const o = e.fi >= 0 ? { x: FENCE_X, y: e.y } : { x: OPENINGS.door.x + 6, y: OPENINGS.door.y };
        const fi = e.fi;
        bruteThrow(f.scene, e, o.x, o.y, () => f.blast(o.x, o.y, 22, e.def.dmg * 0.6 * e.dmgMul, fi >= 0 || o.x < FENCE_X ? SIEGE.log * e.dmgMul : 0));
      } },
      { every: 9000, first: 1000, from: 1, run: (f, e) => summon(f, e, ['brute']) },
    ],
  },

  // Rễ Chúa: đâm gai, gọi rễ con, rồi chui đất trồi lên sau lưng bạn hoặc sát nhà
  queen: {
    phases: [0.5],
    start: (e, now) => { e.diveAt = now + 9000; },
    onPhase: (f) => toast(f.scene, 'RỄ CHÚA nổi giận: chui đất dồn dập và đâm gai nhiều người cùng lúc!', '#ffcd75'),
    move: (f, e, time, dt, speed) => {
      if (time > e.diveAt) { dive(f, e, time); return; }
      if (e.spot) { // đã trồi sát nhà: gặm lỗ thủ
        e.setVelocity(0, 0);
        f.hitOpening(e.spot, e.def.dps * e.dmgMul * dt, e, dt);
      } else advance(300)(f, e, time, dt, speed);
    },
    moves: [
      { every: 3000, first: 2500, run: (f, e) => thornsAt(f, e, e.phase ? 3 : 1) },
      { every: 4500, first: 3000, from: 1, run: (f, e) => burst(f, e, 8) },
    ],
  },

  // Chặng 30 — Nấm Chúa: ném cầu nấm và thả Nấm nổ
  shroom: {
    phases: [0.5],
    onPhase: (f) => toast(f.scene, 'NẤM CHÚA phun bào tử mù mịt và ném dồn dập hơn!', '#ffcd75'),
    move: advance(285),
    moves: [
      { every: 5000, first: 3000, run: (f, e) => bombs(f, e, e.phase ? 5 : 3) },
      { every: 8000, first: 5000, run: (f, e) => summon(f, e, ['puff', 'puff']) },
      { every: 4200, first: 1500, from: 1, run: (f, e) => burst(f, e, 12) },
    ],
  },

  // Chặng 60 — Bão Hoa: bay lượn, bắn xoáy qua rào, hút bạn lại gần
  storm: {
    phases: [0.5],
    start: (e) => { e.flying = true; },
    onPhase: (f) => toast(f.scene, 'BÃO HOA nổi gió xoáy hai nhánh!', '#ffcd75'),
    move: (f, e, time, dt, speed) => {
      f.moveTo(e, e.x > 310 ? 300 : 300 + Math.sin(time / 1700) * 14, MID_Y + Math.sin(time / 1500) * 62, speed * 1.5);
      e.setDepth(9100);
      wind(f, e, time);
      const p = f.scene.player;
      if (time < (e.pullUntil || 0) && !p.dead && p.x > HOUSE_X1 + 8 && p.x < e.x - 26) p.spr.x += 42 * dt;
    },
    moves: [
      { every: 6000, first: 2500, run: (f, e) => spiral(f, e, e.phase ? 2 : 1, true) },
      { every: 8000, first: 4500, run: (f, e) => summon(f, e, e.phase ? ['glider', 'glider', 'glider'] : ['glider', 'glider']) },
      { every: 10000, first: 7000, run: (f, e, time) => {
        e.pullUntil = time + 2200;
        toast(f.scene, 'Gió hút mạnh! Chạy ngược về phía nhà.', '#9ad8ff');
        for (let i = 0; i < 3; i++) {
          const ring = f.scene.add.circle(e.x, e.y, 150).setStrokeStyle(1, 0x9ad8ff, 0.7).setDepth(9000);
          f.scene.tweens.add({ targets: ring, scale: 0.1, alpha: 0.1, delay: i * 600, duration: 900, onComplete: () => ring.destroy() });
        }
      } },
    ],
  },

  // Chặng 90 — Cội Nguồn: ba giai đoạn, mỗi giai đoạn thêm chiêu của một boss trước
  origin: {
    phases: [0.66, 0.33],
    onPhase: (f, e) => {
      f.scene.cameras.main.shake(500, 0.012);
      Sfx.howl();
      burst(f, e, 20);
      toast(f.scene, e.phase === 1 ? 'CỘI NGUỒN trỗi dậy: gai đất và cầu nấm!' : 'CỘI NGUỒN dốc hết sức: bão bào tử và Hoa mẹ!', '#ffcd75');
    },
    move: advance(265),
    moves: [
      { every: 3800, first: 2500, run: (f, e) => burst(f, e, 12) },
      { every: 7000, first: 4000, run: (f, e) => summon(f, e, ['vine', 'vine', 'spitter']) },
      { every: 4200, first: 1500, from: 1, run: (f, e) => thornsAt(f, e, 2) },
      { every: 6000, first: 2500, from: 1, run: (f, e) => bombs(f, e, 3) },
      { every: 7000, first: 1500, from: 2, run: (f, e) => spiral(f, e, 2) },
      { every: 11000, first: 3000, from: 2, run: (f, e) => summon(f, e, ['matron', 'puff']) },
    ],
  },
};

export function startBoss(f, e) {
  const now = f.scene.time.now;
  const b = BRAINS[e.kind];
  e.phase = 0;
  e.cds = b.moves.map((m) => now + m.first);
  b.start?.(e, now);
  f.scene.cameras.main.shake(800, 0.01);
  Sfx.explode();
}

/** Rễ Chúa đang ở dưới đất thì chạy riêng. Trả về true nếu đã xử lý. */
export function bossUnder(f, e, time) {
  if (!e.under) return false;
  underground(f, e, time);
  return true;
}

export function updateBoss(f, e, time, dt, speed) {
  const b = BRAINS[e.kind];
  while (b.phases && e.phase < b.phases.length && e.hp <= e.maxHp * b.phases[e.phase]) {
    e.phase++;
    // chiêu mới mở tính giờ từ lúc đổi giai đoạn
    b.moves.forEach((m, i) => { if (m.from === e.phase) e.cds[i] = time + m.first; });
    // giai đoạn có hình riêng: e_elder2, e_origin2, e_origin3 (cùng cỡ khung để vùng trúng đòn không lệch)
    const tex = `${e.def.tex}${e.phase + 1}`;
    if (f.scene.textures.exists(tex)) e.setTexture(tex);
    b.onPhase?.(f, e);
  }
  b.move(f, e, time, dt, speed);
  if (e.under) return;
  for (let i = 0; i < b.moves.length; i++) {
    const m = b.moves[i];
    if (time <= e.cds[i] || (m.from || 0) > e.phase || (m.when && !m.when(f, e))) continue;
    e.cds[i] = time + (typeof m.every === 'function' ? m.every() : m.every);
    m.run(f, e, time);
    if (time < e.castUntil) return; // đang vận đòn: chiêu khác chờ
  }
  const p = f.scene.player;
  if (!p.dead && dist(e.x, e.y, p.x, p.y) < e.def.r + 8 && time - e.lastHit > 900) {
    e.lastHit = time;
    p.hurt(e.def.dmg * e.dmgMul, { bleed: 0.3 });
  }
}

/** Thanh máu lớn kèm tên boss ở giữa phía trên, có vạch ở ngưỡng đổi giai đoạn. */
export function drawBossBar(scene) {
  const e = scene.enemies.getChildren().find((o) => o.def.boss && o.active && !o.dying);
  if (!scene.bossUi) {
    if (!e) return;
    const g = scene.add.graphics().setDepth(21000);
    scene.bossUi = { g, name: txt(scene, W / 2, 3, '', 8, '#ffb0c8', { resolution: 4 }).setOrigin(0.5, 0).setDepth(21001) };
  }
  const { g, name } = scene.bossUi;
  g.clear();
  name.setText(e ? e.def.name : '');
  if (!e) return;
  const w = 130;
  const x = W / 2 - w / 2;
  g.fillStyle(0x0b0d12, 0.9).fillRect(x - 1, 14, w + 2, 6);
  g.fillStyle(e.taken < 1 ? 0xc8a070 : 0xe07ab0, 1).fillRect(x, 15, w * Math.max(0, e.hp / e.maxHp), 4);
  g.fillStyle(0xffffff, 0.8);
  for (const k of BRAINS[e.kind].phases || []) g.fillRect(x + w * k, 14, 1, 6);
}
