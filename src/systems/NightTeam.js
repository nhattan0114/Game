// Ban đêm: thợ xây giữ hàng rào ngoài sân, y tá chăm người bị thương trong nhà.
import Phaser from 'phaser';
import { GS, OPENING_MAX } from './GameState.js';
import { careMul } from '../data/enemies.js';
import { mate, hasMate, fences, FENCE_X, FENCE_MAX, FENCE_NAMES, builderRepair, builderDmg, nurseHeal, nurseEvery } from './Team.js';
import { repairAmount } from './Perks.js';
import { sturdyMul } from './Growth.js';
import { isEndless } from '../data/difficulty.js';
import { workMul, healTakenMul } from './Condition.js';
import { Sfx } from './Sfx.js';
import { fxCollect, fxMeleeHit } from './PixelFx.js';
import { toast, floatText } from '../ui/Panel.js';

export const SEG_Y = [72, 136, 200];
const SEG_H = 64;
const DOOR = { x: 104, y: 144 };
const REST = { x: 26, y: 180 }; // chỗ thợ xây nằm nghỉ trong nhà
const NURSE = { x: 32, y: 126 };
const POST_X = FENCE_X - 17; // chỗ thợ xây đứng, ngay sau rào
const WOOD_WORTH = 120; // 1 gỗ sửa được bấy nhiêu độ bền
const NAIL_PATCH = { nails: 3, worth: 45 }; // hết gỗ: đóng tạm bằng đinh
const DOOR_WEAK = 0.5; // ngoài Sinh tồn: cửa còn dưới mức này được xét ngang với rào
const DOOR_URGENT = 0.3; // sắp vỡ: làm trước cả việc dựng lại rào đổ
const CHASE = 75; // quái lọt vào trong rào gần hơn khoảng này thì bỏ việc ra đánh
const NURSE_NEAR = 135; // trong nhà và sát hiên: hồi đủ
const NURSE_FAR = FENCE_X; // tới tận hàng rào: cô Lan ném băng ra, hồi 60%
const FAR_HEAL = 0.6;
const dist = Phaser.Math.Distance.Between;

export class NightTeam {
  constructor(scene, openings) {
    this.scene = scene;
    this.openings = openings;
    this.segs = fences();
    this.credit = 0;
    this.rescued = false;
    this.g = scene.add.graphics().setDepth(19002);
    this.imgs = SEG_Y.map((y) => scene.add.image(FENCE_X, y, 'fence_w').setDepth(4));
    this.refresh();
    if (hasMate('builder')) {
      this.b = mate('builder');
      const at = this.b.down ? REST : { x: POST_X, y: 144 };
      this.bSpr = scene.add.sprite(at.x, at.y, 'builder_0');
      this.hammer = scene.add.image(at.x, at.y, 'w_hammer').setOrigin(0.15, 0.5);
      this.bState = this.b.down ? 'down' : 'work'; // 'work' ngoài sân | 'rest' vào nhà băng bó | 'down' gục
      this.nextWork = 0;
      this.nextHit = 0;
      this.build = 0;
    }
    if (hasMate('nurse')) {
      this.n = mate('nurse');
      this.nSpr = scene.add.sprite(NURSE.x, NURSE.y, 'nurse_0').setDepth(NURSE.y);
      this.nextHeal = scene.time.now + 2000;
      this.reviveAt = 0;
    }
    this.look();
  }

  // ---------- hàng rào ----------
  segOf(y) { return Phaser.Math.Clamp(Math.floor((y - 40) / SEG_H), 0, 2); }

  alive(i) { return this.segs[i].lvl > 0 && this.segs[i].hp > 0; }

  /** Đoạn rào đang chắn quái `e` khi nó muốn đi tới hoành độ tx (-1: không bị chắn). */
  blocks(e, tx) {
    if (!e.outside || tx > FENCE_X) return -1;
    const i = this.segOf(e.y);
    return this.alive(i) ? i : -1;
  }

  /** Giữ quái ở ngoài rào kể cả khi bị xô đẩy hay lấy đà lao tới. */
  hold(e) {
    if (e.flying || e.kind === 'queen') { e.outside = false; return; } // đang bay hoặc chui đất: rào không chắn được
    if (e.outside == null) e.outside = e.x > FENCE_X;
    if (e.x < FENCE_X - 4) e.outside = false;
    else if (e.x > FENCE_X + 30) e.outside = true;
    const edge = FENCE_X + e.def.r + 3;
    if (e.outside && e.x < edge && this.alive(this.segOf(e.y))) e.x = edge;
  }

  hitFence(i, amount, big = false) {
    if (!this.alive(i)) return;
    amount *= sturdyMul();
    const f = this.segs[i];
    f.hp = Math.max(0, f.hp - amount);
    if (big) {
      const img = this.imgs[i];
      this.scene.tweens.add({ targets: img, x: FENCE_X - 3, duration: 50, yoyo: true, repeat: 1, onComplete: () => img.setX(FENCE_X) });
      floatText(this.scene, FENCE_X, SEG_Y[i] - 14, `-${Math.round(amount)}`, '#ef7d57');
    }
    if (f.hp <= 0) {
      Sfx.break();
      this.scene.dirtFx.explode(14, FENCE_X, SEG_Y[i]);
      toast(this.scene, `Hàng rào (${FENCE_NAMES[i].toLowerCase()}) đã bị phá!`, '#ff6070');
    }
    this.refresh();
  }

  refresh() {
    this.segs.forEach((f, i) => {
      const img = this.imgs[i];
      img.setVisible(f.lvl > 0);
      if (!f.lvl) return;
      const k = `fence_${f.lvl === 2 ? 's' : 'w'}${f.hp < FENCE_MAX[f.lvl] * 0.5 ? '_d' : ''}`;
      img.setTexture(f.hp <= 0 ? 'fence_x' : k);
    });
  }

  /** Đoạn rào hỏng mà bạn đang đứng sát (phím F), -1 nếu không có. */
  nearFence(p) {
    if (Math.abs(p.x - FENCE_X) > 30) return -1;
    const i = this.segOf(p.y);
    return this.alive(i) && this.segs[i].hp < FENCE_MAX[this.segs[i].lvl] ? i : -1;
  }

  repairByPlayer(i) {
    const f = this.segs[i];
    const amt = repairAmount();
    f.hp = Math.min(FENCE_MAX[f.lvl], f.hp + amt);
    floatText(this.scene, FENCE_X, SEG_Y[i] - 14, `+${amt}`, '#c8a070');
    this.refresh();
  }

  // ---------- thợ xây ----------
  /** Thợ xây có đang ở ngoài sân để quái nhắm tới không. */
  exposed() { return !!this.b && this.bState === 'work'; }

  hurtBuilder(dmg) {
    if (!this.exposed()) return;
    const m = this.b;
    m.hp = Math.max(0, m.hp - dmg);
    this.bSpr.setTintFill(0xff4444);
    this.scene.time.delayedCall(90, () => this.look());
    floatText(this.scene, this.bSpr.x, this.bSpr.y - 10, `-${Math.round(dmg)}`, '#ff6070');
    if (m.hp <= 0 && this.scene.family.standFirm(m, m.name, this.bSpr.x, this.bSpr.y)) return;
    if (m.hp <= 0) {
      m.down = true;
      this.bState = 'down';
      toast(this.scene, `${m.name} bị thương nặng, được dìu vào nhà!`, '#ff6070');
      this.scene.tweens.chain({ targets: this.bSpr, tweens: [{ ...DOOR, duration: 900 }, { ...REST, duration: 800 }] });
    } else if (m.hp < m.maxHp * 0.3) {
      this.bState = 'rest';
      toast(this.scene, `${m.name} lui vào nhà băng bó.`, '#ffcd75');
    }
  }

  look() {
    if (this.b) {
      this.bSpr.setTint(this.b.down ? 0x666666 : 0xffffff).setAngle(this.b.down ? 90 : 0);
      this.hammer.setVisible(!this.b.down);
      if (this.b.down) this.bSpr.anims.stop();
    }
    if (this.n) this.nSpr.setTint(this.n.down ? 0x666666 : 0xffffff).setAngle(this.n.down ? 90 : 0);
  }

  /** Đi bộ tới (x, y); ra vào nhà thì qua cửa chính. Trả về true khi đã tới. */
  walk(x, y, dt) {
    const s = this.bSpr;
    const crossing = (s.x < 96) !== (x < 96);
    let to = { x, y };
    if (crossing) to = Math.abs(s.y - DOOR.y) > 3 ? { x: s.x < 96 ? 78 : DOOR.x, y: DOOR.y } : { x, y: DOOR.y };
    const d = dist(s.x, s.y, to.x, to.y);
    if (d < 1.5 && !crossing) { s.anims.stop(); s.setTexture('builder_0'); return true; }
    const step = Math.min(d, (58 * dt) / 1000);
    s.x += ((to.x - s.x) / (d || 1)) * step;
    s.y += ((to.y - s.y) / (d || 1)) * step;
    if (Math.abs(to.x - s.x) > 1) s.setFlipX(to.x < s.x);
    s.anims.play('builder_walk', true);
    return false;
  }

  updateBuilder(time, dt) {
    if (!this.b) return;
    const s = this.bSpr;
    const m = this.b;
    s.setDepth(s.y);
    const left = s.flipX;
    const k = Math.min(1, (time - (this.swingAt ?? -1e9)) / 220);
    const rot = -0.9 + (k < 1 ? Math.sin(k * Math.PI) * 1.9 : 0);
    this.hammer.setPosition(s.x + (left ? -4 : 4), s.y + 3).setRotation(left ? Math.PI - rot : rot).setFlipY(left).setDepth(s.y + 0.5);
    if (this.bState === 'down') return;
    if (this.bState === 'rest') {
      if (this.walk(REST.x, REST.y, dt)) {
        m.hp = Math.min(m.maxHp, m.hp + (3 * careMul(GS.s.day) * dt) / 1000);
        if (m.hp >= m.maxHp * 0.75) { this.bState = 'work'; toast(this.scene, `${m.name} trở lại giữ rào!`, '#a7f070'); }
      }
      return;
    }
    const scene = this.scene;
    // quật búa quái áp sát (kể cả qua khe rào); quái đã lọt vào trong thì dừng việc để đánh
    const foe = s.x > 96 ? scene.nearestEnemyTo(s.x, s.y, 30) : null;
    if (foe) {
      if (time > this.nextHit) {
        this.nextHit = time + 1000;
        this.swingAt = time;
        s.setFlipX(foe.x < s.x);
        const a = Math.atan2(foe.y - s.y, foe.x - s.x);
        fxMeleeHit(scene, foe.x, foe.y, a);
        Sfx.clang();
        scene.damageEnemy(foe, builderDmg(m.lvl) * workMul(m), a, 70, 'ally');
      }
      if (!foe.outside) { s.anims.stop(); return; }
    }
    const prey = this.pickPrey();
    const urgent = prey && !prey.outside && dist(s.x, s.y, prey.x, prey.y) < CHASE;
    const job = urgent ? null : this.pickJob();
    if (!job) {
      this.build = 0;
      if (prey) this.chase(prey, foe, dt);
      else this.walk(POST_X, 144, dt);
      return;
    }
    if (job.key !== this.jobKey) { this.jobKey = job.key; this.build = 0; }
    if (!this.walk(job.x, job.y, dt)) return;
    if (!foe) s.setFlipX(!!job.left);
    if (time < this.nextWork) return;
    this.nextWork = time + 900;
    job.run();
  }

  /** Quái gần nhất mà búa với tới được: đã lọt vào trong rào, hoặc đang áp sát hàng rào. Không lao vào Mẹ Cây. */
  pickPrey() {
    const s = this.bSpr;
    return this.scene.nearestEnemyTo(s.x, s.y, 400, (e) => {
      if (e.def.boss || e.x < 96) return false;
      const walled = e.x > FENCE_X && this.alive(this.segOf(e.y));
      return e.x < FENCE_X + (walled ? e.def.r + 6 : 45);
    });
  }

  /** Áp sát con mồi để quật búa; rào còn đứng thì đánh qua khe rào chứ không vượt ra ngoài. */
  chase(e, foe, dt) {
    const side = e.x < this.bSpr.x ? 1 : -1;
    let x = e.x + side * (e.def.r + 10);
    if (e.x > FENCE_X && this.alive(this.segOf(e.y))) x = POST_X;
    if (foe === e) { this.bSpr.anims.stop(); return; } // đã trong tầm búa
    this.walk(Math.max(104, x), e.y, dt);
  }

  /** Việc cần làm nhất: dựng lại đoạn rào đã đổ → sửa đoạn rào yếu nhất → vá lỗ thủ của nhà.
   * Ngoài Sinh tồn: cửa yếu được xét chung với rào, cửa sắp vỡ thì làm trước. */
  pickJob() {
    const inv = GS.s.inv;
    const scene = this.scene;
    const amt = Math.round(builderRepair(this.b.lvl) * workMul(this.b));
    const canRepair = this.credit > 0 || inv.wood > 0 || inv.nails >= NAIL_PATCH.nails;
    const jobs = [];
    this.segs.forEach((f, i) => {
      if (!f.lvl) return;
      const at = { key: `f${i}`, x: POST_X, y: SEG_Y[i] + 6 };
      if (f.hp <= 0) {
        const steel = f.lvl === 2 && inv.metal >= 2;
        if (steel || inv.wood >= 2) jobs.push({ ...at, score: -1, run: () => this.rebuild(f, i, steel) });
        return;
      }
      const score = f.hp / FENCE_MAX[f.lvl];
      if (score > 0.93 || !canRepair) return;
      jobs.push({ ...at, score, run: () => {
        if (!this.payRepair(amt)) return;
        f.hp = Math.min(FENCE_MAX[f.lvl], f.hp + amt);
        floatText(scene, FENCE_X, at.y - 14, `+${amt}`, '#c8a070');
        this.refresh();
      } });
    });
    const doorMax = jobs.length ? (isEndless() ? -1 : DOOR_WEAK) : 0.75;
    if (canRepair) {
      for (const [key, o] of Object.entries(this.openings)) {
        const st = scene.openingState(key);
        const score = st.hp / OPENING_MAX[st.lvl];
        if (score > doorMax) continue;
        jobs.push({ key, score: !isEndless() && score < DOOR_URGENT ? score - 2 : score, x: o.ax + 4, y: o.ay, left: true, run: () => {
          if (!this.payRepair(amt)) return;
          st.hp = Math.min(OPENING_MAX[st.lvl], st.hp + amt);
          floatText(scene, o.x, o.y - 8, `+${amt}`, '#c8a070');
          scene.refreshBarricades();
        } });
      }
    }
    return jobs.sort((a, b) => a.score - b.score)[0];
  }

  /** Dựng lại đoạn rào đã đổ: 5 nhịp búa, tốn 2 sắt (rào thép) hoặc 2 gỗ (cọc gỗ). */
  rebuild(f, i, steel) {
    const inv = GS.s.inv;
    this.swingAt = this.scene.time.now;
    Sfx.repair();
    this.scene.dirtFx.explode(3, FENCE_X, SEG_Y[i]);
    if (++this.build < 5) return;
    this.build = 0;
    if (steel) inv.metal -= 2;
    else { inv.wood -= 2; f.lvl = 1; }
    f.hp = FENCE_MAX[f.lvl] * 0.6;
    this.refresh();
    toast(this.scene, `${this.b.name} đã dựng lại hàng rào (${FENCE_NAMES[i].toLowerCase()})!`, '#a7f070');
  }

  payRepair(amt) {
    if (this.credit <= 0) {
      const inv = GS.s.inv;
      if (inv.wood > 0) { inv.wood--; this.credit += WOOD_WORTH; }
      else if (inv.nails >= NAIL_PATCH.nails) { inv.nails -= NAIL_PATCH.nails; this.credit += NAIL_PATCH.worth; }
      else return false;
    }
    this.credit -= amt;
    this.swingAt = this.scene.time.now;
    Sfx.repair();
    return true;
  }

  // ---------- y tá ----------
  updateNurse(time) {
    const n = this.n;
    if (!n || n.down) return;
    const scene = this.scene;
    const s = GS.s;
    const fam = s.family;
    const p = scene.player;
    const near = !p.dead && p.x < NURSE_FAR;
    // đỡ người gục dậy bằng thuốc (chừa lại 1 thuốc cuối để cứu bạn)
    const fallen = [[fam.wife, scene.family.wife], [fam.child, scene.family.child], [this.b, this.bSpr]].find(([m]) => m?.down);
    if (fallen && s.inv.medicine > (this.rescued ? 0 : 1)) {
      if (!this.reviveAt) this.reviveAt = time + 4000;
      else if (time > this.reviveAt) {
        this.reviveAt = 0;
        s.inv.medicine--;
        const [m, spr] = fallen;
        m.down = false;
        m.hp = Math.round(m.maxHp * 0.5);
        if (m === this.b) this.bState = 'rest';
        fxCollect(scene, spr.x, spr.y + 6, 'heal');
        toast(scene, `${n.name} đã cứu ${m.name} tỉnh lại (-1 thuốc).`, '#a7f070');
        scene.family.look();
      }
    } else this.reviveAt = 0;
    if (time < this.nextHeal) return;
    if (near && s.player.bleeding && s.inv.bandage > 0) {
      s.inv.bandage--;
      s.player.bleeding = false;
      floatText(scene, p.x, p.y - 12, 'đã cầm máu', '#a7f070');
      this.nextHeal = time + nurseEvery(n.lvl);
      return;
    }
    const list = [[fam.wife, scene.family.wife], [fam.child, scene.family.child], [n, this.nSpr]];
    if (near) list.push([s.player, p.spr]);
    if (this.b && this.bSpr.x < NURSE_FAR) list.push([this.b, this.bSpr]);
    if (scene.dog.x < NURSE_FAR) list.push([fam.dog, scene.dog.spr]);
    const hurt = list.filter(([m]) => !m.down && m.hp < m.maxHp).sort((a, b) => a[0].hp / a[0].maxHp - b[0].hp / b[0].maxHp)[0];
    if (!hurt) return;
    this.nextHeal = time + nurseEvery(n.lvl);
    const [m, spr] = hurt;
    const far = spr.x > NURSE_NEAR ? FAR_HEAL : 1;
    const amt = Math.max(1, Math.round(nurseHeal(n.lvl) * workMul(n) * healTakenMul(m) * far));
    m.hp = Math.min(m.maxHp, m.hp + amt);
    this.nSpr.setFlipX(spr.x < this.nSpr.x);
    scene.tweens.add({ targets: this.nSpr, y: NURSE.y - 3, duration: 100, yoyo: true });
    // gói băng bay tới người được chữa
    const pack = scene.add.image(NURSE.x, NURSE.y, 'i_bandage').setDepth(9400);
    scene.tweens.add({ targets: pack, x: spr.x, y: spr.y, duration: 260, onComplete: () => {
      pack.destroy();
      if (!spr.active) return;
      fxCollect(scene, spr.x, spr.y + 6, 'heal');
      floatText(scene, spr.x, spr.y - 10, `+${amt}`, '#a7f070');
    } });
  }

  /** Bạn ngã xuống: y tá kéo về nhà cứu (1 lần mỗi đêm, tốn 1 thuốc). Trả về true nếu cứu được. */
  tryRescue() {
    const n = this.n;
    const s = GS.s;
    if (!n || n.down || this.rescued || s.inv.medicine <= 0) return false;
    this.rescued = true;
    s.inv.medicine--;
    const scene = this.scene;
    const p = scene.player;
    toast(scene, `${n.name} lao ra kéo bạn vào nhà cấp cứu! (-1 thuốc)`, '#ffcd75');
    p.spr.body.enable = false;
    p.weaponImg.setVisible(false);
    scene.tweens.add({ targets: p.spr, x: 52, y: 144, duration: 1500, onComplete: () => {
      if (scene.ending) return;
      p.spr.body.enable = true;
      p.spr.body.reset(52, 144);
      p.spr.clearTint().setAngle(0);
      p.weaponImg.setVisible(true);
      s.player.hp = Math.round(s.player.maxHp * 0.45);
      s.player.bleeding = false;
      p.dead = false;
      p.invulnUntil = scene.time.now + 2000;
      fxCollect(scene, 52, 150, 'heal');
      toast(scene, 'Bạn đã tỉnh lại. Đêm nay sẽ không có lần thứ hai!', '#a7f070');
    } });
    return true;
  }

  // ---------- chung ----------
  update(time, dt) {
    for (const e of this.scene.enemies.getChildren()) {
      if (e.dying || e.emerging) continue;
      this.hold(e);
      // quái lọt vào trong cắn thợ xây
      if (this.exposed() && !e.def.noBite && time - (e.lastMateHit || 0) > 900 && dist(e.x, e.y, this.bSpr.x, this.bSpr.y) < e.def.r + 8) {
        e.lastMateHit = time;
        this.hurtBuilder(e.def.dmg * e.dmgMul * 0.6);
      }
    }
    this.updateBuilder(time, dt);
    this.updateNurse(time);
  }

  drawBars() {
    const g = this.g;
    g.clear();
    const bar = (x, y, w, f, col) => {
      g.fillStyle(0x1a1c2c, 1).fillRect(x - w / 2, y, w, 3);
      g.fillStyle(col, 1).fillRect(x - w / 2 + 0.5, y + 0.5, (w - 1) * Math.max(0, f), 2);
    };
    this.segs.forEach((f, i) => {
      const max = FENCE_MAX[f.lvl];
      if (this.alive(i) && f.hp < max) bar(FENCE_X, SEG_Y[i] - 26, 24, f.hp / max, 0xc8a070);
    });
    if (this.b) bar(this.bSpr.x, this.bSpr.y - 13, 16, this.b.hp / this.b.maxHp, 0xffcd75);
    if (this.n) bar(NURSE.x, NURSE.y - 13, 16, this.n.hp / this.n.maxHp, 0xf4f4f4);
  }
}
