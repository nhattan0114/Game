// Bảng đổi đồ của người buôn dạo (mở đè lên thành phố, thành phố tạm dừng). Không dùng vàng.
import Phaser from 'phaser';
import { ITEMS, ITEM_ORDER, AMMO_GUN } from '../data/items.js';
import { tradeBlock, trade, priceIn, lotOf, traderLeft, owned } from '../systems/Trader.js';
import { GS } from '../systems/GameState.js';
import { txt, button, panel } from '../ui/Panel.js';
import { Sfx } from '../systems/Sfx.js';

const WHY = { same: 'Trùng món', out: 'Hết hàng', lack: 'Không đủ đồ' };

export class TradeScene extends Phaser.Scene {
  constructor() { super('Trade'); }

  init(data) { this.bag = data.bag; }

  create() {
    this.registry.set('mode', 'shop');
    this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive();
    this.root = this.add.container(0, 0);
    this.msg = '';
    this.give = 'wood';
    this.get = 'food';
    this.refresh();
    for (const k of ['ESC', 'E']) this.input.keyboard.on(`keydown-${k}`, () => this.close());
  }

  close() {
    this.registry.set('mode', 'city');
    this.scene.stop();
    this.scene.resume('City');
  }

  /** Một cột chọn món. note(k): dòng chữ nhỏ bên phải; pick(k): bấm chọn. */
  column(add, x, title, list, current, note, pick) {
    add(txt(this, x + 140, 132, title, 15, '#ffcd75').setOrigin(0.5, 0));
    list.forEach((k, i) => {
      const y = 154 + i * 20;
      const b = add(button(this, x, y, 280, 19, '', () => { pick(k); Sfx.click(); this.refresh(); }, {
        size: 11, color: k === current ? 0x2d6a3a : 0x22304a, hover: k === current ? 0x3d8a4a : 0x33456a,
      }));
      b.add([this.add.image(14, 10, `i_${k}`).setScale(1.25), txt(this, 28, 3, ITEMS[k].name, 11)]);
      b.add(txt(this, 272, 3, note(k), 11, '#c8d8ff').setOrigin(1, 0));
    });
  }

  refresh() {
    this.root.removeAll(true);
    const add = (o) => { this.root.add(o); return o; };
    // đạn của súng chưa có thì người buôn không chào
    const goods = ITEM_ORDER.filter((k) => !AMMO_GUN[k] || GS.ownsWeapon(AMMO_GUN[k]));
    const mine = ITEM_ORDER.filter((k) => owned(k, this.bag) > 0);
    if (!mine.includes(this.give)) this.give = mine[0];
    add(panel(this, 180, 50, 600, 440));
    add(txt(this, 480, 62, 'NGƯỜI BUÔN DẠO', 22, '#ffcd75').setOrigin(0.5, 0));
    add(txt(this, 480, 92, '"Vàng thì tôi không nhận. Đồ gì cũng đổi được, tôi lấy lời một phần tư."', 13, '#c8d8ff').setOrigin(0.5, 0));
    add(txt(this, 480, 110, 'Trả bằng đồ trong balo và ở nhà; hàng đổi được chở thẳng về kho.', 11, '#94b0c2').setOrigin(0.5, 0));
    this.column(add, 192, 'BẠN ĐƯA (đang có)', mine, this.give, (k) => String(owned(k, this.bag)), (k) => { this.give = k; });
    this.column(add, 488, 'BẠN NHẬN (anh ta còn)', goods, this.get, (k) => `${lotOf(k) > 1 ? `×${lotOf(k)} · ` : ''}còn ${traderLeft(k)}`, (k) => { this.get = k; });
    const why = this.give ? tradeBlock(this.give, this.get, this.bag) : 'lack';
    const deal = this.give ? `${priceIn(this.give, this.get)} ${ITEMS[this.give].name.toLowerCase()}  →  ${lotOf(this.get)} ${ITEMS[this.get].name.toLowerCase()}` : 'Bạn chưa có món nào để đổi';
    add(txt(this, 480, 420, deal, 15, why ? '#ff7a6a' : '#ffffff').setOrigin(0.5, 0));
    add(button(this, 280, 448, 190, 32, why ? WHY[why] : 'Đổi', () => this.deal(), { size: 14, enabled: !why, color: 0x2d6a3a, hover: 0x3d8a4a }));
    add(button(this, 490, 448, 190, 32, 'Rời đi (E / Esc)', () => this.close(), { size: 14, color: 0x5a2a3a, hover: 0x7a3a4a }));
    if (this.msg) add(txt(this, 480, 494, this.msg, 13, '#a7f070').setOrigin(0.5, 0));
  }

  deal() {
    const { give, get } = this;
    const cost = priceIn(give, get);
    if (!trade(give, get, this.bag)) return;
    Sfx.coin();
    this.msg = `Đã đổi ${cost} ${ITEMS[give].name.toLowerCase()} lấy ${lotOf(get)} ${ITEMS[get].name.toLowerCase()}.`;
    this.refresh();
  }
}
