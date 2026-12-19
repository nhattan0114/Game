// Màn hình chính + cốt truyện mở đầu.
import { DIFFS, diff } from '../data/difficulty.js';
import Phaser from 'phaser';
import { GS } from '../systems/GameState.js';
import { bestNights } from '../systems/Records.js';
import { txt, button, panel } from '../ui/Panel.js';
import { Sfx } from '../systems/Sfx.js';

const STORY = [
  'Thành phố của chúng tôi từng yên bình…',
  'Cho đến khi một tổ chức ngầm lén thử nghiệm hóa chất biến đổi gen lên cây cối trong phòng thí nghiệm bỏ hoang ở rìa phố.',
  'Chỉ sau một đêm, cây cỏ trỗi dậy. Ban ngày chúng ngủ im. Khi màn đêm buông xuống, chúng bò ra săn mồi và phá nát mọi thứ.',
  'Chính phủ hứa sẽ gửi trực thăng giải cứu sau 10 ngày.',
  'Tôi là trụ cột của gia đình. Vợ tôi, đứa con nhỏ và chú chó Mực đều trông cậy vào tôi.',
  'Ban ngày: ra phố tìm thức ăn, nước uống, thuốc men, vũ khí và vật liệu.\nBan đêm: gia cố nhà, trang bị cho cả nhà và chống trả.\n\nPhải sống sót 10 ngày.',
];

// chế độ Sinh tồn: không ai tới cứu
const ENDLESS_STORY = [
  ...STORY.slice(0, 3),
  'Chính phủ hứa gửi trực thăng sau 10 ngày. Radio vừa báo: sẽ không có chuyến nào cả.',
  STORY[4],
  STORY[5].replace('Phải sống sót 10 ngày.', 'Không có ngày kết thúc. Hãy trụ càng lâu càng tốt.'),
];

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    this.registry.set('mode', 'menu');
    this.drawBackdrop();
    txt(this, 480, 96, 'THE LAST HEDGE', 64, '#a7f070', { strokeThickness: 10 }).setOrigin(0.5);
    txt(this, 480, 150, '10 Đêm Xanh', 22, '#ffcd75').setOrigin(0.5);
    txt(this, 480, 184, 'Sinh tồn giữa thành phố bị thực vật đột biến xâm chiếm', 18, '#e0e0e0').setOrigin(0.5);

    let y = 250;
    if (GS.hasSave() && GS.load()) {
      button(this, 350, y, 260, 44, `Tiếp tục (Ngày ${GS.s.day}${GS.s.phase === 'dusk' ? ', tối' : ''} · ${diff().name})`, () => this.scene.start(GS.resumeScene()), { size: 16, color: 0x2d6a3a, hover: 0x3d8a4a });
      y += 60;
    }
    // đang có ván lưu thì phải bấm hai lần, tránh lỡ tay xóa mất
    let sure = !GS.hasSave();
    const fresh = button(this, 380, y, 200, 44, 'Trò chơi mới', () => {
      if (sure) { this.pickDiff(); return; }
      sure = true;
      fresh.label.setText('Xóa ván cũ, chơi lại?');
      this.time.delayedCall(4000, () => { sure = false; fresh.label.setText('Trò chơi mới'); });
    }, { size: 16 });
    txt(this, 480, 500, 'Mẹo: thêm ?debug=1 vào địa chỉ để bật phím thử nghiệm (N, G, K, H, L)', 12, '#566c86').setOrigin(0.5);
  }

  drawBackdrop() {
    this.add.rectangle(0, 0, 960, 540, 0x0f1420).setOrigin(0);
    // bóng thành phố
    const g = this.add.graphics();
    let x = 0;
    while (x < 960) {
      const w = Phaser.Math.Between(40, 90);
      const h = Phaser.Math.Between(80, 220);
      g.fillStyle(0x1a2232, 1).fillRect(x, 420 - h, w, h);
      for (let wy = 420 - h + 10; wy < 410; wy += 16) {
        for (let wx = x + 6; wx < x + w - 8; wx += 12) {
          if (Math.random() < 0.15) g.fillStyle(0xffcd75, 0.6).fillRect(wx, wy, 5, 7);
        }
      }
      x += w + 2;
    }
    g.fillStyle(0x10301a, 1).fillRect(0, 420, 960, 120);
    // dây leo khổng lồ
    for (let i = 0; i < 9; i++) {
      const vx = Phaser.Math.Between(0, 960);
      const s = this.add.image(vx, 430, 'e_vine').setScale(Phaser.Math.Between(4, 8)).setOrigin(0.5, 1).setTint(0x206030);
      this.tweens.add({ targets: s, angle: { from: -4, to: 4 }, duration: 1500 + i * 200, yoyo: true, repeat: -1 });
    }
    const p = this.add.image(480, 430, 'player_0').setScale(5).setOrigin(0.5, 1);
    this.add.image(430, 430, 'wife_0').setScale(5).setOrigin(0.5, 1);
    this.add.image(530, 430, 'child_0').setScale(5).setOrigin(0.5, 1);
    this.add.image(580, 430, 'dog_0').setScale(5).setOrigin(0.5, 1);
    p.setDepth(1);
    this.add.rectangle(0, 0, 960, 540, 0x000000, 0.35).setOrigin(0);
  }

  /** Chọn mức độ khó. Chưa bấm chọn thì ván cũ vẫn còn. */
  pickDiff() {
    const layer = this.add.container(0, 0).setDepth(90);
    layer.add(this.add.rectangle(0, 0, 960, 540, 0x05070b, 0.88).setOrigin(0).setInteractive());
    layer.add(txt(this, 480, 50, 'CHỌN MỨC ĐỘ', 30, '#ffcd75').setOrigin(0.5));
    layer.add(txt(this, 480, 84, 'Giữ nguyên tới hết ván, không đổi giữa chừng được. Rê chuột vào nút i để xem chi tiết.', 13, '#94b0c2').setOrigin(0.5));
    const start = (id) => { this.input.keyboard.off('keydown-ESC', back); this.showStory(id); };
    Object.entries(DIFFS).filter(([, d]) => !d.endless).forEach(([id, d], i) => {
      const x = 105 + i * 255;
      layer.add(panel(this, x, 112, 240, 170));
      layer.add(txt(this, x + 120, 130, d.name, 28, d.color).setOrigin(0.5, 0));
      layer.add(txt(this, x + 120, 178, d.note, 14, '#c8d8ff').setOrigin(0.5, 0));
      layer.add(button(this, x + 20, 226, 200, 40, `Chơi mức ${d.name}`, () => start(id), { size: 15, color: 0x2d6a3a, hover: 0x3d8a4a }));
      this.diffInfo(layer, d, x + 218, 134, i === 2 ? x - 255 : x + 255, 112);
    });
    // chế độ riêng, nằm dưới ba mức độ
    const d = DIFFS.survival;
    const best = bestNights();
    layer.add(panel(this, 105, 300, 750, 124, 0x10222a, 0.96, 0x3a7a8a));
    layer.add(txt(this, 129, 314, `CHẾ ĐỘ ${d.name.toUpperCase()}`, 24, d.color));
    layer.add(txt(this, 129, 348, `${d.note}\nMẸ CÂY quay lại mỗi 5 đêm. Vũ khí lên tới cấp ${d.weaponMax}, mở hiệu ứng đặc biệt.\n${best ? `Kỷ lục: ${best} đêm` : 'Chưa có kỷ lục'}`, 14, '#c8d8ff', { lineSpacing: 4 }));
    layer.add(button(this, 655, 366, 180, 40, 'Chơi Sinh tồn', () => start('survival'), { size: 15, color: 0x2a5a6a, hover: 0x3a7a8a }));
    this.diffInfo(layer, d, 833, 322, 575, 40);
    const back = () => { this.input.keyboard.off('keydown-ESC', back); layer.destroy(true); };
    layer.add(button(this, 400, 452, 160, 34, 'Quay lại (Esc)', back, { size: 14 }));
    this.input.keyboard.on('keydown-ESC', back);
  }

  /** Nút "i" ở góc thẻ: rê chuột vào thì hiện các con số của mức độ ở thẻ bên cạnh. */
  diffInfo(layer, d, dotX, dotY, tipX, tipY) {
    const pct = (v) => `${Math.round(v * 100)}%`;
    const rows = [['Máu quái', pct(d.hp)], ['Sát thương quái', pct(d.dmg)], ['Đồ lục được', pct(d.loot)], ['Gặp linh kiện', pct(d.odds.parts / DIFFS.easy.odds.parts)], ['Chỗ đã lục có đồ lại', pct(d.restock)], ['Giá mua, Radio', pct(d.price)], ['Cất đồ về nhà', `${d.stashMin} phút`], ['Cấp vũ khí tối đa', String(d.weaponMax)]];
    const tip = this.add.container(tipX, tipY).setVisible(false);
    tip.add(panel(this, 0, 0, 240, 270, 0x0b0d12, 1, 0xffcd75));
    tip.add(txt(this, 120, 16, `Chi tiết: ${d.name}`, 16, d.color).setOrigin(0.5, 0));
    rows.forEach(([k, v], r) => {
      tip.add(txt(this, 16, 54 + r * 25, k, 13, '#94b0c2'));
      tip.add(txt(this, 224, 54 + r * 25, v, 13).setOrigin(1, 0));
    });
    const dot = this.add.circle(dotX, dotY, 12, 0x2b3a55).setStrokeStyle(2, 0x94b0c2).setInteractive({ useHandCursor: true });
    layer.add([dot, txt(this, dotX, dotY, 'i', 15).setOrigin(0.5), tip]);
    dot.on('pointerover', () => { layer.bringToTop(tip); tip.setVisible(true); dot.setFillStyle(0x3d5480); });
    dot.on('pointerout', () => { tip.setVisible(false); dot.setFillStyle(0x2b3a55); });
  }

  showStory(diffId) {
    Sfx.click();
    GS.newGame(diffId);
    const layer = this.add.container(0, 0).setDepth(100);
    layer.add(this.add.rectangle(0, 0, 960, 540, 0x05070b, 1).setOrigin(0).setInteractive());
    const t = txt(this, 480, 250, '', 22, '#ffffff', { wordWrap: { width: 760 }, align: 'center', lineSpacing: 8 }).setOrigin(0.5);
    const hint = txt(this, 480, 480, 'Nhấp chuột để tiếp tục  ·  Esc: bỏ qua', 14, '#94b0c2').setOrigin(0.5);
    layer.add([t, hint]);
    const story = DIFFS[diffId].endless ? ENDLESS_STORY : STORY;
    let i = 0;
    const show = () => {
      t.setText(story[i]).setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, duration: 400 });
    };
    show();
    const next = () => {
      i++;
      Sfx.click();
      if (i >= STORY.length) {
        this.input.off('pointerdown', next);
        this.scene.start('Home');
        return;
      }
      show();
    };
    this.time.delayedCall(100, () => this.input.on('pointerdown', next));
    this.input.keyboard.once('keydown-ESC', () => { this.input.off('pointerdown', next); this.scene.start('Home'); });
  }
}
