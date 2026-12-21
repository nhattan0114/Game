// Kết thúc: được giải cứu (thắng) hoặc thất bại.
import { isEndless, modeText } from '../data/difficulty.js';
import { bestNights } from '../systems/Records.js';
import Phaser from 'phaser';
import { GS } from '../systems/GameState.js';
import { txt, button } from '../ui/Panel.js';
import { Sfx } from '../systems/Sfx.js';

export class EndScene extends Phaser.Scene {
  constructor() { super('End'); }

  init(data) {
    this.win = !!data.win;
    this.reason = data.reason || '';
  }

  create() {
    this.registry.set('mode', 'end');
    const s = GS.s;
    if (this.win) this.victory(s);
    else this.defeat(s);
  }

  victory(s) {
    Sfx.win();
    this.add.rectangle(0, 0, 960, 540, 0xf0b070).setOrigin(0);
    this.add.rectangle(0, 270, 960, 270, 0xe08060).setOrigin(0);
    const g = this.add.graphics();
    let x = 0;
    while (x < 960) {
      const w = Phaser.Math.Between(50, 100);
      const h = Phaser.Math.Between(80, 200);
      g.fillStyle(0x6a3a4a, 1).fillRect(x, 400 - h, w, h);
      x += w + 4;
    }
    g.fillStyle(0x3f5a2f, 1).fillRect(0, 400, 960, 140);
    // gia đình
    ['wife_0', 'player_0', 'child_0', 'dog_0'].forEach((k, i) => {
      const img = this.add.image(360 + i * 60, 470, k).setScale(4).setOrigin(0.5, 1);
      this.tweens.add({ targets: img, y: 462, duration: 300 + i * 40, yoyo: true, repeat: -1 });
    });
    // trực thăng hạ cánh
    const heli = this.add.image(1100, 120, 'heli').setScale(5);
    const rotor = this.add.rectangle(1100, 120 - 60, 300, 6, 0x1a1c2c);
    this.tweens.add({ targets: [heli, rotor], x: 640, duration: 3000, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: heli, y: 330, delay: 2600, duration: 2000, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: rotor, y: 270, delay: 2600, duration: 2000, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: rotor, scaleX: 0.2, duration: 80, yoyo: true, repeat: -1 });

    txt(this, 480, 40, 'ĐƯỢC GIẢI CỨU!', 54, '#ffffff', { strokeThickness: 10 }).setOrigin(0.5, 0);
    txt(this, 480, 112, 'Sáng ngày thứ 11, trực thăng của chính phủ đáp xuống trước cửa nhà.\nCả gia đình đã cùng nhau sống sót qua 10 đêm kinh hoàng.', 18, '#ffffff', { align: 'center' }).setOrigin(0.5, 0);
    txt(this, 480, 176, `${modeText()}   ·   Cây quái đã hạ: ${s.stats.kills}   ·   Vàng kiếm được: ${s.stats.goldEarned}   ·   Lần lục soát: ${s.stats.looted}`, 15, '#ffcd75').setOrigin(0.5, 0);
    button(this, 380, 210, 200, 40, 'Chơi lại', () => { GS.clear(); this.scene.start('Menu'); }, { size: 16, color: 0x2d6a3a, hover: 0x3d8a4a });
  }

  defeat(s) {
    Sfx.lose();
    this.add.rectangle(0, 0, 960, 540, 0x0a0608).setOrigin(0);
    for (let i = 0; i < 14; i++) {
      const v = this.add.image(Phaser.Math.Between(0, 960), 540, Phaser.Utils.Array.GetRandom(['e_vine', 'e_brute', 'e_spitter'])).setScale(Phaser.Math.Between(4, 9)).setOrigin(0.5, 1).setTint(0x2a4a2a).setAlpha(0.7);
      this.tweens.add({ targets: v, angle: { from: -3, to: 3 }, duration: 1200 + i * 90, yoyo: true, repeat: -1 });
    }
    txt(this, 480, 120, 'THẤT BẠI', 60, '#b13e53', { strokeThickness: 10 }).setOrigin(0.5);
    txt(this, 480, 200, this.reason, 20, '#ffffff', { wordWrap: { width: 760 }, align: 'center' }).setOrigin(0.5);
    const nights = s.day - 1;
    const best = bestNights();
    const tries = s.retries ? ` Đã thử lại ${s.retries} lần.` : '';
    txt(this, 480, 250, isEndless()
      ? `${modeText()}: trụ được ${nights} đêm, ${nights && nights >= best ? 'KỶ LỤC CỦA BẠN!' : `kỷ lục ${best}.`} Cây quái đã hạ: ${s.stats.kills}.${tries}`
      : `${modeText()}. Bạn đã trụ được tới ngày ${s.day}. Cây quái đã hạ: ${s.stats.kills}.`, 16, '#c8d8ff').setOrigin(0.5);
    const hasSave = GS.hasSave();
    this.saved = s.phase;
    button(this, 280, 300, 190, 42, 'Chơi lại từ đầu', () => { GS.clear(); this.scene.start('Menu'); }, { size: 15 });
    button(this, 490, 300, 190, 42, hasSave ? (this.saved === 'dusk' ? 'Thử lại đêm nay' : 'Tải lại sáng nay') : 'Về menu', () => {
      if (hasSave && GS.load()) {
        GS.s.retries = (GS.s.retries || 0) + 1;
        GS.save();
        this.scene.start(GS.resumeScene());
      } else this.scene.start('Menu');
    }, { size: 15, color: 0x2d6a3a, hover: 0x3d8a4a });
  }
}
