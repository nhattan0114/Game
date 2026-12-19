// Lính gác thuê qua radio: đứng trước mặt tiền nhà bắn quái tới sáng, dùng đạn riêng.
// Đứng ngoài nên bị quái đánh được; hết máu thì rút vào nhà, nghỉ tới sáng.
import Phaser from 'phaser';
import { GS } from './GameState.js';
import { HOUSE_X1 } from '../data/night.js';
import { guardsTonight } from './Radio.js';
import { Sfx } from './Sfx.js';
import { fxMuzzle } from './PixelFx.js';
import { toast, floatText } from '../ui/Panel.js';

// giữa các lỗ thủ, để không đứng chắn chỗ quái phá cửa
const SPOTS = [{ x: 110, y: 178 }, { x: 114, y: 114 }];
const RANGE = 220;
const RATE = 1300; // mỗi lượt một loạt 3 viên
const BURST = 3;
const BURST_GAP = 90;

export class NightGuards {
  constructor(scene) {
    this.scene = scene;
    const hp = 80 + 10 * GS.s.day;
    this.g = scene.add.graphics().setDepth(19003);
    this.list = SPOTS.slice(0, guardsTonight()).map((p, i) => ({
      ...p, hp, maxHp: hp, down: false,
      next: scene.time.now + 1000 + i * 450,
      spr: scene.add.image(p.x, p.y, 'soldier_0').setDepth(p.y),
      gun: scene.add.image(p.x + 4, p.y + 3, 'w_rifle').setOrigin(0.3, 0.5).setDepth(p.y + 1),
    }));
  }

  /** Những người còn đứng gác (quái đánh trúng được). */
  standing() { return this.list.filter((g) => !g.down); }

  hurt(g, dmg) {
    if (g.down) return;
    g.hp = Math.max(0, g.hp - dmg);
    floatText(this.scene, g.x, g.y - 10, `-${Math.round(dmg)}`, '#ff6070');
    g.spr.setTintFill(0xff4444);
    this.scene.time.delayedCall(90, () => { if (g.spr.active) g.spr.clearTint(); });
    if (g.hp > 0) return;
    g.down = true;
    g.gun.setVisible(false);
    toast(this.scene, 'Lính gác bị thương, rút vào nhà!', '#ff6070');
    this.scene.tweens.chain({ targets: g.spr, tweens: [{ x: 104, y: 144, duration: 500 }, { x: 60, y: 190, duration: 700 }] });
  }

  /** Một viên trong loạt đạn: chớp nòng, vệt đạn, vỏ đạn, súng giật. */
  fire(g, e, loud) {
    const { scene } = this;
    if (g.down || scene.ending || !e.active || e.dying) return;
    const a = Math.atan2(e.y - g.y, e.x - g.x);
    const from = { x: g.x + Math.cos(a) * 14, y: g.y + 3 + Math.sin(a) * 14 };
    g.firedAt = scene.time.now;
    scene.family.shoot(from, e, 'b_bullet', (10 + Math.min(10, GS.s.day)) * 0.5, 420, { spread: 0.08 });
    fxMuzzle(scene, 'pistol', from.x, from.y, a);
    const len = Math.min(60, Phaser.Math.Distance.Between(from.x, from.y, e.x, e.y));
    const t = scene.add.graphics().setDepth(10002);
    t.lineStyle(1, 0xffe9a0, 0.8).lineBetween(from.x, from.y, from.x + Math.cos(a) * len, from.y + Math.sin(a) * len);
    scene.tweens.add({ targets: t, alpha: 0, duration: 110, onComplete: () => t.destroy() });
    if (loud) Sfx.shoot();
  }

  update(time) {
    const scene = this.scene;
    for (const g of this.standing()) {
      for (const e of scene.enemies.getChildren()) {
        if (e.dying || e.emerging || e.kind === 'root' || time - (e.lastGuardHit || 0) < 900) continue;
        if (Phaser.Math.Distance.Between(e.x, e.y, g.x, g.y) > e.def.r + 9) continue;
        e.lastGuardHit = time;
        this.hurt(g, e.def.dmg * e.dmgMul * 0.6);
      }
      if (g.down) continue;
      const e = scene.nearestEnemyTo(g.x, g.y, RANGE, (q) => q.x > HOUSE_X1);
      if (!e) continue;
      const a = Math.atan2(e.y - g.y, e.x - g.x);
      const left = Math.abs(a) > Math.PI / 2;
      g.spr.setFlipX(left);
      const kick = Math.max(0, 1 - (time - (g.firedAt ?? -1e9)) / 80) * 3; // súng giật lùi sau mỗi viên
      g.gun.setPosition(g.x + (left ? -3 : 3) - Math.cos(a) * kick, g.y + 3 - Math.sin(a) * kick).setRotation(a).setFlipY(left);
      if (time < g.next) continue;
      g.next = time + RATE;
      for (let i = 0; i < BURST; i++) scene.time.delayedCall(i * BURST_GAP, () => this.fire(g, e, i === 0));
    }
    this.g.clear();
    for (const g of this.standing()) {
      this.g.fillStyle(0x1a1c2c, 1).fillRect(g.x - 8, g.y - 13, 16, 3);
      this.g.fillStyle(0x9ad8ff, 1).fillRect(g.x - 7.5, g.y - 12.5, (15 * g.hp) / g.maxHp, 2);
    }
  }
}
