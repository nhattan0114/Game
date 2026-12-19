// Ban đêm: lũ cây quái — lịch tràn tới, chọn mục tiêu, kỹ năng, phá rào, bắn bào tử.
// Nhóm quái (scene.enemies) và scene.damageEnemy() vẫn ở scene vì người chơi, Mực, đồng đội cùng dùng.
import Phaser from 'phaser';
import { GS, OPENING_NAMES } from './GameState.js';
import { Plant, hitPlant, killPlant, rootStrike, sporeTouches } from './Plant.js';
import { nightWaveFor, eliteChance, ELITES, MATRON, MAX_LIVE, PUFF, SIEGE } from '../data/enemies.js';
import { isEndless } from '../data/difficulty.js';
import { tickDots } from './WeaponTraits.js';
import { plantsNear } from './Cores.js';
import { NIGHT_MS, W, LANE_TOP, LANE_BOT, HOUSE_X1, OPENINGS } from '../data/night.js';
import { vineWhip, drawLash, bruteSlam, bruteThrow, puffFuse, WHIP_RANGE } from './Skills.js';
import { WIFE_POS } from './NightFamily.js';
import { FENCE_X, FENCE_GNAW, STEEL_THORN } from './Team.js';
import { wallMul } from './Radio.js';
import { FLOOD_SLOW } from './NightLamps.js';
import { Sfx } from './Sfx.js';
import { fxAcid, fxExplosion, fxThorns } from './PixelFx.js';
import { toast, floatText } from '../ui/Panel.js';

const FRONT = { x: 88, y: 144 };

/** Thời điểm sinh quái: một phần rải đều, phần còn lại dồn thành các đợt tấn công dồn dập. */
function spawnTime(i, wave, day) {
  const n = wave.list.length;
  const surges = wave.surges || 0;
  if (surges && i >= n * 0.5) {
    const k = i % surges;
    const center = NIGHT_MS * (0.25 + 0.5 * (k / Math.max(1, surges - 1)));
    return center + Math.random() * 6000;
  }
  // các đêm đầu ít quái: dồn vào khoảng ngắn hơn để đỡ phải chờ
  return 1500 + Math.random() * NIGHT_MS * Math.min(0.7, 0.3 + 0.1 * day);
}

export class NightEnemies {
  constructor(scene) {
    this.scene = scene;
    const wave = nightWaveFor(GS.s.day);
    this.wave = wave;
    this.queue = wave.list.map((type, i) => ({ type, at: spawnTime(i, wave, GS.s.day) }));
    if (wave.boss) this.queue.push({ type: 'mother', at: NIGHT_MS * 0.3 });
    this.queue.sort((a, b) => a.at - b.at);
  }

  /** Thả những con đã tới giờ xuất hiện. */
  spawnDue() {
    if (this.scene.ending) return;
    for (let i = 0; i < this.queue.length && this.queue[i].at <= this.scene.elapsed;) {
      // sân đã đông: cây thường chờ tới lượt, MẸ CÂY thì cứ tới
      if (this.queue[i].type !== 'mother' && this.crowded()) i++;
      else this.spawn(this.queue.splice(i, 1)[0].type);
    }
  }

  /** Sinh tồn: sân đã đủ quái, chưa thả thêm. */
  crowded() {
    return isEndless() && this.scene.enemies.getChildren().filter((e) => !e.dying).length >= MAX_LIVE;
  }

  /** Sân đang trống và đợt kế còn xa: nên tua nhanh. Giữ lại khoảng nghỉ ngắn sau mỗi đợt. */
  idle(time, live) {
    if (live || !this.queue.length) { this.quietAt = time; return false; }
    this.quietAt ??= time;
    return time - this.quietAt > 2000 && this.queue[0].at - this.scene.elapsed > 700;
  }

  update(time, delta) {
    for (const e of this.scene.enemies.getChildren().slice()) this.updateEnemy(e, time, delta);
  }

  spawn(type) {
    const s = GS.s;
    let y = LANE_TOP + 8 + Math.random() * (LANE_BOT - LANE_TOP - 16);
    const x = type === 'root' ? 170 + Math.random() * 250 : W + 14;
    if (type === 'mother') y = FRONT.y;
    const e = new Plant(this.scene, x, y, type, s.day);
    this.scene.enemies.add(e);
    e.retargetAt = 0;
    e.lastDogHit = 0;
    e.famTimer = 0;
    e.nextBurn = 0;
    if (type !== 'mother' && isEndless() && Math.random() < eliteChance(s.day)) e.makeElite(Phaser.Utils.Array.GetRandom(Object.keys(ELITES)));
    if (type === 'puff') {
      e.burst = () => this.puffBlow(e);
      e.nextSkill = 0;
    }
    if (type === 'glider') this.takeOff(e);
    if (type === 'root') {
      e.emerging = true;
      e.setAlpha(0).setScale(0.3);
      this.scene.dirtFx.explode(10, x, y);
      this.scene.tweens.add({ targets: e, alpha: 1, scale: 1, duration: 700, onComplete: () => { e.emerging = false; } });
    }
    if (type === 'mother') {
      e.nextSummon = this.scene.time.now + 4000;
      e.nextBurst = this.scene.time.now + 2500;
      this.scene.cameras.main.shake(800, 0.01);
      Sfx.explode();
    }
    return e;
  }

  // ---------- quái của Sinh tồn ----------
  /** Nấm nổ: chạm rào, lỗ thủ hoặc người ngoài sân thì châm ngòi. */
  tryPuff(e, time, t, dist, fi) {
    if (time < e.nextSkill) return false;
    const atWall = fi >= 0 ? e.x - FENCE_X < e.def.r + 10 : t.kind === 'open' && dist < 10;
    if (!atWall && !this.victimsNear(e, 22).length) return false;
    puffFuse(this.scene, e, PUFF.r, () => {
      e.primed = true;
      killPlant(this.scene, e); // gọi puffBlow qua e.burst; tự nổ thì không có thưởng
    });
    return true;
  }

  /** Vụ nổ của nấm: trúng rào, lỗ thủ, người và cả quái đứng gần. */
  puffBlow(e) {
    const { scene } = this;
    if (scene.ending) return;
    const { x, y } = e;
    const k = e.primed ? 1 : PUFF.weak;
    Sfx.explode();
    scene.cameras.main.shake(180, 0.006 * k);
    scene.boomFx.explode(8, x, y);
    fxExplosion(scene, x, y);
    scene.flash = { x, y, until: scene.time.now + 200 };
    const siege = PUFF.siege * e.dmgMul * k;
    if (Math.abs(x - FENCE_X) < PUFF.r) scene.team.hitFence(scene.team.segOf(y), siege, true);
    for (const [key, o] of Object.entries(OPENINGS)) {
      if (Phaser.Math.Distance.Between(x, y, o.ax, o.ay) > PUFF.r) continue;
      const alive = scene.openingState(key).hp > 0;
      if (alive) floatText(scene, o.x, o.y - 12, `-${Math.round(siege)}`, '#ef7d57');
      this.hitOpening(key, alive ? siege : siege * 0.35, null, 0);
    }
    for (const v of this.victimsNear({ x, y }, PUFF.r)) v.hurt(e.def.dmg * e.dmgMul * k);
    // nổ lan chậm một nhịp để thấy được phản ứng dây chuyền
    scene.time.delayedCall(90, () => {
      if (scene.ending) return;
      for (const o of plantsNear(scene, x, y, PUFF.r)) scene.damageEnemy(o, PUFF.plants, Math.atan2(o.y - y, o.x - x), 120, 'trap');
    });
  }

  /** Hạt dù cất cánh: bóng dưới đất cho biết nó đang ở trên không. */
  takeOff(e) {
    e.flying = true;
    e.openSway = Math.random() * 6;
    const shadow = e.shadow = this.scene.add.ellipse(e.x, e.y + 16, 10, 4, 0x000000, 0.4).setDepth(3);
    e.once('destroy', () => shadow.destroy());
  }

  /** Bay thẳng tới lỗ thủ, lắc lư theo gió; qua rào một đoạn thì đáp xuống và đánh như quái thường. */
  fly(e, time, tx, ty, speed) {
    this.moveTo(e, tx, ty, speed);
    e.body.velocity.y += Math.sin(time / 350 + e.openSway) * 16;
    e.setDepth(9100);
    if (e.x > FENCE_X - 30) return;
    e.flying = false;
    e.shadow.destroy();
    e.setTexture('e_glider2');
    this.scene.dirtFx.explode(5, e.x, e.y + 5);
  }

  /** Hoa mẹ: đứng phía sau, đều đặn hồi máu cho những con bị thương nặng nhất ở gần. Trả về false khi chỉ còn một mình. */
  tendMatron(e, time, speed) {
    const others = this.scene.enemies.getChildren().filter((o) => !o.dying && !o.emerging && o.kind !== 'matron');
    if (!others.length) return false;
    if (e.x > MATRON.x + 2) this.moveTo(e, MATRON.x, e.y, speed);
    else e.setVelocity(0, 0);
    if (time < e.nextSkill) return true;
    const hurt = plantsNear(this.scene, e.x, e.y, MATRON.range, e)
      .filter((o) => !o.def.boss && o.kind !== 'matron' && o.hp < o.maxHp)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, MATRON.max);
    if (!hurt.length) { e.nextSkill = time + 300; return true; }
    e.nextSkill = time + MATRON.every;
    const g = this.scene.add.graphics().setDepth(9200);
    g.lineStyle(1, 0xa7f070, 0.9);
    for (const o of hurt) {
      o.hp = Math.min(o.maxHp, o.hp + o.maxHp * MATRON.heal);
      g.lineBetween(e.x, e.y - 4, o.x, o.y);
      floatText(this.scene, o.x, o.y - 10, '+', '#a7f070');
    }
    const ring = this.scene.add.circle(e.x, e.y, MATRON.range, 0xa7f070, 0.1).setStrokeStyle(1, 0xa7f070, 0.7).setDepth(3).setScale(0.2);
    this.scene.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 500, onComplete: () => ring.destroy() });
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 400, onComplete: () => g.destroy() });
    return true;
  }

  /** Rễ ngầm đâm gai vào bạn hoặc Mực khi ở gần. Trả về true nếu vừa ra đòn. */
  tryRootStrike(e, time) {
    if (time < e.nextStrike) return false;
    const p = this.scene.player;
    const dp = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);
    let t = null;
    if (!p.dead && dp < (p.x > HOUSE_X1 + 4 ? 62 : 34)) t = { x: p.x, y: p.y + 6 };
    else if (this.scene.dog.targetable() && Phaser.Math.Distance.Between(e.x, e.y, this.scene.dog.x, this.scene.dog.y) < 62) t = { x: this.scene.dog.x, y: this.scene.dog.y + 6 };
    const b = this.scene.team.exposed() ? this.scene.team.bSpr : null;
    if (!t && b && Phaser.Math.Distance.Between(e.x, e.y, b.x, b.y) < 62) t = { x: b.x, y: b.y + 6 };
    if (!t) return false;
    const hit = (inArea) => {
      const dmg = e.def.dmg * 1.3 * e.dmgMul;
      if (inArea(p.x, p.y + 6)) p.hurt(dmg, { bleed: 0.15 });
      if (this.scene.dog.targetable() && inArea(this.scene.dog.x, this.scene.dog.y + 6)) this.scene.dog.hurt(dmg * 0.7);
      if (b && inArea(b.x, b.y + 6)) this.scene.team.hurtBuilder(dmg * 0.7);
    };
    rootStrike(this.scene, e, t.x, t.y, hit);
    // bậc 2: gai thứ hai mọc ở chỗ bạn vừa chạy tới
    if (e.tier >= 2) {
      this.scene.time.delayedCall(620, () => {
        if (e.active && !e.dying && !this.scene.ending && !p.dead && Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < 80) rootStrike(this.scene, e, p.x, p.y + 6, hit);
      });
    }
    return true;
  }

  /** Những ai đang ở ngoài sân mà quái với tới được, gần nhất đứng đầu. */
  victimsNear(e, range) {
    const p = this.scene.player;
    const out = [];
    const put = (o, hurt) => {
      const d = Phaser.Math.Distance.Between(e.x, e.y, o.x, o.y);
      if (d < range) out.push({ o, d, hurt });
    };
    if (!p.dead && p.x > HOUSE_X1 + 4) put(p, (dmg, opts) => p.hurt(dmg, opts));
    if (this.scene.dog.targetable()) put(this.scene.dog.spr, (dmg) => this.scene.dog.hurt(dmg * 0.7));
    if (this.scene.team.exposed()) put(this.scene.team.bSpr, (dmg) => this.scene.team.hurtBuilder(dmg * 0.7));
    for (const g of this.scene.guards.standing()) put(g, (dmg) => this.scene.guards.hurt(g, dmg * 0.7));
    return out.sort((a, b) => a.d - b.d);
  }

  /** Dây leo bò: quất roi (với qua được hàng rào). */
  tryWhip(e, time) {
    if (e.tier < 1 || time < e.nextSkill) return false;
    const v = this.victimsNear(e, WHIP_RANGE)[0];
    if (!v) return false;
    vineWhip(this.scene, e, () => (v.o.active === false ? null : { x: v.o.x, y: v.o.y + 2 }), (inTip, i) => {
      if (!inTip(v.o.x, v.o.y + 2)) return;
      v.hurt(e.def.dmg * 0.5 * e.dmgMul, { light: true });
      if (i > 0 && v.o === this.scene.player) {
        this.scene.player.slowUntil = this.scene.time.now + 700;
        floatText(this.scene, v.o.x, v.o.y - 12, 'bị quấn chân!', '#f08ab8');
      }
    });
    return true;
  }

  /** Gốc cây khổng lồ: đập đất khi sát công trình / sát người; bậc 2 ném khúc gỗ từ xa. */
  tryBrute(e, time, t, dist, fi) {
    if (e.tier < 1) return false;
    const siege = (amount) => {
      const dmg = amount * e.dmgMul;
      if (fi >= 0) this.scene.team.hitFence(fi, dmg, true);
      else if (t.kind === 'open') {
        const alive = this.scene.openingState(t.key).hp > 0;
        if (alive) floatText(this.scene, OPENINGS[t.key].x, OPENINGS[t.key].y - 12, `-${Math.round(dmg)}`, '#ef7d57');
        this.hitOpening(t.key, alive ? dmg : dmg * 0.35, null, 0); // rào đã vỡ: đập thẳng vào nhà, nhẹ hơn
      }
    };
    const atWall = fi >= 0 ? e.x - FENCE_X < 20 : t.kind === 'open' && dist < 14;
    if (time > e.nextSkill && (atWall || this.victimsNear(e, 30).length)) {
      bruteSlam(this.scene, e, (inArea) => {
        if (atWall) siege(SIEGE.slam);
        for (const v of this.victimsNear(e, 60)) if (inArea(v.o.x, v.o.y + 5)) v.hurt(e.def.dmg * 0.9 * e.dmgMul, { bleed: 0.2 });
      });
      return true;
    }
    if (e.tier >= 2 && time > e.nextThrow && e.x < W - 12 && (fi >= 0 || t.kind === 'open')) {
      const tx = fi >= 0 ? FENCE_X : OPENINGS[t.key].x + 6;
      const ty = fi >= 0 ? e.y : OPENINGS[t.key].y;
      const d = Phaser.Math.Distance.Between(e.x, e.y, tx, ty);
      if (d > 50 && d < 190) {
        bruteThrow(this.scene, e, tx, ty, (inArea) => {
          siege(SIEGE.log);
          for (const v of this.victimsNear({ x: tx, y: ty }, 20)) if (inArea(v.o.x, v.o.y + 3)) v.hurt(e.def.dmg * 0.6 * e.dmgMul);
        });
        return true;
      }
    }
    return false;
  }

  /** Bị hàng rào chắn: áp sát rồi cắn phá. */
  attackFence(e, fi, dtSec, speed, time) {
    const x = FENCE_X + e.def.r + 4;
    if (e.x > x + 1.5) { this.moveTo(e, x, e.y, speed); return; }
    e.setVelocity(0, 0).setFlipX(true);
    this.scene.team.hitFence(fi, e.def.dps * e.dmgMul * dtSec * FENCE_GNAW);
    if (time > (e.nextGnaw || 0)) {
      e.nextGnaw = time + 1500;
      if (e.kind === 'root') { fxThorns(this.scene, FENCE_X + 4, e.y + 8, -1); Sfx.roots(); }
      else if (e.kind === 'vine' && e.tier >= 1) { drawLash(this.scene, e, Math.PI, 12); Sfx.whip(); }
      this.scene.dirtFx.explode(2, FENCE_X + 3, e.y + 4);
      if (this.scene.team.segs[fi].lvl === 2) this.scene.damageEnemy(e, STEEL_THORN, 0, 0, 'trap'); // gai thép đâm lại
    }
  }

  // ---------- AI ----------
  pickTarget(e) {
    const p = this.scene.player;
    const def = e.def;
    // chỉ đuổi người chơi khi bạn ra ngoài sân (trong nhà thì chúng đập rào)
    if (!p.dead && p.x > HOUSE_X1 + 4) {
      const dp = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);
      if (dp < def.aggro * (e.moon ? 1.6 : 1)) return { kind: 'player' };
    }
    if (this.scene.dog.targetable() && Phaser.Math.Distance.Between(e.x, e.y, this.scene.dog.x, this.scene.dog.y) < 36) return { kind: 'dog' };
    if (e.kind !== 'spitter' && !e.outside && this.scene.team.exposed() && Phaser.Math.Distance.Between(e.x, e.y, this.scene.team.bSpr.x, this.scene.team.bSpr.y) < 40) return { kind: 'builder' };
    // hoa nhả độc ghét kẻ bắn tỉa: hay nhắm thẳng vào cửa sổ chỗ vợ đứng
    if (e.kind === 'spitter') {
      if (e.huntWife == null) e.huntWife = Math.random() < 0.45;
      if (e.huntWife && !GS.s.family.wife.down) return { kind: 'wife' };
    }
    if (!e.openKey) {
      // chọn lỗ thủ gần theo chiều dọc, có chút ngẫu nhiên để quái dàn ra
      let best = null;
      let bc = Infinity;
      for (const [k, o] of Object.entries(OPENINGS)) {
        const c = Math.abs(e.y - o.y) + Math.random() * 70;
        if (c < bc) { bc = c; best = k; }
      }
      e.openKey = best;
    }
    return { kind: 'open', key: e.openKey };
  }

  moveTo(e, x, y, speed) {
    const a = Math.atan2(y - e.y, x - e.x);
    e.setVelocity(Math.cos(a) * speed, Math.sin(a) * speed);
    e.setFlipX(Math.cos(a) < 0);
  }

  shootSpore(e, tx, ty, openKey = null, atWife = false) {
    const a = Math.atan2(ty - e.y, tx - e.x);
    const sp = this.scene.spores.create(e.x, e.y - 4, 'b_spore');
    sp.setDepth(9000);
    sp.body.setCircle(3);
    sp.setVelocity(Math.cos(a) * 95, Math.sin(a) * 95);
    sp.dmg = 5 * e.dmgMul;
    sp.dieAt = this.scene.time.now + 2600;
    sp.openKey = openKey;
    sp.atWife = atWife;
    sp.beyondFence = e.x > FENCE_X; // bắn từ ngoài rào vào thì đoạn rào còn đứng sẽ đỡ
    return sp;
  }

  hitOpening(k, amount, e, dtSec) {
    const s = GS.s;
    const st = this.scene.openingState(k);
    // tường gia cố đỡ bớt cho cả rào ở 3 lỗ thủ lẫn độ bền nhà
    this.scene.wallSaved += amount * (1 - wallMul()) * (st.hp > 0 ? 1 : 0.25);
    if (st.hp > 0) {
      amount = this.scene.family.brace(amount * wallMul());
      st.hp = Math.max(0, st.hp - amount);
      if (st.hp <= 0) {
        Sfx.break();
        this.scene.cameras.main.shake(200, 0.008);
        toast(this.scene, `${OPENING_NAMES[k]} đã bị phá! Cây quái đang tràn vào nhà!`, '#ff6070');
        this.scene.refreshBarricades();
      }
      return;
    }
    // rào đã vỡ: phá nhà, tấn công gia đình
    s.house.integrity = Math.max(0, s.house.integrity - amount * 0.25 * wallMul());
    if (e && dtSec) {
      e.famTimer += dtSec;
      if (e.famTimer > 3) {
        e.famTimer = 0;
        const fam = s.family;
        const victims = [fam.wife, fam.child, this.scene.team.n].filter((m) => m && !m.down && !(m === fam.child && fam.child.role === 'hide'));
        if (victims.length) this.scene.family.hurt(Phaser.Utils.Array.GetRandom(victims), 7 * e.dmgMul);
      }
    }
    if (s.house.integrity <= 0) this.scene.houseFallen();
  }

  updateEnemy(e, time, dt) {
    const s = GS.s;
    if (e.dying || e.emerging) { if (e.emerging) e.setVelocity(0, 0); return; }
    e.setDepth(e.y);
    const def = e.def;
    const dtSec = dt / 1000;
    // cháy
    tickDots(e, time, (dmg, src) => {
      if (src === 'fire') this.scene.boomFx.explode(1, e.x, e.y - 4);
      if (hitPlant(this.scene, e, dmg, 0, 0, src)) this.scene.enemyKilled(e);
    });
    if (e.dying) return;
    if (e.elite) e.updateElite(time, dtSec);
    if (e.flying) e.shadow.setPosition(e.x, e.y + 16);
    if (time < e.stunUntil) return;
    if (time < e.castUntil) { e.setVelocity(0, 0); return; }
    if (e.kind === 'root' && this.tryRootStrike(e, time)) return;

    let speed = def.speed * e.speedMul(time);
    if (this.scene.family.inLamp(e)) speed *= 0.6;
    if (this.scene.lamps.covers(e)) speed *= FLOOD_SLOW;

    // boss
    if (def.boss) {
      if (e.x > 260) this.moveTo(e, 250, FRONT.y, speed);
      else e.setVelocity(0, 0);
      if (time > e.nextSummon) {
        e.nextSummon = time + 6500;
        for (let i = 0; i < 3 && !this.crowded(); i++) {
          const v = this.spawn('vine');
          v.setPosition(e.x + (Math.random() - 0.5) * 50, e.y + (Math.random() - 0.5) * 50);
        }
      }
      if (time > e.nextBurst) {
        e.nextBurst = time + (s.day >= 10 ? 3500 : 4500);
        const base = Math.random() * Math.PI;
        for (let i = 0; i < 10; i++) {
          const a = base + (i / 10) * Math.PI * 2;
          this.shootSpore(e, e.x + Math.cos(a) * 100, e.y + Math.sin(a) * 100);
        }
      }
      if (!this.scene.player.dead && Phaser.Math.Distance.Between(e.x, e.y, this.scene.player.x, this.scene.player.y) < def.r + 8 && time - e.lastHit > 900) {
        e.lastHit = time;
        this.scene.player.hurt(def.dmg * e.dmgMul, { bleed: 0.3 });
      }
      return;
    }

    if (e.kind === 'matron' && this.tendMatron(e, time, speed)) return;

    if (time > e.retargetAt) {
      e.retargetAt = time + 400;
      e.target = this.pickTarget(e);
    }
    const t = e.target;
    let tx;
    let ty;
    if (t.kind === 'player') { tx = this.scene.player.x; ty = this.scene.player.y; }
    else if (t.kind === 'dog') { tx = this.scene.dog.x; ty = this.scene.dog.y; }
    else if (t.kind === 'builder') { tx = this.scene.team.bSpr.x; ty = this.scene.team.bSpr.y; }
    else if (t.kind === 'wife') { tx = WIFE_POS.x; ty = WIFE_POS.y; }
    else { tx = OPENINGS[t.key].ax; ty = OPENINGS[t.key].ay; }
    const dist = Phaser.Math.Distance.Between(e.x, e.y, tx, ty);

    if (e.flying) { this.fly(e, time, tx, ty, speed); return; }

    const fi = this.scene.team.blocks(e, tx); // đoạn hàng rào đang chắn đường (-1: không có)

    // trăng rằm: lấy đà lao tới vồ
    if (e.moon && e.kind !== 'spitter' && dist > 24 && dist < 130 && time > (e.nextDash ?? 0)) {
      if (e.nextDash != null) e.dashUntil = time + 360;
      e.nextDash = time + 2600 + Math.random() * 2200;
    }

    // hoa nhả độc: đứng từ xa bắn bào tử
    const atFence = fi >= 0 && dist >= def.range;
    if (e.kind === 'spitter' && (dist < def.range || (atFence && e.x - FENCE_X < 70))) {
      e.setVelocity(0, 0);
      if (time - e.lastShot > def.shootRate) {
        e.lastShot = time;
        this.scene.tweens.add({ targets: e, scaleY: 1.3, duration: 120, yoyo: true });
        const gx = atFence ? FENCE_X : tx;
        const gy = atFence ? e.y : ty;
        // bậc kỹ năng 1: cứ hai phát lại có một chùm ba bào tử
        if (e.tier >= 1 && e.shots++ % 2) {
          const a = Math.atan2(gy - e.y, gx - e.x);
          for (const o of [-0.32, 0.32]) this.shootSpore(e, e.x + Math.cos(a + o) * 100, e.y + Math.sin(a + o) * 100);
        }
        if (atFence) this.shootSpore(e, gx, gy);
        else if (t.kind === 'open') this.shootSpore(e, OPENINGS[t.key].x, OPENINGS[t.key].y, t.key);
        else if (t.kind === 'wife') this.shootSpore(e, OPENINGS.top.x, OPENINGS.top.y, 'top', true); // vợ đứng sau cửa sổ trên
        else this.shootSpore(e, tx, ty);
      }
      return;
    }
    if (e.kind === 'vine' && this.tryWhip(e, time)) return;
    if (e.kind === 'brute' && this.tryBrute(e, time, t, dist, fi)) return;
    if (e.kind === 'puff' && this.tryPuff(e, time, t, dist, fi)) return;

    if (fi >= 0) this.attackFence(e, fi, dtSec, speed, time);
    else if (t.kind === 'wife') { this.moveTo(e, tx, ty, speed); return; }
    else if (t.kind === 'open') {
      if (dist < 6) {
        e.setVelocity(0, 0);
        this.hitOpening(t.key, def.dps * e.dmgMul * dtSec, e, dtSec);
        // rễ ngầm phá rào bằng gai trồi từ dưới đất
        if (e.kind === 'root' && time > (e.nextGnaw || 0)) {
          e.nextGnaw = time + 1500;
          fxThorns(this.scene, tx - 12, ty + 8, -1);
          this.scene.dirtFx.explode(5, tx - 10, ty + 8);
          Sfx.roots();
        } else if (e.kind === 'vine' && e.tier >= 1 && time > (e.nextGnaw || 0)) {
          e.nextGnaw = time + 1500;
          drawLash(this.scene, e, Math.PI, 18);
          Sfx.whip();
        }
      } else {
        const wp = this.scene.waypoint(e, tx, ty);
        this.moveTo(e, wp.x, wp.y, speed);
      }
    } else {
      this.moveTo(e, tx, ty, speed);
    }

    // cắn người chơi khi chạm — kể cả khi bạn đứng chắn ngay sau cửa đang bị phá
    const p = this.scene.player;
    const touching = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y + 3) < def.r + 9;
    const atDoor = t.kind === 'open' && dist < 8 && Phaser.Math.Distance.Between(p.x, p.y, OPENINGS[t.key].x, OPENINGS[t.key].y) < 20;
    if (!def.noBite && !p.dead && (touching || atDoor) && time - e.lastHit > 850) {
      e.lastHit = time;
      this.scene.player.hurt(def.dmg * e.dmgMul, { bleed: e.kind === 'brute' ? 0.35 : 0.06 });
    }
    // cắn chó
    if (!def.noBite && this.scene.dog.targetable() && Phaser.Math.Distance.Between(e.x, e.y, this.scene.dog.x, this.scene.dog.y) < def.r + 8 && time - e.lastDogHit > 900) {
      e.lastDogHit = time;
      this.scene.dog.hurt(def.dmg * e.dmgMul * 0.7);
      // vòng cổ gai: kẻ nào ngoạm Mực thì tự bị đâm
      if (s.dogGear.collar) this.scene.damageEnemy(e, 5, Math.atan2(e.y - this.scene.dog.y, e.x - this.scene.dog.x), 30, 'ally', 'dog');
    }
  }

  /**
   * Bào tử vỡ ở vật đầu tiên nó chạm: người/chó ngoài sân → đoạn hàng rào còn đứng → mặt tiền nhà.
   * Lỗ thủ còn rào thì rào đỡ; rào đã vỡ thì bào tử bay lọt vào trong.
   */
  updateSpores(time) {
    for (const sp of this.scene.spores.getChildren().slice()) {
      if (time > sp.dieAt) { sp.destroy(); continue; }
      if (!this.sporeHits(sp)) continue;
      fxAcid(this.scene, sp.x, sp.y);
      sp.destroy();
    }
  }

  /** Xử lý va chạm của một bào tử ở vị trí hiện tại. Trả về true nếu nó vỡ. */
  sporeHits(sp) {
    const { scene } = this;
    const near = (o, r) => Math.hypot(sp.x - o.x, sp.y - o.y) < r;
    // hàng rào đứng trước mọi thứ phía sau nó
    if (sp.beyondFence && sp.x < FENCE_X + 6) {
      const i = scene.team.segOf(sp.y);
      if (scene.team.alive(i)) { scene.team.hitFence(i, 6 * sp.dmg / 5); return true; }
      sp.beyondFence = false;
    }
    if (!scene.player.dead && sporeTouches(sp, scene.player)) { scene.player.hurt(sp.dmg, { sick: 0.25 }); return true; }
    if (scene.dog.targetable() && near(scene.dog, 8)) { scene.dog.hurt(sp.dmg * 0.7); return true; }
    if (scene.team.exposed() && near(scene.team.bSpr, 8)) { scene.team.hurtBuilder(sp.dmg * 0.7); return true; }
    for (const g of scene.guards.standing()) if (near(g, 8)) { scene.guards.hurt(g, sp.dmg * 0.7); return true; }
    // mặt tiền nhà
    if (!sp.inside && sp.x < HOUSE_X1 + 2) {
      const k = Object.keys(OPENINGS).find((q) => Math.abs(sp.y - OPENINGS[q].y) < (q === sp.openKey ? 26 : 17));
      if (!k) return true; // trúng tường: vỡ, không hại gì
      if (scene.openingState(k).hp > 0) { this.hitOpening(k, 6 * sp.dmg / 5, null, 0); return true; }
      sp.inside = k;
      const w = GS.s.family.wife;
      if (sp.atWife && !w.down) scene.physics.moveTo(sp, WIFE_POS.x, WIFE_POS.y, 95);
    }
    if (!sp.inside) return false;
    const w = GS.s.family.wife;
    if (!w.down && near(WIFE_POS, 9)) { scene.family.hurt(w, sp.dmg * 1.2); return true; }
    if (sp.x < 60) { this.hitOpening(sp.inside, 6 * sp.dmg / 5, null, 0); return true; }
    return false;
  }
}
