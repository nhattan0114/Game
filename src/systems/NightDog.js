// Ban đêm: chó Mực canh sân — cắn quái, nghe lệnh xông lên / lui về, vào chuồng hồi sức.
import Phaser from 'phaser';
import { GS } from './GameState.js';
import { W } from '../data/night.js';
import { dogDmgMul, dogSpeedMul, dogStuns, dogAlpha, dogTex } from './Family.js';
import { workMul } from './Condition.js';
import { Sfx } from './Sfx.js';
import { fxDogBite, fxArmorSpark } from './PixelFx.js';
import { toast, floatText } from '../ui/Panel.js';

const DOG_HOME = { x: 126, y: 176 };
const KENNEL = { x: 124, y: 54 }; // chuồng của Mực ở góc sân trên
const DOG_IN_HOUSE = { x: 26, y: 200 }; // chỗ Mực nằm khi gục mà chưa có chuồng

export class NightDog {
  constructor(scene, openings) {
    this.scene = scene;
    this.openings = openings;
    this.revived = false; // đã gượng dậy đêm nay chưa (đầu đàn)
    this.key = dogTex(); // sprite theo trang bị: vòng cổ gai, áo giáp
    this.spr = scene.physics.add.sprite(DOG_HOME.x, DOG_HOME.y, `${this.key}_0`);
    this.spr.body.setSize(10, 6).setOffset(3, 10);
    this.spr.lastBite = 0;
    // 'field' (ngoài sân), 'kennel' (nghỉ trong chuồng), 'house' (gục, nằm trong nhà)
    this.state = 'field';
    this.mode = 'attack'; // 'attack' xông lên | 'back' lui về
    const { house, family } = GS.s;
    if (house.kennel) scene.add.image(KENNEL.x, KENNEL.y, 'kennel').setDepth(KENNEL.y + 6);
    if (family.dog.down) {
      if (house.kennel) this.toKennel(true);
      else this.toHouse(true);
    }
  }

  get x() { return this.spr.x; }

  get y() { return this.spr.y; }

  /** Dòng trạng thái của Mực trên HUD. */
  statusLine() {
    const dog = GS.s.family.dog;
    if (this.state === 'house') return 'Mực: gục';
    const doing = this.state === 'kennel' ? 'trong chuồng' : this.mode === 'attack' ? 'xông lên' : 'giữ cửa';
    return `Mực ${Math.ceil(dog.hp)}/${dog.maxHp} ${doing} [C]`;
  }

  targetable() {
    return this.state === 'field' && this.spr.body.enable;
  }

  toggleMode() {
    if (this.scene.ending) return;
    this.mode = this.mode === 'attack' ? 'back' : 'attack';
    const kennel = !!GS.s.house.kennel;
    const msg = this.mode === 'attack'
      ? 'Mực: XÔNG LÊN! (cắn quái ngoài sân)'
      : kennel ? 'Mực: LUI VỀ chuồng nghỉ, hồi máu.' : 'Mực: LUI VỀ giữ trước cửa (chỉ cắn quái sát nhà).';
    toast(this.scene, msg, '#c8d8ff');
    Sfx.click?.();
  }

  /** Mực vào chuồng: không bị tấn công, hồi máu dần. */
  toKennel(instant = false) {
    const spr = this.spr;
    this.state = 'kennel';
    spr.setVelocity(0, 0);
    spr.body.enable = false;
    spr.anims.stop();
    spr.setTexture(`${this.key}_0`).setFlipX(false);
    const dest = { x: KENNEL.x, y: KENNEL.y + 9 };
    if (instant) spr.setPosition(dest.x, dest.y);
    else this.scene.tweens.add({ targets: spr, x: dest.x, y: dest.y, duration: 700 });
    spr.setDepth(KENNEL.y + 7);
    this.look();
  }

  leaveKennel() {
    this.state = 'field';
    this.spr.body.enable = true;
    this.spr.setPosition(KENNEL.x + 12, KENNEL.y + 14);
    this.look();
    toast(this.scene, 'Mực rời chuồng, lao ra sân!', '#a7f070');
  }

  /** Không có chuồng: Mực gục thì lết vào nằm trong nhà tới sáng. */
  toHouse(instant = false) {
    const spr = this.spr;
    this.state = 'house';
    spr.setVelocity(0, 0);
    spr.body.enable = false;
    spr.anims.stop();
    if (instant) spr.setPosition(DOG_IN_HOUSE.x, DOG_IN_HOUSE.y);
    else {
      this.scene.tweens.chain({ targets: spr, tweens: [
        { x: this.openings.door.ax, y: this.openings.door.ay, duration: 400 },
        { x: DOG_IN_HOUSE.x, y: DOG_IN_HOUSE.y, duration: 700 },
      ] });
    }
    spr.setDepth(DOG_IN_HOUSE.y);
    this.look();
  }

  look() {
    const down = GS.s.family.dog.down;
    this.spr.setTint(down ? 0x666666 : 0xffffff).setAngle(down && this.state === 'house' ? 90 : 0);
  }

  hurt(dmg) {
    if (!this.targetable()) return;
    const dog = GS.s.family.dog;
    dog.hp = Math.max(0, dog.hp - dmg);
    if (GS.s.dogGear.armor) { fxArmorSpark(this.scene, this.spr.x, this.spr.y + 2); Sfx.clang(); }
    this.spr.setTintFill(GS.s.dogGear.armor ? 0xe8f4ff : 0xff4444);
    this.scene.time.delayedCall(90, () => this.look());
    if (dog.hp <= 0 && dogAlpha() && !this.revived) {
      this.revived = true;
      dog.hp = Math.round(dog.maxHp * 0.5);
      toast(this.scene, 'Chó Mực gượng dậy, gầm gừ lao vào tiếp!', '#a7f070');
      floatText(this.scene, this.spr.x, this.spr.y - 10, 'Gượng dậy!', '#a7f070');
      return;
    }
    if (dog.hp <= 0) {
      dog.down = true;
      if (GS.s.house.kennel) {
        toast(this.scene, 'Mực bị thương nặng, lết về chuồng nghỉ! Hồi đủ sức sẽ quay lại.', '#ff6070');
        this.toKennel();
      } else {
        toast(this.scene, 'Mực bị thương nặng, lết vào nhà nằm! (Xây chuồng để Mực hồi sức trong đêm)', '#ff6070');
        this.toHouse();
      }
    }
  }

  update(time, delta) {
    const s = GS.s;
    const dog = s.family.dog;
    const spr = this.spr;
    if (this.state === 'house') return;
    if (this.state === 'kennel') {
      // nghỉ trong chuồng: hồi 4 máu/giây
      dog.hp = Math.min(dog.maxHp, dog.hp + (4 * delta) / 1000);
      if (dog.down && dog.hp >= dog.maxHp * 0.6) {
        dog.down = false;
        this.look();
        toast(this.scene, 'Mực đã hồi sức trong chuồng.', '#a7f070');
      }
      if (!dog.down && this.mode === 'attack' && dog.hp >= dog.maxHp * 0.6) this.leaveKennel();
      return;
    }
    if (!spr.body.enable) return;
    spr.setDepth(spr.y);
    const back = this.mode === 'back';
    if (back && s.house.kennel) {
      // lui về chuồng
      const d = Phaser.Math.Distance.Between(spr.x, spr.y, KENNEL.x, KENNEL.y + 9);
      if (d < 6) { this.toKennel(true); return; }
      const a = Math.atan2(KENNEL.y + 9 - spr.y, KENNEL.x - spr.x);
      spr.setVelocity(Math.cos(a) * 95 * dogSpeedMul(), Math.sin(a) * 95 * dogSpeedMul());
      spr.setFlipX(Math.cos(a) < 0);
      spr.anims.play(`${this.key}_walk`, true);
      return;
    }
    let target = null;
    let bd = Infinity;
    for (const e of this.scene.enemies.getChildren()) {
      if (e.dying || e.emerging || e.flying || e.kind === 'storm') continue; // quái bay: Mực không với tới
      if (back) {
        // giữ cửa: chỉ cắn quái sát mặt tiền
        if (Phaser.Math.Distance.Between(e.x, e.y, DOG_HOME.x, DOG_HOME.y) > 50) continue;
      } else if (e.x > (dogAlpha() ? W : 290)) continue; // chó chỉ canh khoảng sân sát nhà (đầu đàn: cả sân)
      const d = Phaser.Math.Distance.Between(e.x, e.y, spr.x, spr.y);
      if (d < bd) { bd = d; target = e; }
    }
    let tx = DOG_HOME.x;
    let ty = DOG_HOME.y;
    if (target) { tx = target.x; ty = target.y; }
    const d = Phaser.Math.Distance.Between(spr.x, spr.y, tx, ty);
    if (target && d < target.def.r + 10) {
      spr.setVelocity(0, 0);
      if (time - spr.lastBite > 700) {
        spr.lastBite = time;
        const a = Math.atan2(ty - spr.y, tx - spr.x);
        this.biteFx(target, a);
        this.scene.damageEnemy(target, (s.dogGear.collar ? 16 : 8) * dogDmgMul() * workMul(dog), a, 50, 'ally', 'dog');
        if (dogStuns() && target.active && !target.dying) target.stunUntil = Math.max(target.stunUntil || 0, time + 500);
      }
    } else if (d > 4) {
      const wp = this.scene.waypoint(spr, tx, ty);
      const a = Math.atan2(wp.y - spr.y, wp.x - spr.x);
      spr.setVelocity(Math.cos(a) * 95 * dogSpeedMul(), Math.sin(a) * 95 * dogSpeedMul());
      spr.setFlipX(Math.cos(a) < 0);
      spr.anims.play(`${this.key}_walk`, true);
      return;
    } else spr.setVelocity(0, 0);
    spr.anims.stop();
  }

  /** Mực chồm tới ngoạm: há miệng, lao người, vết cào cắn trên quái. */
  biteFx(target, a) {
    const spr = this.spr;
    spr.anims.stop();
    spr.setTexture(`${this.key}_bite`).setFlipX(Math.cos(a) < 0);
    this.scene.time.delayedCall(190, () => { if (spr.texture.key.endsWith('_bite')) spr.setTexture(`${this.key}_0`); });
    this.scene.tweens.add({ targets: spr, x: spr.x + Math.cos(a) * 7, y: spr.y + Math.sin(a) * 5, duration: 70, yoyo: true, ease: 'Quad.easeOut' });
    fxDogBite(this.scene, target.x, target.y, a, GS.s.dogGear.collar);
    Sfx.bite();
  }
}
