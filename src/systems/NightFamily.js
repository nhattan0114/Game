// Ban đêm: vợ và con trong nhà — vợ bắn qua cửa sổ, con sửa rào / súng nước / soi đèn / trốn.
import { diff, isEndless } from '../data/difficulty.js';
import Phaser from 'phaser';
import { GS, OPENING_MAX } from './GameState.js';
import { careMul } from '../data/enemies.js';
import { BEAM } from '../art/sprites.js';
import { NIGHT_MS, HOUSE_X1, OPENINGS } from '../data/night.js';
import { weaponDmgMul, weaponStats } from '../data/weapons.js';
import {
  addFamXp, wifeDmgMul, wifeRateMul, wifeCrit, wifeDouble, childRepair, childWoodValue, childWaterDmg, WATER, waterPush,
  childCracker, CRACKER, gritHeal, GRIT_PUSH, childBrace, famLvl,
} from './Family.js';
import { workMul, paceMul } from './Condition.js';
import { FENCE_X, FENCE_MAX } from './Team.js';
import { SEG_Y } from './NightTeam.js';
import { beamHits } from './NightLamps.js';
import { interruptCast } from './Skills.js';
import { Sfx } from './Sfx.js';
import { fxExplosion, fxMuzzle } from './PixelFx.js';
import { toast, floatText } from '../ui/Panel.js';

export const WIFE_POS = { x: 70, y: 104 };
const CHILD_POS = { x: 40, y: 160 };
const CHILD_IN_X = 76; // con đứng sau lỗ thủ khi vá cửa
const CHILD_FENCE_X = FENCE_X - 14; // và sau rào khi sửa rào ngoài sân
const CHILD_DOOR = { in: 88, out: 104, y: 144 };
const CHILD_RUN = 75; // px mỗi giây
const LAMP_POS = { x: 72, y: 146 }; // con cầm đèn pin đứng ngay sau cửa chính
const LAMP_SRC = { x: 82, y: 149 }; // đầu đèn pin, gốc của luồng sáng

export class NightFamily {
  constructor(scene) {
    this.scene = scene;
    const s = GS.s;
    const fam = s.family;
    this.xp = { wife: 0, child: 0, dog: 0 }; // KN gia đình kiếm được đêm nay
    this.nextCracker = scene.time.now + 5000; // con cấp 5: lượt ném pháo kế tiếp
    this.wife = scene.add.sprite(WIFE_POS.x, WIFE_POS.y, 'wife_0').setDepth(WIFE_POS.y);
    this.child = scene.add.sprite(CHILD_POS.x, CHILD_POS.y, 'child_0').setDepth(CHILD_POS.y);
    this.weapon = scene.add.image(WIFE_POS.x + 4, WIFE_POS.y + 3, `w_${fam.wife.weapon === 'none' ? 'pan' : fam.wife.weapon}`).setOrigin(0.15, 0.5).setDepth(WIFE_POS.y + 1);
    this.lastShot = 0;
    this.lastAct = 0;
    this.woodCredit = 0;
    this.lampOn = false;
    if (fam.child.role === 'lamp' && !fam.child.down) {
      if (s.inv.battery > 0) { s.inv.battery--; this.lampOn = true; }
      else toast(scene, 'Không có pin — con không bật được đèn.', '#ef7d57');
    }
    this.setupLamp(fam.child);
    this.setupWater(fam.child);
    this.look();
    // con trốn: cả nhà quyết tâm bảo vệ con (hồi máu chậm + giảm sát thương nhận vào)
    this.hideTimer = 0;
    this.stood = new Set(); // ai đã gượng dậy đêm nay
    this.resolve = fam.child.role === 'hide' && !fam.child.down;
    this.barG = scene.add.graphics().setDepth(19001);
  }

  update(time, delta) {
    this.updateResolve(delta);
    this.updateWife(time);
    this.updateChild(time, delta);
    this.updateCracker(time);
    this.updateWet(time);
  }

  look() {
    const fam = GS.s.family;
    this.wife.setTint(fam.wife.down ? 0x555555 : 0xffffff).setAngle(fam.wife.down ? 90 : 0);
    this.weapon.setVisible(!fam.wife.down);
    this.gunImg?.setVisible(!fam.child.down);
    this.child.setTint(fam.child.down ? 0x555555 : 0xffffff).setAngle(fam.child.down ? 90 : 0);
    if (fam.child.role === 'hide') this.child.setPosition(23, 160).setAlpha(0.45); // trốn trong tủ quần áo
    this.scene.team?.look();
  }

  /** Con đứng sau giữ chặt rào: trả về sát thương rào còn phải chịu. */
  brace(amount) {
    const child = GS.s.family.child;
    if (child.role !== 'repair' || child.down) return amount;
    const saved = amount * childBrace() * workMul(child);
    this.xp.child += saved / 40;
    return amount - saved;
  }

  /** Vợ hoặc con mất máu (bị cây tràn vào nhà, hoặc vợ trúng bào tử ở cửa sổ). */
  hurt(v, dmg) {
    const fam = GS.s.family;
    if (v.down) return;
    v.hp = Math.max(0, v.hp - dmg);
    const spr = v === fam.wife ? this.wife : v === fam.child ? this.child : this.scene.team.nSpr;
    floatText(this.scene, spr.x, spr.y - 10, `-${Math.round(dmg)}`, '#ff6070');
    spr.setTintFill(0xff4444);
    this.scene.time.delayedCall(100, () => this.look());
    if (v.hp <= 0 && this.standFirm(v, v.name, spr.x, spr.y)) return;
    if (v.hp <= 0) {
      v.down = true;
      toast(this.scene, `${v.name} bị thương nặng!`, '#ff6070');
      this.look();
    }
  }

  /** Bình minh: cộng KN công sức đêm nay + thưởng nếu trụ được tới sáng. */
  settleXp(lines) {
    const fam = GS.s.family;
    for (const k of ['wife', 'child', 'dog']) {
      if (!fam[k].down) this.xp[k] += { wife: 14, child: 8, dog: 5 }[k];
      addFamXp(k, Math.round(this.xp[k]), lines);
    }
  }

  // ---------- đèn pin ----------
  /** Quái đang đứng trong vùng đèn pin của con. */
  inLamp(e) {
    if (!this.lampLit() || e.dying || e.emerging || e.x <= HOUSE_X1) return false;
    return this.beamCovers(this.lampAngle, e);
  }

  lampLit() { return this.lampOn && !GS.s.family.child.down; }

  beamCovers(ang, e) { return beamHits(LAMP_SRC, ang, e); }

  /** Con cầm đèn pin đứng sau cửa: đèn trên tay, luồng sáng vàng phủ trên lớp bóng tối, bụi bay trong luồng. */
  setupLamp(child) {
    this.childPos = child.role === 'lamp' ? LAMP_POS : CHILD_POS;
    this.child.setPosition(this.childPos.x, this.childPos.y).setDepth(this.childPos.y);
    this.lampAngle = 0;
    this.lampAim = 0;
    this.lampThink = 0;
    this.lampDust = 0;
    if (child.role !== 'lamp') return;
    this.lampImg = this.scene.add.image(LAMP_SRC.x - 3, LAMP_SRC.y, 'lamp_hand').setOrigin(0.5).setDepth(LAMP_POS.y + 1);
    this.beamEraser = this.scene.make.image({ key: 'beam', add: false }).setOrigin(0, 0.5).setPosition(LAMP_SRC.x, LAMP_SRC.y);
    this.beamImg = this.scene.add.image(LAMP_SRC.x, LAMP_SRC.y, 'beam').setOrigin(0, 0.5).setTint(0xffd060).setBlendMode('ADD').setDepth(10000.2);
    this.lampGlow = this.scene.add.image(LAMP_SRC.x, LAMP_SRC.y, 'light').setTint(0xfff0b0).setBlendMode('ADD').setScale(0.22).setDepth(10000.3);
    this.dustFx = this.scene.add.particles(0, 0, 'pixel', {
      speedY: { min: -7, max: 3 }, speedX: { min: -3, max: 6 }, lifespan: 1200,
      alpha: { start: 0.7, end: 0 }, tint: 0xfff0b0, blendMode: 'ADD', emitting: false,
    }).setDepth(10000.4);
  }

  /** Con rọi đèn về phía đông quái nhất (ưu tiên con ở gần nhà); không có quái thì quét qua lại. */
  updateLamp(time, delta) {
    if (!this.beamImg) return;
    const on = this.lampLit();
    this.beamImg.setVisible(on);
    this.lampGlow.setVisible(on);
    this.lampImg.setVisible(!GS.s.family.child.down);
    if (on) {
      const near = this.scene.enemies.getChildren().filter((e) => !e.dying && !e.emerging && e.x > HOUSE_X1
        && Math.hypot(e.x - LAMP_SRC.x, e.y - LAMP_SRC.y) < BEAM.range);
      if (!near.length) this.lampAim = Math.sin(time / 1100) * 0.6;
      else if (time > this.lampThink) {
        this.lampThink = time + 350;
        let best = -1;
        for (const c of near) {
          const ang = Math.atan2(c.y - LAMP_SRC.y, c.x - LAMP_SRC.x);
          let score = 0.6 * Math.cos(ang - this.lampAngle); // đỡ giật qua giật lại
          for (const e of near) if (this.beamCovers(ang, e)) score += 1 + 60 / Math.max(30, Math.hypot(e.x - LAMP_SRC.x, e.y - LAMP_SRC.y));
          if (score > best) { best = score; this.lampAim = ang; }
        }
      }
      this.lampAngle = Phaser.Math.Angle.RotateTo(this.lampAngle, this.lampAim, 2.4 * Math.min(0.05, delta / 1000));
      // trời sáng dần thì luồng đèn cũng nhạt đi
      const day = Phaser.Math.Clamp((1 - this.scene.elapsed / NIGHT_MS) / 0.1, 0, 1);
      this.beamImg.setRotation(this.lampAngle).setAlpha((0.3 + Math.sin(time / 90) * 0.012) * day);
      this.beamEraser.setRotation(this.lampAngle);
      this.lampImg.setRotation(this.lampAngle);
      this.lampGlow.setAlpha(0.8 * day);
      if (time > this.lampDust && day > 0.5) {
        this.lampDust = time + 90;
        const a = this.lampAngle + (Math.random() - 0.5) * BEAM.half * 1.7;
        const r = 25 + Math.random() * (BEAM.range - 45);
        const x = LAMP_SRC.x + Math.cos(a) * r;
        if (x > HOUSE_X1) this.dustFx.emitParticleAt(x, LAMP_SRC.y + Math.sin(a) * r);
      }
    }
  }

  /** Quái bị đèn pin hoặc đèn pha rọi trúng: cả thân sáng lóa và vòng sáng dưới chân, tắt ngay khi ra khỏi luồng. */
  updateLit(time) {
    for (const e of this.scene.enemies.getChildren()) {
      const lit = this.inLamp(e) || this.scene.lamps.covers(e);
      if (lit && !e.litImg) {
        e.litImg = this.scene.add.image(e.x, e.y, e.texture.key).setBlendMode('ADD').setTint(0xffe070).setDepth(10000.6);
        e.litRing = this.scene.add.ellipse(e.x, e.y, e.def.r * 2.8, e.def.r * 1.3).setStrokeStyle(1, 0xffe070, 1).setDepth(10000.5);
        const { litImg, litRing } = e;
        e.once('destroy', () => { litImg.destroy(); litRing.destroy(); });
      }
      if (!e.litImg) continue;
      e.litImg.setVisible(lit);
      e.litRing.setVisible(lit);
      if (!lit) continue;
      e.litImg.setTexture(e.texture.key, e.frame.name).setPosition(e.x, e.y).setOrigin(e.originX, e.originY)
        .setScale(e.scaleX, e.scaleY).setRotation(e.rotation).setFlipX(e.flipX).setAlpha(0.5 + Math.sin(time / 110 + e.x) * 0.12);
      e.litRing.setPosition(e.x, e.y + e.displayHeight * 0.4).setAlpha(0.75);
    }
  }

  // ---------- vợ & con ----------
  shoot(from, target, tex, dmg, speed, opts = {}) {
    const a = Math.atan2(target.y - from.y, target.x - from.x) + (opts.spread ? (Math.random() - 0.5) * opts.spread : 0);
    const b = this.scene.allyShots.create(from.x, from.y, tex);
    b.setDepth(9000).setRotation(a);
    b.body.setCircle(2, b.width / 2 - 2, b.height / 2 - 2);
    b.setVelocity(Math.cos(a) * speed, Math.sin(a) * speed);
    b.dmg = dmg;
    b.owner = opts.owner || null;
    if (opts.spin) b.setAngularVelocity(opts.spin);
    b.crit = !!opts.crit;
    b.dieAt = this.scene.time.now + 900;
    return a;
  }

  /** Vũ khí vợ đang dùng thật: súng hết đạn thì rút súng cao su (nếu có) hoặc ném chảo, có đạn lại thì cầm súng lên. */
  wifeWeapon() {
    const s = GS.s;
    const want = s.family.wife.weapon;
    const dry = (want === 'pistol' && s.inv.ammo <= 0) || (want === 'shotgun' && s.inv.shell <= 0);
    const now = !dry ? want : GS.ownsWeapon('slingshot') ? 'slingshot' : 'none';
    if (now !== this.wifeHeld) {
      const first = this.wifeHeld == null;
      this.wifeHeld = now;
      this.weapon.setTexture(`w_${now === 'none' ? 'pan' : now}`);
      if (dry) toast(this.scene, `Vợ hết đạn, chuyển sang ${now === 'slingshot' ? 'súng cao su' : 'ném chảo'}!`, '#ffcd75');
      else if (!first) toast(this.scene, 'Vợ có đạn, cầm súng trở lại!', '#a7f070');
    }
    return now;
  }

  updateWife(time) {
    const s = GS.s;
    const wife = s.family.wife;
    if (wife.down) return;
    // chỉ nhắm quái trong tầm thật của vũ khí (shotgun tầm ngắn) để không phí đạn
    const RANGE = { none: 175, slingshot: 205, pistol: 270, shotgun: 115 };
    const wpn = this.wifeWeapon();
    const target = this.scene.nearestEnemyTo(WIFE_POS.x, WIFE_POS.y, RANGE[wpn], (e) => e.x > HOUSE_X1);
    if (!target) return;
    const a = Math.atan2(target.y - WIFE_POS.y, target.x - WIFE_POS.x);
    const wl = Math.abs(a) > Math.PI / 2;
    // vợ cầm vũ khí ở tay phía trước
    this.weapon.setPosition(WIFE_POS.x + (wl ? -4 : 4), WIFE_POS.y + 3).setRotation(a).setFlipY(wl);
    this.weapon.setDepth(Math.sin(a) < -0.45 ? WIFE_POS.y - 0.5 : WIFE_POS.y + 1);
    this.wife.setFlipX(wl);
    let rate = 1500;
    let dmg = 6;
    if (wpn !== 'none') {
      // vợ dùng một khẩu cùng loại; mức Thường/Khó được hưởng một phần sát thương nâng cấp của chồng để theo kịp quái
      const st = weaponStats(wpn, 1);
      rate = st.rate * 1.8;
      dmg = st.dmg * 0.75 * (1 + (weaponDmgMul(s.weapons[wpn]?.lvl || 1, diff().weaponStep) - 1) * diff().wifeShare);
    }
    rate *= wifeRateMul() / paceMul(wife);
    dmg *= wifeDmgMul() * workMul(wife);
    if (time - this.lastShot < rate) return;
    this.lastShot = time;
    const volley = () => {
      if (wife.down || !target.active || target.dying) return;
      if (wpn === 'pistol' && s.inv.ammo <= 0) return;
      if (wpn === 'shotgun' && s.inv.shell <= 0) return;
      const crit = wifeCrit();
      const d = crit ? dmg * 2 : dmg;
      const o = { owner: 'wife', crit };
      const from = { x: this.weapon.x + Math.cos(a) * 9, y: this.weapon.y + Math.sin(a) * 9 };
      if (wpn === 'none') {
        // chảo bay xoay tít; tay không một lúc rồi rút chảo khác
        this.shoot(from, target, 'b_pan', d, 200, { ...o, spin: 900 });
        this.weapon.setVisible(false);
        this.scene.time.delayedCall(450, () => this.weapon.setVisible(!wife.down));
      }
      else if (wpn === 'slingshot') { this.shoot(from, target, 'b_pebble', d, 260, o); Sfx.sling(); }
      else if (wpn === 'pistol') { s.inv.ammo--; this.shoot(from, target, 'b_bullet', d, 400, o); fxMuzzle(this.scene, 'pistol', from.x, from.y, a); Sfx.shoot(); }
      else if (wpn === 'shotgun') {
        s.inv.shell--;
        for (let i = 0; i < 3; i++) this.shoot(from, target, 'b_pellet', d, 360, { ...o, spread: 0.4 });
        fxMuzzle(this.scene, 'shotgun', from.x, from.y, a);
        Sfx.shoot();
      }
    };
    volley();
    // cấp 5: bắn đôi (phát thứ hai vẫn tốn đạn)
    if (wifeDouble()) this.scene.time.delayedCall(160, () => volley());
  }

  // ---------- súng nước ----------
  setupWater(child) {
    if (child.role !== 'water') return;
    this.gunImg = this.scene.add.image(CHILD_POS.x + 4, CHILD_POS.y + 3, 'w_watergun').setOrigin(0.15, 0.5).setDepth(CHILD_POS.y + 1);
    this.waterFx = this.scene.add.particles(0, 0, 'pixel', {
      speed: { min: 10, max: 45 }, lifespan: 350, gravityY: 90, tint: 0x73eff7, alpha: { start: 1, end: 0.2 }, scale: { start: 1.5, end: 1 }, emitting: false,
    }).setDepth(9360);
    this.nextDrip = 0;
  }

  /** Bắn tia nước theo hướng trúng nhiều quái nhất, ưu tiên con đang vận đòn. Trả về false nếu không có ai trong tầm. */
  squirt(time) {
    const scene = this.scene;
    const { x, y } = CHILD_POS;
    const foes = scene.enemies.getChildren().filter((e) => !e.dying && !e.emerging && e.x > HOUSE_X1
      && Math.hypot(e.x - x, e.y - y) < WATER.range + e.def.r);
    const hits = (a) => foes.filter((e) => Math.abs((e.y - y) * Math.cos(a) - (e.x - x) * Math.sin(a)) < WATER.half + e.def.r);
    let best = null;
    let top = 0;
    for (const c of foes) {
      const a = Math.atan2(c.y - y, c.x - x);
      let score = 0;
      for (const e of hits(a)) score += (e.def.boss ? 0.3 : 1) + (e.cancelCast ? 3 : 0) + 40 / Math.hypot(e.x - x, e.y - y);
      if (score > top) { top = score; best = a; }
    }
    if (best == null) return false;
    const child = GS.s.family.child;
    const cos = Math.cos(best);
    const sin = Math.sin(best);
    this.child.setFlipX(false); // quái luôn ở bên phải nhà
    this.gunImg.setRotation(best);
    this.drawJet(x + 4 + cos * 8, y + 3 + sin * 8, x + cos * WATER.range, y + sin * WATER.range);
    Sfx.squirt();
    this.xp.child += 1;
    // đẩy chủ yếu theo chiều ngang để quái không bị dạt vào bờ bụi
    const n = Math.hypot(cos, sin * 0.4);
    for (const e of hits(best)) {
      this.waterFx.explode(6, e.x, e.y);
      e.wetUntil = time + WATER.wet;
      e.burnUntil = 0;
      scene.damageEnemy(e, childWaterDmg() * workMul(child), 0, 0, 'ally', 'child');
      if (!e.active || e.dying || e.def.boss) continue;
      if (interruptCast(e)) floatText(scene, e.x, e.y - 14, 'ngắt đòn!', '#73eff7');
      const v = (waterPush() * (e.def.heavy ? 0.5 : 1)) / 0.2; // đẩy trong 0.2 giây
      e.setVelocity((cos / n) * v, ((sin * 0.4) / n) * v);
      e.stunUntil = Math.max(e.stunUntil || 0, time + 200);
    }
    return true;
  }

  drawJet(x0, y0, x1, y1) {
    const g = this.scene.add.graphics().setDepth(9350);
    g.lineStyle(5, 0x3b5dc9, 0.55).lineBetween(x0, y0, x1, y1);
    g.lineStyle(3, 0x73eff7, 0.9).lineBetween(x0, y0, x1, y1);
    g.lineStyle(1, 0xf4f4f4, 1).lineBetween(x0, y0, x1, y1);
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() });
    for (let k = 1; k <= 6; k++) this.waterFx.explode(2, x0 + ((x1 - x0) * k) / 6, y0 + ((y1 - y0) * k) / 6);
  }

  /** Quái còn ướt thì nhỏ nước, để biết là chưa đốt được. */
  updateWet(time) {
    if (!this.waterFx || time < this.nextDrip) return;
    this.nextDrip = time + 220;
    for (const e of this.scene.enemies.getChildren()) if (!e.dying && time < e.wetUntil) this.waterFx.explode(1, e.x, e.y);
  }

  /** Con cấp 5 — Pháo tự chế: ném vào chỗ đông quái nhất, dùng được với mọi nhiệm vụ trừ lúc trốn. */
  updateCracker(time) {
    const child = GS.s.family.child;
    if (!childCracker() || child.down || child.role === 'hide' || time < this.nextCracker) return;
    const from = this.childPos;
    // Sinh tồn: tầm ném vẫn tính từ chỗ đứng cũ dù con đang chạy đi vá cửa, để sức phòng thủ không đổi
    const reach = isEndless() && child.role === 'repair' ? CHILD_POS : from;
    const foes = this.scene.enemies.getChildren().filter((e) => !e.dying && !e.emerging && e.x > HOUSE_X1);
    let best = null;
    let top = 1; // một con quái nhỏ lẻ loi thì để dành pháo
    for (const c of foes) {
      if (Math.hypot(c.x - reach.x, c.y - reach.y) > CRACKER.range) continue;
      let score = 0;
      for (const e of foes) if (Math.hypot(e.x - c.x, e.y - c.y) < CRACKER.radius) score += e.def.heavy || e.def.boss ? 2 : 1;
      if (score > top) { top = score; best = c; }
    }
    if (!best) return;
    this.nextCracker = time + CRACKER.every / paceMul(child);
    const { x, y } = best;
    this.child.setFlipX(x < from.x);
    Sfx.swing();
    const img = this.scene.add.image(from.x, from.y, 'b_cracker').setDepth(9350);
    this.scene.tweens.addCounter({
      from: 0, to: 1, duration: 600,
      onUpdate: (tw) => {
        const p = tw.getValue();
        img.setPosition(from.x + (x - from.x) * p, from.y + (y - from.y) * p - Math.sin(p * Math.PI) * 36).setRotation(p * 12);
      },
      onComplete: () => { img.destroy(); if (!this.scene.ending) this.crackerBoom(x, y); },
    });
  }

  crackerBoom(x, y) {
    const scene = this.scene;
    Sfx.explode();
    scene.cameras.main.shake(140, 0.005);
    scene.boomFx.explode(8, x, y);
    fxExplosion(scene, x, y);
    scene.flash = { x, y, until: scene.time.now + 200 };
    const dmg = CRACKER.dmg * workMul(GS.s.family.child);
    for (const e of scene.enemies.getChildren().slice()) {
      if (e.dying || e.emerging || Math.hypot(e.x - x, e.y - y) > CRACKER.radius) continue;
      scene.damageEnemy(e, dmg, 0, 0, 'ally', 'child');
      if (!e.active || e.dying || e.def.boss) continue;
      e.setVelocity(0, 0);
      e.stunUntil = Math.max(e.stunUntil || 0, scene.time.now + CRACKER.stun);
    }
  }

  /** Con có đang chạy ra sân sửa rào không (khi đó quái đánh trúng được). */
  childOut() { return this.child.x > HOUSE_X1 + 4 && !GS.s.family.child.down; }

  /** Chỗ hỏng nặng nhất con sửa được: cửa thì đứng trong nhà, rào ngoài sân chỉ khi không có quái lọt vào. */
  childJob() {
    const child = GS.s.family.child;
    const { team } = this.scene;
    const jobs = Object.entries(OPENINGS).map(([key, o]) => {
      const st = this.scene.openingState(key);
      return { key, st, max: OPENING_MAX[st.lvl], x: CHILD_IN_X, y: o.y + 2, tx: o.x, ty: o.y - 8, done: () => this.scene.refreshBarricades() };
    });
    const yard = !isEndless() && child.hp >= child.maxHp * 0.4
      && !this.scene.nearestEnemyTo(FENCE_X, 144, 400, (e) => !e.outside && e.x < FENCE_X);
    if (yard) {
      team.segs.forEach((st, i) => {
        if (!team.alive(i)) return; // rào đã đổ thì để bác Tư dựng lại
        jobs.push({ key: `f${i}`, st, max: FENCE_MAX[st.lvl], x: CHILD_FENCE_X, y: SEG_Y[i] - 10, tx: FENCE_X, ty: SEG_Y[i] - 24, done: () => team.refresh() });
      });
    }
    // đang sửa dở chỗ nào thì làm tiếp, trừ khi chỗ khác hỏng nặng hơn hẳn (đỡ chạy qua chạy lại)
    const score = (j) => j.st.hp / j.max - (!isEndless() && j.key === this.jobKey ? 0.25 : 0);
    const best = jobs.filter((j) => j.st.hp < j.max).sort((p, q) => score(p) - score(q))[0];
    this.jobKey = best?.key;
    return best;
  }

  /** Con chạy tới (x, y), ra vào nhà qua cửa chính. Trả về true khi đã tới. */
  runTo(x, y, delta) {
    const c = this.child;
    const inside = c.x < CHILD_DOOR.in;
    const crossing = inside !== (x < CHILD_DOOR.in);
    let to = { x, y };
    if (crossing) to = Math.abs(c.y - CHILD_DOOR.y) > 3 ? { x: inside ? CHILD_IN_X : CHILD_DOOR.out, y: CHILD_DOOR.y } : { x, y: CHILD_DOOR.y };
    const dx = to.x - c.x;
    const dy = to.y - c.y;
    const d = Math.hypot(dx, dy);
    if (d < 1.5 && !crossing) { c.anims.stop(); c.setTexture('child_0').setFlipX(false); return true; }
    const step = Math.min(d, (CHILD_RUN * paceMul(GS.s.family.child) * delta) / 1000);
    c.x += (dx / (d || 1)) * step;
    c.y += (dy / (d || 1)) * step;
    if (Math.abs(dx) > 1) c.setFlipX(dx < 0);
    c.anims.play('child_walk', true);
    return false;
  }

  /** Búa trên tay con: giơ sẵn, vung một nhịp mỗi lần sửa. */
  drawHammer(time) {
    const c = this.child;
    if (!this.hammer) this.hammer = this.scene.add.image(c.x, c.y, 'w_hammer').setOrigin(0.15, 0.5).setScale(0.8);
    const k = Math.min(1, (time - (this.swingAt ?? -1e9)) / 260);
    const rot = -0.9 + (k < 1 ? Math.sin(k * Math.PI) * 1.9 : 0);
    const left = c.flipX;
    c.setDepth(c.y);
    this.childPos = { x: c.x, y: c.y };
    this.hammer.setVisible(true).setPosition(c.x + (left ? -3 : 3), c.y + 3).setRotation(left ? Math.PI - rot : rot).setFlipY(left).setDepth(c.y + 0.5);
  }

  updateRepair(time, delta) {
    const s = GS.s;
    const child = s.family.child;
    const job = this.childJob();
    const able = job && (this.woodCredit > 0 || s.inv.wood > 0);
    const there = able ? this.runTo(job.x, job.y, delta) : this.runTo(CHILD_POS.x, CHILD_POS.y, delta);
    this.drawHammer(time);
    // Sinh tồn giữ nhịp sửa cũ: chạy chỉ là hình ảnh, không làm chậm việc
    if (!able || (!there && !isEndless()) || time - this.lastAct <= 2500 / paceMul(child)) return;
    if (this.woodCredit <= 0) {
      s.inv.wood--;
      this.woodCredit += childWoodValue();
    }
    this.lastAct = time;
    this.swingAt = time;
    const amt = Math.round(childRepair() * workMul(child));
    job.st.hp = Math.min(job.max, job.st.hp + amt);
    this.woodCredit -= 10;
    this.xp.child += 1;
    Sfx.repair();
    this.scene.dirtFx.explode(3, job.tx, job.ty + 8);
    floatText(this.scene, job.tx, job.ty, `+${amt}`, '#c8a070');
    job.done();
  }

  updateChild(time, delta) {
    const child = GS.s.family.child;
    if (child.down) {
      this.hammer?.setVisible(false);
      if (this.childPos.x > HOUSE_X1) this.carryIn();
      return;
    }
    if (child.role === 'repair') this.updateRepair(time, delta);
    if (child.role === 'water' && time - this.lastAct > 2200 / paceMul(child)) {
      if (this.squirt(time)) this.lastAct = time;
    }
  }

  /** Con gục ngoài sân: được bế vào nhà. */
  carryIn() {
    this.childPos = CHILD_POS;
    this.child.anims.stop();
    this.scene.tweens.add({ targets: this.child, x: CHILD_POS.x, y: CHILD_POS.y, duration: 900 });
  }

  /** Con trốn kỹ: người này còn lượt gượng dậy đêm nay không (cấp 5 mới tính đồng đội). */
  canStand(o) {
    const s = GS.s;
    return this.resolve && !this.stood.has(o) && (o === s.player || o === s.family.wife || famLvl('child') >= 5);
  }

  /** Gọi khi một người vừa hết máu: nếu còn lượt thì đứng dậy ngay và đẩy bật quái quanh mình. Trả về true nếu không gục. */
  standFirm(o, name, x, y) {
    if (!this.canStand(o)) return false;
    const scene = this.scene;
    this.stood.add(o);
    o.hp = Math.round(o.maxHp * gritHeal());
    if ('bleeding' in o) o.bleeding = false;
    this.xp.child += 5;
    Sfx.dawn();
    toast(scene, `${name} nghĩ tới con, gượng đứng dậy!`, '#a7f070');
    floatText(scene, x, y - 14, 'Gượng dậy!', '#a7f070');
    const ring = scene.add.circle(x, y, GRIT_PUSH).setStrokeStyle(2, 0xa7f070, 1).setDepth(9400).setScale(0.2);
    scene.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 420, onComplete: () => ring.destroy() });
    for (const e of scene.enemies.getChildren()) {
      if (e.dying || e.emerging || e.def.boss || Math.hypot(e.x - x, e.y - y) > GRIT_PUSH + e.def.r) continue;
      interruptCast(e);
      const a = Math.atan2(e.y - y, e.x - x);
      const v = e.def.heavy ? 60 : 120;
      e.setVelocity(Math.cos(a) * v, Math.sin(a) * v);
      e.stunUntil = Math.max(e.stunUntil || 0, scene.time.now + 300);
    }
    return true;
  }

  /** Con trốn kỹ: cả đội hồi máu chậm (nhanh hơn khi con lên cấp, gấp đôi cho người dưới 40% máu). */
  updateResolve(delta) {
    if (!this.resolve) return;
    const s = GS.s;
    if (s.family.child.down) { this.resolve = false; return; }
    this.hideTimer += delta;
    const every = (2000 - 200 * (famLvl('child') - 1)) / workMul(s.family.child);
    if (this.hideTimer < every) return;
    this.hideTimer = 0;
    const fam = s.family;
    const heal = (o) => {
      if (!o || o.down || o.hp >= o.maxHp) return;
      o.hp = Math.min(o.maxHp, o.hp + (o.hp < o.maxHp * 0.4 ? 2 : 1) * careMul(s.day));
      this.xp.child += 0.3;
    };
    if (!this.scene.player.dead) heal(s.player);
    for (const o of [fam.wife, fam.dog, this.scene.team.b, this.scene.team.n]) heal(o);
  }

  /** Thanh máu nhỏ trên đầu vợ, con, chó. */
  drawBars() {
    const g = this.barG;
    g.clear();
    const fam = GS.s.family;
    const bar = (x, y, m, col) => {
      g.fillStyle(0x1a1c2c, 1).fillRect(x - 8, y, 16, 3);
      g.fillStyle(m.down ? 0x666666 : col, 1).fillRect(x - 7.5, y + 0.5, m.down ? 15 : 15 * Math.max(0, m.hp / m.maxHp), 2);
    };
    bar(WIFE_POS.x, WIFE_POS.y - 13, fam.wife, 0xe07ab0);
    if (fam.child.role !== 'hide') bar(this.childPos.x, this.childPos.y - (this.lampImg || this.hammer ? 14 : 4), fam.child, 0x73eff7);
    if (this.scene.dog.spr.visible) bar(this.scene.dog.x, this.scene.dog.y - 4, fam.dog, 0xa7f070);
  }
}
