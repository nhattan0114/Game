// Quái cây đột biến (lớp dùng chung cho thành phố và ban đêm).
import { diff, finale } from '../data/difficulty.js';
import Phaser from 'phaser';
import { ELITES, ELITE_GOLD, ENEMIES, SKILLS, bossHp, dayScale, skillTier } from '../data/enemies.js';
import { Sfx } from './Sfx.js';
import { FONT } from '../ui/Panel.js';
import { fxPlantDeath, fxThorns } from './PixelFx.js';

// hệ số của cây quái trong đêm trăng rằm (gold: thưởng thêm cho xứng)
export const MOON = { hp: 1.3, dmg: 1.2, speed: 1.2, dash: 3.2, gold: 1.5, tint: 0xd8a0ff };
/** Hệ số trăng rằm theo mức độ: Thường và Khó chỉ cộng một phần. */
export const moonMul = (key) => 1 + (MOON[key] - 1) * (diff().moon ?? 1);

/** Vàng (và KN) nhận được khi hạ một cây. */
export function goldOf(e) {
  return Math.round(e.def.gold * (e.moon ? MOON.gold : 1) * (e.elite ? ELITE_GOLD : 1));
}

const CHILL_TINT = 0x66b8ff;

// màu số sát thương theo nguồn gây ra
const DMG_STYLE = {
  player: { color: '#ffffff', size: 8 },
  fire: { color: '#ff9a3c', size: 8 },
  crit: { color: '#ff5050', size: 10 },
  ally: { color: '#9ad8ff', size: 7 },
  trap: { color: '#d8b070', size: 7 },
  venom: { color: '#b8f05a', size: 7 },
};

/**
 * Hiện số sát thương trên đầu quái. Các đòn liên tiếp (shotgun nhiều viên, súng phun lửa)
 * trong ~0.35s được cộng dồn vào cùng một con số để dễ so sánh sức mạnh vũ khí.
 */
function showDamage(scene, e, dmg, src) {
  const st = DMG_STYLE[src] || DMG_STYLE.player;
  const now = scene.time.now;
  e._dmgTxt = e._dmgTxt || {};
  let d = e._dmgTxt[src];
  const top = e.y - e.displayHeight / 2 - 3;
  if (d && d.t.active && now - d.at < 350) {
    d.sum += dmg;
    d.at = now;
    scene.tweens.killTweensOf(d.t);
    d.t.setAlpha(1).setPosition(e.x + d.dx, top).setText(String(Math.max(1, Math.round(d.sum))));
  } else {
    const dx = (Math.random() - 0.5) * 10 + (src === 'player' ? 0 : 6);
    const t = scene.add.text(e.x + dx, top, String(Math.max(1, Math.round(dmg))), {
      fontFamily: FONT, fontSize: `${st.size}px`, color: st.color, stroke: '#0b0d12', strokeThickness: 2, resolution: 4,
    }).setOrigin(0.5, 1).setDepth(20001);
    d = { t, sum: dmg, at: now, dx };
    e._dmgTxt[src] = d;
  }
  const big = d.sum >= 30;
  d.t.setFontSize(big ? st.size + 3 : st.size).setColor(big && src === 'player' ? '#ffcd75' : st.color);
  scene.tweens.add({
    targets: d.t, y: top - 14, alpha: 0, delay: 250, duration: 650, ease: 'Cubic.easeOut',
    onComplete: () => d.t.destroy(),
  });
}

export class Plant extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, type, day) {
    const def = ENEMIES[type];
    const tier = skillTier(type, day);
    super(scene, x, y, SKILLS[type] && tier >= SKILLS[type].evo ? `${def.tex}2` : def.tex);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.def = def;
    this.kind = type;
    this.tier = tier; // bậc kỹ năng đã mở theo ngày
    this.nextSkill = scene.time.now + 500 + Math.random() * 1500;
    this.nextThrow = scene.time.now + 2000 + Math.random() * 4000;
    this.shots = 0;
    const sc = dayScale(day);
    const df = diff();
    let hp = def.hp * sc.hp;
    if (def.boss) hp = def.hp * bossHp(day) * finale(day, 'boss');
    // đêm trăng rằm: cây khỏe, nhanh, đánh đau hơn và biết lao tới vồ (xem NightScene.updateMoon)
    this.moon = !!scene.fullMoon;
    if (this.moon) hp *= moonMul('hp');
    this.maxHp = this.hp = Math.round(hp * df.hp);
    this.baseDmgMul = sc.dmg * df.dmg * (this.moon ? moonMul('dmg') : 1);
    if (this.moon) this.setTint(MOON.tint);
    this.body.setCircle(def.r, this.width / 2 - def.r, this.height / 2 - def.r);
    this.stunUntil = 0;
    this.wetUntil = 0; // ướt vì súng nước: không bắt lửa
    this.chillUntil = 0;
    this.chillMul = 1;
    this.weakUntil = 0; // đánh yếu đi vì Lõi Băng
    this.weakMul = 1;
    this.venom = 0; // lượng độc còn ngấm trong người (Lõi Độc)
    this.nextVenom = 0;
    this.castUntil = 0;
    this.nextStrike = 0;
    this.dashUntil = 0;
    this.lastHit = 0;
    this.lastShot = 0;
    this.burnUntil = 0;
    this.dying = false;
    this.elite = null; // một mục trong ELITES, xem makeElite
    this.taken = 1;
    this.hurtAt = 0;
    this.wob = scene.tweens.add({
      targets: this, scaleX: 1.08, scaleY: 0.93, yoyo: true, repeat: -1,
      duration: 280 + Math.random() * 220,
    });
  }

  /** Hệ số sát thương lúc này, mọi đòn của quái đều nhân với nó. */
  get dmgMul() {
    // quái đã bị xóa vẫn có thể còn khúc gỗ đang bay: lúc đó không còn scene
    return this.baseDmgMul * (this.scene?.time.now < this.weakUntil ? this.weakMul : 1);
  }

  /** Làm chậm tới lúc `until`; đang chậm sẵn thì giữ mức chậm mạnh hơn. weak: phần sức đánh còn lại (Lõi Băng). */
  chill(until, mul, weak = 1) {
    if (weak < 1) { this.weakUntil = until; this.weakMul = weak; }
    this.chillMul = this.scene.time.now < this.chillUntil ? Math.min(this.chillMul, mul) : mul;
    this.chillUntil = until;
    this.updateChill(this.scene.time.now);
  }

  /** Màu của cây khi không chớp trúng đòn: đang chậm thì xanh lam, đêm trăng rằm thì tím. */
  restTint() {
    if (this.chillMark) this.setTint(CHILL_TINT);
    else if (this.moon) this.setTint(MOON.tint);
    else this.clearTint();
  }

  /** Gọi mỗi khung hình: quái đang bị làm chậm có màu xanh và vũng băng dưới chân, hết chậm thì gỡ. */
  updateChill(time) {
    if (time < this.chillUntil && !this.dying) {
      if (!this.chillMark) {
        const mark = this.chillMark = this.scene.add.ellipse(this.x, this.y, this.def.r * 2.6, this.def.r * 1.1, 0x73d8ff, 0.45)
          .setStrokeStyle(1, 0xd8f4ff, 0.9).setDepth(3);
        this.once('destroy', () => mark.destroy());
        this.setTint(CHILL_TINT);
      }
      this.chillMark.setPosition(this.x, this.y + this.def.r);
    } else if (this.chillMark) {
      this.chillMark.destroy();
      this.chillMark = null;
      if (!this.dying) this.restTint();
    }
  }

  /** Biến thành quái tinh nhuệ: thêm hệ số và hào quang, hành vi giữ nguyên. */
  makeElite(id) {
    const el = this.elite = ELITES[id];
    this.maxHp = this.hp = Math.round(this.hp * el.hp);
    this.taken = el.taken || 1;
    const glow = this.scene.add.image(this.x, this.y, 'light').setBlendMode('ADD').setDepth(10001).setTint(el.color);
    this.eliteGlow = glow;
    this.once('destroy', () => glow.destroy());
  }

  /** Mỗi khung hình: hào quang bám theo, loài tái sinh hồi máu nếu không bị cháy, độc hay vừa trúng đòn. */
  updateElite(time, dtSec) {
    const { elite, eliteGlow } = this;
    eliteGlow.setPosition(this.x, this.y).setScale((this.def.r / 6) * (0.36 + Math.sin(time / 160) * 0.03)).setAlpha(0.38 * this.alpha);
    if (elite.regen && time - this.hurtAt > 1200 && time > this.burnUntil && !this.venom) {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * elite.regen * dtSec);
    }
  }

  speedMul(time) {
    let m = this.elite?.speed || 1;
    if (this.moon) m *= moonMul('speed');
    if (time < this.dashUntil) m *= MOON.dash;
    if (time < this.chillUntil) m *= this.chillMul;
    return m;
  }
}

/**
 * Gây sát thương cho cây. src: player | ally | trap | fire (màu số sát thương). Trả về true nếu cây chết.
 */
export function hitPlant(scene, e, dmg, angle, knock = 0, src = 'player') {
  if (!e.active || e.dying) return false;
  dmg *= e.taken;
  e.hp -= dmg;
  e.hurtAt = scene.time.now;
  showDamage(scene, e, dmg, src);
  e.setTintFill(0xffffff);
  scene.time.delayedCall(60, () => e.active && !e.dying && e.restTint());
  if (knock && !e.def.heavy) {
    e.setVelocity(Math.cos(angle) * knock, Math.sin(angle) * knock);
    e.stunUntil = scene.time.now + 140;
  } else if (knock && e.def.heavy && !e.def.boss) {
    e.setVelocity(Math.cos(angle) * knock * 0.3, Math.sin(angle) * knock * 0.3);
    e.stunUntil = scene.time.now + 80;
  }
  scene.leafFx?.explode(3, e.x, e.y);
  if (e.hp <= 0) {
    killPlant(scene, e);
    return true;
  }
  Sfx.hit();
  return false;
}

/**
 * Đòn riêng của Rễ ngầm: đất nứt ở chỗ mục tiêu đứng (báo trước ~0.5s, né được) rồi gai gỗ trồi lên.
 * onHit(inArea) được gọi lúc gai mọc; inArea(x, y) cho biết một điểm có nằm trong vùng trúng không.
 */
export function rootStrike(scene, e, tx, ty, onHit) {
  const now = scene.time.now;
  e.castUntil = now + 750;
  e.nextStrike = now + 2000 + Math.random() * 500;
  e.setVelocity(0, 0);
  const dir = tx < e.x ? -1 : 1;
  scene.dirtFx.explode(6, e.x, e.y + 5);
  // vết nứt lan rộng dưới chân mục tiêu
  const g = scene.add.graphics({ x: tx, y: ty }).setDepth(3);
  g.fillStyle(0x1a0e08, 0.55).fillEllipse(0, 0, 38, 14);
  g.lineStyle(1, 0xef7d57, 0.9).strokeEllipse(0, 0, 38, 14);
  g.lineStyle(1, 0x1a0e08, 1);
  for (const [a, b, c, d] of [[0, 0, -15, -3], [0, 0, 13, 3], [0, 0, 7, -5], [-6, -1, -10, 4]]) g.lineBetween(a, b, c, d);
  g.setScale(0.3);
  scene.tweens.add({ targets: g, scale: 1, duration: 420 });
  for (const t of [150, 320]) scene.time.delayedCall(t, () => scene.dirtFx.explode(3, tx, ty));
  scene.time.delayedCall(480, () => {
    scene.tweens.add({ targets: g, alpha: 0, duration: 500, onComplete: () => g.destroy() });
    if (!e.active || e.dying || scene.ending) return;
    Sfx.roots();
    scene.dirtFx.explode(8, tx, ty);
    fxThorns(scene, tx, ty + 4, dir);
    scene.time.delayedCall(110, () => {
      if (!scene.ending) onHit((x, y) => Math.abs(x - tx) < 20 && Math.abs(y - ty) < 12);
    });
  });
}

export function killPlant(scene, e, wither = false) {
  e.dying = true;
  e.body.enable = false;
  if (!wither) {
    e.onDeath?.();
    e.burst?.(); // Nấm nổ
  }
  e.eliteGlow?.setVisible(false);
  e.chillMark?.setVisible(false);
  e.wob?.stop();
  if (!wither) {
    Sfx.kill();
    scene.leafFx?.explode(e.def.boss ? 40 : 10, e.x, e.y);
    fxPlantDeath(scene, e);
  }
  e.setTint(wither ? 0x5a4a2a : 0x88aa66);
  scene.tweens.add({
    targets: e,
    scaleY: 0.1,
    scaleX: 1.4,
    alpha: 0,
    duration: wither ? 1200 : 300,
    onComplete: () => e.destroy(),
  });
}

/** Vẽ thanh máu cho các cây đang bị thương. */
export function drawPlantBars(g, group) {
  g.clear();
  for (const e of group.getChildren()) {
    if (!e.active || e.dying || (e.hp >= e.maxHp && !e.elite) || e.alpha < 0.5) continue;
    const w = e.def.boss ? 40 : e.def.r * 2 + 4;
    const x = e.x - w / 2;
    const y = e.y - e.displayHeight / 2 - 4;
    if (e.elite) g.fillStyle(e.elite.color, 1).fillRect(x - 1, y - 1, w + 2, 5); // viền theo màu tinh nhuệ
    g.fillStyle(0x1a1c2c, 1).fillRect(x, y, w, 3);
    g.fillStyle(e.def.boss ? 0xe07ab0 : 0xb13e53, 1).fillRect(x + 0.5, y + 0.5, (w - 1) * Math.max(0, e.hp / e.maxHp), 2);
  }
}

/** Bào tử chạm thân người chơi (cả người 16px, không chỉ bàn chân như khung va chạm vật lý). */
export function sporeTouches(sp, p) {
  return Math.abs(sp.x - p.x) < 8 && Math.abs(sp.y - p.y) < 10;
}
