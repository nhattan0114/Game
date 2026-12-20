// Bảng đổi đồ của người buôn dạo (mở đè lên thành phố, thành phố tạm dừng). Không dùng vàng.
import Phaser from 'phaser';
import { ITEMS } from '../data/items.js';
import { traderToday, tradeBlock, trade, itemsText } from '../systems/Trader.js';
import { txt, button, panel } from '../ui/Panel.js';
import { Sfx } from '../systems/Sfx.js';

const WHY = { done: 'Đã đổi', lack: 'Thiếu đồ', full: 'Balo đầy' };

export class TradeScene extends Phaser.Scene {
  constructor() { super('Trade'); }

  init(data) { this.bag = data.bag; }

  create() {
    this.registry.set('mode', 'shop');
    this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive();
    this.root = this.add.container(0, 0);
    this.msg = '';
    this.refresh();
    for (const k of ['ESC', 'E']) this.input.keyboard.on(`keydown-${k}`, () => this.close());
  }

  close() {
    this.registry.set('mode', 'city');
    this.scene.stop();
    this.scene.resume('City');
  }

  /** Hàng biểu tượng "số lượng × món"; cost: tô đỏ món còn thiếu trong balo. */
  items(add, x, y, map, cost) {
    for (const [k, n] of Object.entries(map)) {
      const have = this.bag.items[k] || 0;
      add(this.add.image(x + 12, y + 14, `i_${k}`).setScale(2));
      add(txt(this, x + 30, y - 2, `${n} ${ITEMS[k].name}`, 14, cost && have < n ? '#ff7a6a' : '#ffffff'));
      if (cost) add(txt(this, x + 30, y + 17, `balo có ${have}`, 11, '#94b0c2'));
      x += 122;
    }
  }

  refresh() {
    const today = traderToday();
    this.root.removeAll(true);
    const add = (o) => { this.root.add(o); return o; };
    add(panel(this, 180, 90, 600, 350));
    add(txt(this, 480, 104, 'NGƯỜI BUÔN DẠO', 22, '#ffcd75').setOrigin(0.5, 0));
    add(txt(this, 480, 136, '"Vàng thì tôi không nhận. Đồ đổi đồ, mỗi món một lần thôi."', 13, '#c8d8ff').setOrigin(0.5, 0));
    add(txt(this, 760, 106, `Balo ${this.bag.weight().toFixed(1)}/${this.bag.cap}`, 13, '#ffcd75').setOrigin(1, 0));
    today.offers.forEach((o, i) => {
      const y = 176 + i * 62;
      const why = tradeBlock(o, this.bag);
      add(this.add.rectangle(200, y - 12, 560, 54, 0x22304a, 0.9).setOrigin(0));
      this.items(add, 212, y, o.cost, true);
      add(txt(this, 478, y + 2, '→', 20, '#ffcd75').setOrigin(0.5, 0));
      this.items(add, 506, y, o.give, false);
      add(button(this, 646, y - 2, 104, 32, why ? WHY[why] : 'Đổi', () => this.deal(o), { size: 14, enabled: !why, color: 0x2d6a3a, hover: 0x3d8a4a }));
    });
    add(txt(this, 480, 366, this.msg || 'Đồ phải có sẵn trong balo. Ở cổng nhà, bấm X để lấy đồ từ kho ra balo.', 12, this.msg ? '#a7f070' : '#94b0c2').setOrigin(0.5, 0));
    add(button(this, 380, 394, 200, 34, 'Rời đi (E / Esc)', () => this.close(), { size: 14, color: 0x5a2a3a, hover: 0x7a3a4a }));
  }

  deal(o) {
    if (!trade(o, this.bag)) return;
    Sfx.coin();
    this.msg = `Đã đổi ${itemsText(o.cost)} lấy ${itemsText(o.give)}.`;
    this.refresh();
  }
}
