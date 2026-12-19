// Điều khiển nhân vật chính: di chuyển, ngắm bằng chuột, tấn công, nạp đạn, dùng đồ.
import Phaser from 'phaser';
import { GS } from './GameState.js';
import { WEAPON_ORDER, WEAPONS } from '../data/weapons.js';
import { takeItem, countItem } from './Inventory.js';
import { useBandage, useMedicine, BANDAGE_HEAL, MEDICINE_HEAL } from './Survival.js';
import { Sfx } from './Sfx.js';
import { damageMul, reloadMul, rollCrit, speedMul, bandageBonus, healBonus } from './Perks.js';
import { fxMuzzle, fxMeleeHit, fxCollect } from './PixelFx.js';
import { toast, floatText } from '../ui/Panel.js';
import { sickMul } from './Serum.js';
import { isEndless } from '../data/difficulty.js';
import { workMul, paceMul } from './Condition.js';
import { freeShot, takenMul } from './Growth.js';
import { COOLDOWN, onCd, startCd, tickCd } from './Cooldown.js';
import { heldStats, windUp, strike, followThrough, loadShot } from './WeaponTraits.js';

/** Sinh tồn: một đòn trúng không lấy quá chừng này máu tối đa. */
const HIT_CAP = 0.6;

export class Player {
  constructor(scene, x, y) {
    this.scene = scene;
    const spr = scene.physics.add.sprite(x, y, 'player_0');
    spr.body.setSize(8, 5).setOffset(4, 11);
    spr.setCollideWorldBounds(true);
    this.spr = spr;
    this.weaponImg = scene.add.image(x, y, `w_${GS.s.current}`).setOrigin(0.15, 0.5);
    this.lastAttack = 0;
    this.reloadUntil = 0;
    this.pendingReload = false;
    this.invulnUntil = 0;
    this.slowUntil = 0; // bị dây leo quấn chân
    this.aim = 0;
    this.swingStart = -1000;
    this.dead = false;
    this.bleedTimer = 0;
    this.coughTimer = 0;
    this.speed = 85;
    this.frozen = false;

    const kb = scene.input.keyboard;
    this.keys = kb.addKeys({
      up: 'W', down: 'S', left: 'A', right: 'D',
      up2: 'UP', down2: 'DOWN', left2: 'LEFT', right2: 'RIGHT',
    });
    kb.on('keydown-R', () => this.reload());
    kb.on('keydown-Q', (ev) => this.quickBandage(ev));
    kb.on('keydown-Z', (ev) => this.quickMedicine(ev));
    ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN'].forEach((k, i) => {
      kb.on(`keydown-${k}`, () => {
        const list = this.owned();
        if (list[i]) this.switchTo(list[i]);
      });
    });
    scene.input.on('wheel', (p, o, dx, dy) => this.cycle(dy > 0 ? 1 : -1));
    if (!GS.s.weapons[GS.s.current]) GS.s.current = 'pipe';
    this.switchTo(GS.s.current, true);
  }

  get x() { return this.spr.x; }
  get y() { return this.spr.y; }

  owned() {
    return WEAPON_ORDER.filter((id) => GS.s.weapons[id]);
  }

  cycle(dir) {
    const list = this.owned();
    const i = list.indexOf(GS.s.current);
    this.switchTo(list[(i + dir + list.length) % list.length]);
  }

  switchTo(id, silent = false) {
    GS.s.current = id;
    this.weaponImg.setTexture(`w_${id}`);
    this.pendingReload = false;
    if (!silent) {
      Sfx.click();
      toast(this.scene, `Cầm: ${WEAPONS[id].name}`, '#c8d8ff');
    }
  }

  stats() {
    return heldStats();
  }

  reload() {
    const st = this.stats();
    if (!st.ammo || this.pendingReload) return;
    const w = GS.s.weapons[GS.s.current];
    if (w.mag >= st.mag) return;
    if (countItem(this.scene, st.ammo) <= 0) {
      Sfx.deny();
      toast(this.scene, st.tank ? 'Hết xăng!' : 'Hết đạn!', '#ef7d57');
      return;
    }
    this.pendingReload = true;
    this.reloadUntil = this.scene.time.now + st.reload * reloadMul();
    Sfx.reload();
  }

  finishReload() {
    this.pendingReload = false;
    const st = this.stats();
    const w = GS.s.weapons[GS.s.current];
    if (st.tank) {
      if (takeItem(this.scene, 'fuel', 1)) w.mag = st.mag;
    } else {
      w.mag += takeItem(this.scene, st.ammo, st.mag - w.mag);
    }
  }

  quickBandage(ev) {
    const p = GS.s.player;
    if (p.hp >= p.maxHp && !p.bleeding) return;
    if (countItem(this.scene, 'bandage') <= 0) { Sfx.deny(); toast(this.scene, 'Không còn băng gạc', '#ef7d57'); return; }
    if (onCd('bandage', this.scene, this, ev)) return;
    if (GS.s.inv.bandage <= 0) { this.scene.bag.items.bandage--; GS.s.inv.bandage++; }
    useBandage(p);
    startCd('bandage', COOLDOWN.bandage);
    Sfx.pickup();
    fxCollect(this.scene, this.x, this.y + 6, 'heal');
    floatText(this.scene, this.x, this.y - 10, `+${BANDAGE_HEAL + bandageBonus()} máu`, '#a7f070');
  }

  quickMedicine(ev) {
    const p = GS.s.player;
    if (!p.sick && p.hp >= p.maxHp) return;
    if (countItem(this.scene, 'medicine') <= 0) { Sfx.deny(); toast(this.scene, 'Không còn thuốc', '#ef7d57'); return; }
    if (onCd('medicine', this.scene, this, ev)) return;
    if (GS.s.inv.medicine <= 0) { this.scene.bag.items.medicine--; GS.s.inv.medicine++; }
    const wasSick = p.sick;
    useMedicine(p);
    startCd('medicine', COOLDOWN.medicine);
    Sfx.pickup();
    fxCollect(this.scene, this.x, this.y + 6, 'heal');
    floatText(this.scene, this.x, this.y - 10, `+${MEDICINE_HEAL + healBonus()} máu${wasSick ? ', khỏi ốm' : ''}`, '#a7f070');
  }

  update(time, delta) {
    if (this.dead) return;
    tickCd(delta);
    const scene = this.scene;
    const k = this.keys;
    let vx = 0;
    let vy = 0;
    if (!this.frozen) {
      if (k.left.isDown || k.left2.isDown) vx -= 1;
      if (k.right.isDown || k.right2.isDown) vx += 1;
      if (k.up.isDown || k.up2.isDown) vy -= 1;
      if (k.down.isDown || k.down2.isDown) vy += 1;
    }
    const len = Math.hypot(vx, vy) || 1;
    const sp = this.speed * speedMul() * paceMul(GS.s.player) * (time < this.slowUntil ? 0.55 : 1);
    this.spr.setVelocity((vx / len) * sp, (vy / len) * sp);
    if (vx || vy) this.spr.anims.play('player_walk', true);
    else { this.spr.anims.stop(); this.spr.setTexture('player_0'); }

    // ngắm theo chuột
    const cam = scene.cameras.main;
    const ptr = scene.input.activePointer;
    const wp = cam.getWorldPoint(ptr.x, ptr.y);
    this.aim = Math.atan2(wp.y - (this.y + 2), wp.x - this.x);
    const left = Math.abs(this.aim) > Math.PI / 2;
    this.spr.setFlipX(left);

    const st = this.stats();
    let rot = this.aim;
    if (st.type === 'melee') {
      const t = (time - this.swingStart) / 140;
      if (t < 1) rot = this.aim - st.arc / 2 + st.arc * t;
    }
    // cầm vũ khí ở bàn tay phía trước (tay của sprite ở hàng 10, cách tâm ±4px)
    const hand = this.handPos(left);
    this.weaponImg.setPosition(hand.x, hand.y).setRotation(rot).setFlipY(left);
    this.spr.setDepth(this.y);
    // chĩa lên trên thì vũ khí khuất sau lưng, còn lại cầm phía trước người
    this.weaponImg.setDepth(Math.sin(rot) < -0.45 ? this.y - 0.5 : this.y + 0.5);

    if (this.pendingReload && time >= this.reloadUntil) this.finishReload();

    if (ptr.isDown && !this.frozen && !scene.uiBlocking && time - this.lastAttack >= st.rate) {
      this.attack(time, st);
    }

    // chảy máu
    if (GS.s.player.bleeding) {
      this.bleedTimer += delta;
      if (this.bleedTimer > 2500) {
        this.bleedTimer = 0;
        this.damageRaw(1);
      }
    }
    // ốm: cứ 6 giây ho một cơn — mất 2 máu (không chết vì ho), khựng lại, và gây ồn ở thành phố
    if (GS.s.player.sick) {
      this.coughTimer += delta;
      if (this.coughTimer > 6000) {
        this.coughTimer = 0;
        GS.s.player.hp = Math.max(Math.min(1, GS.s.player.hp), GS.s.player.hp - 2);
        this.slowUntil = Math.max(this.slowUntil, time + 600);
        floatText(scene, this.x, this.y - 12, 'khụ khụ… -2', '#e07ab0');
        scene.makeNoise?.(8);
      }
    } else this.coughTimer = 0;
    this.spr.setAlpha(time < this.invulnUntil && Math.floor(time / 60) % 2 ? 0.5 : 1);
  }

  /** Vị trí bàn tay cầm vũ khí. Lúc đi, tay đung đưa nhẹ theo bước chân. */
  handPos(left = Math.abs(this.aim) > Math.PI / 2) {
    const walking = this.spr.anims.isPlaying;
    const bob = walking && this.spr.texture.key.endsWith('_1') ? 1 : 0;
    return { x: this.x + (left ? -4 : 4), y: this.y + 3 + bob };
  }

  attack(time, st) {
    const scene = this.scene;
    this.lastAttack = time;
    const hand = this.handPos();
    const ox = hand.x + Math.cos(this.aim) * 9;
    const oy = hand.y + Math.sin(this.aim) * 9;
    if (st.type === 'melee') {
      this.swingStart = time;
      windUp(this, st);
      Sfx.swing();
      const g = scene.add.graphics().setDepth(this.y + 1);
      g.lineStyle(2, 0xffffff, 0.8);
      g.beginPath();
      g.arc(hand.x, hand.y, st.range, this.aim - st.arc / 2, this.aim + st.arc / 2);
      g.strokePath();
      scene.tweens.add({ targets: g, alpha: 0, duration: 140, onComplete: () => g.destroy() });
      for (const e of scene.enemies.getChildren().slice()) {
        if (!e.active || e.dying) continue;
        const d = Phaser.Math.Distance.Between(this.x, this.y + 3, e.x, e.y);
        if (d > st.range + e.def.r) continue;
        const a = Phaser.Math.Angle.Between(this.x, this.y + 3, e.x, e.y);
        if (Math.abs(Phaser.Math.Angle.Wrap(a - this.aim)) > st.arc / 2 + 0.3) continue;
        const crit = rollCrit();
        fxMeleeHit(scene, e.x, e.y, a, crit);
        strike(scene, e, st.dmg * st.mul * damageMul(st) * workMul(GS.s.player) * (crit ? 2 : 1), a, crit ? 'crit' : 'player', st);
      }
      followThrough(scene, this, st);
      return;
    }
    // vũ khí tầm xa
    const w = GS.s.weapons[GS.s.current];
    if (st.ammo) {
      if (this.pendingReload) return;
      if (w.mag <= 0) { this.reload(); return; }
      if (!freeShot()) w.mag -= 1;
    }
    const n = st.pellets || 1;
    for (let i = 0; i < n; i++) {
      const a = this.aim + (Math.random() - 0.5) * st.spread * 2;
      const b = scene.bullets.create(ox, oy, st.tex);
      b.setRotation(a).setDepth(9000);
      b.body.setCircle(2);
      const sp = st.speed * (st.fire ? 0.8 + Math.random() * 0.4 : 1);
      b.setVelocity(Math.cos(a) * sp, Math.sin(a) * sp);
      b.crit = rollCrit() || Math.random() < (st.crit || 0);
      b.dmg = st.dmg * damageMul(st) * workMul(GS.s.player) * (b.crit ? 2 : 1);
      b.fire = !!st.fire;
      loadShot(b, st);
      b.dieAt = time + st.life * (st.fire ? 0.7 + Math.random() * 0.5 : 1);
      if (st.fire) scene.tweens.add({ targets: b, scale: 2, alpha: 0.3, duration: st.life });
    }
    if (st.ammo && !st.fire) fxMuzzle(scene, GS.s.current, ox, oy, this.aim);
    scene.onPlayerAttack?.(st);
    if (st.fire) Sfx.flame();
    else if (st.ammo) { Sfx.shoot(); scene.cameras.main.shake(60, 0.002); }
    else Sfx.sling();
    if (st.ammo && w.mag <= 0) this.reload();
  }

  damageRaw(dmg) {
    const p = GS.s.player;
    p.hp = Math.max(0, p.hp - dmg);
    if (p.hp <= 0 && !this.dead && this.scene.family?.standFirm(p, 'Bạn', this.x, this.y)) {
      this.invulnUntil = this.scene.time.now + 2000;
      return;
    }
    if (p.hp <= 0 && !this.dead) {
      this.dead = true;
      this.spr.setVelocity(0, 0);
      this.spr.setTint(0x777777).setAngle(90);
      this.scene.onPlayerDeath?.();
    }
  }

  hurt(dmg, opts = {}) {
    const time = this.scene.time.now;
    if (this.dead || time < this.invulnUntil) return;
    // đòn nhẹ (roi) chỉ cho miễn thương rất ngắn, để không vô tình che chắn cho đòn nặng
    this.invulnUntil = time + (opts.light ? 120 : 500);
    Sfx.hurt();
    this.scene.cameras.main.shake(opts.light ? 50 : 120, opts.light ? 0.002 : 0.006);
    this.spr.setTintFill(0xff4444);
    this.scene.time.delayedCall(90, () => this.spr.clearTint());
    const p = GS.s.player;
    if (opts.sick && !p.sick && Math.random() < opts.sick * sickMul()) {
      p.sick = true;
      toast(this.scene, 'Bạn bị nhiễm bào tử — bị ỐM! (phím Z dùng thuốc)', '#e07ab0');
    }
    if (opts.bleed && !p.bleeding && Math.random() < opts.bleed) {
      p.bleeding = true;
      toast(this.scene, 'Bạn bị thương CHẢY MÁU! (phím Q băng bó)', '#ff6070');
    }
    const taken = dmg * takenMul(WEAPONS[GS.s.current].type === 'melee');
    this.damageRaw(isEndless() ? Math.min(taken, p.maxHp * HIT_CAP) : taken);
  }
}

/** Xóa đạn hết tầm. */
export function updateProjectiles(group, time) {
  for (const b of group.getChildren().slice()) {
    if (time > b.dieAt) b.destroy();
  }
}
