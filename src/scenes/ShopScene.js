// Bảng mua bán (mở đè lên thành phố, thành phố tạm dừng).
import { priceOf, isEndless } from '../data/difficulty.js';
import Phaser from 'phaser';
import { GS, bagCapOf } from '../systems/GameState.js';
import { SHOPS } from '../data/shop.js';
import { txt, button, panel } from '../ui/Panel.js';
import { Sfx } from '../systems/Sfx.js';
import { SERUMS, SERUM_ORDER, serumRank, serumDesc } from '../systems/Serum.js';
import { stockLeft, takeStock } from '../systems/Schedule.js';
import { refreshFamilyStats } from '../systems/Family.js';

export class ShopScene extends Phaser.Scene {
  constructor() { super('Shop'); }

  init(data) {
    this.shopId = data.shop;
    this.bag = data.bag;
  }

  create() {
    this.registry.set('mode', 'shop');
    this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive();
    this.root = this.add.container(0, 0);
    this.msg = '';
    this.refresh();
    this.input.keyboard.on('keydown-ESC', () => this.close());
    this.input.keyboard.on('keydown-E', () => this.close());
  }

  close() {
    this.registry.set('mode', 'city');
    this.scene.stop();
    this.scene.resume('City');
  }

  refresh() {
    const shop = SHOPS[this.shopId];
    const s = GS.s;
    this.root.removeAll(true);
    const add = (o) => { this.root.add(o); return o; };
    add(panel(this, 130, 40, 700, 460));
    add(txt(this, 480, 56, shop.title, 24, '#ffcd75').setOrigin(0.5, 0));
    add(txt(this, 480, 92, shop.greet, 13, '#c8d8ff', { wordWrap: { width: 640 }, align: 'center' }).setOrigin(0.5, 0));
    add(txt(this, 810, 56, `Vàng: ${s.gold}`, 18, '#ffcd75').setOrigin(1, 0));
    add(txt(this, 150, 125, 'Hàng mua được giao thẳng về nhà. Số lượng mỗi ngày có hạn.', 12, '#94b0c2'));

    shop.goods.forEach((g, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 150 + col * 335;
      const y = 142 + row * 46;
      let owned = false;
      if (g.weapon) owned = GS.ownsWeapon(g.weapon);
      if (g.special === 'dogArmor') owned = s.dogGear.armor;
      if (g.special === 'backpack') owned = (s.backpacks || 0) >= 2;
      if (g.special === 'heal') owned = s.player.hp >= s.player.maxHp && !s.player.sick && !s.player.bleeding;
      const left = stockLeft(this.shopId, g);
      const locked = g.needs && !GS.ownsWeapon(g.needs);
      const tail = locked ? '   (chưa có súng)' : left === Infinity ? '' : left > 0 ? `   còn ${left}` : '   HẾT HÀNG';
      add(button(this, x, y, 320, 38, owned ? `${g.label} — ${g.special === 'heal' ? 'không cần' : 'đã có'}` : `${g.label}   [${priceOf(g.price)} vàng]${tail}`, () => this.buy(g), {
        size: 14, enabled: !owned && !locked && left > 0 && s.gold >= priceOf(g.price),
      }));
    });

    let y = 142 + Math.ceil(shop.goods.length / 2) * 46 + 6;
    const have = (s.inv.sap || 0) + (this.bag?.items.sap || 0);
    if (shop.serums) {
      add(txt(this, 150, y - 2, `HUYẾT THANH — chế từ nhựa cây (bạn có ${have} mẫu). Hiệu lực vĩnh viễn.`, 13, '#a7f070'));
      y += 20;
      for (const id of SERUM_ORDER) {
        const sv = SERUMS[id];
        const r = serumRank(id);
        const max = sv.cost.length;
        const done = r >= max;
        const cost = sv.cost[r];
        const label = done
          ? `${sv.name} (${r}/${max}) — đã tối đa`
          : `${sv.name} (${r}/${max}): ${serumDesc(id, r + 1)}   [${cost.sap} nhựa + ${priceOf(cost.gold)} vàng]`;
        add(button(this, 150, y, 655, 32, label, () => this.buySerum(id), {
          size: 13, enabled: !done && have >= cost.sap && s.gold >= priceOf(cost.gold), color: 0x2a4a5a, hover: 0x3a6a7a,
        }));
        y += 38;
      }
      y += 2;
    }
    if (shop.buysSap) {
      add(button(this, 150, y, 655, 34, `Bán toàn bộ nhựa cây đột biến (${have}) — ${shop.buysSap} vàng/mẫu${isEndless() ? ' (nâng vũ khí từ cấp 6 cũng cần nhựa)' : ''}`, () => {
        const total = have * shop.buysSap;
        s.inv.sap = 0;
        if (this.bag) this.bag.items.sap = 0;
        GS.addGold(total);
        Sfx.coin();
        this.msg = `Nhà khoa học trả ${total} vàng. "Cảm ơn, mẫu này giúp tìm ra cách chống lại chúng!"`;
        this.refresh();
      }, { size: 14, enabled: have > 0, color: 0x2d6a3a, hover: 0x3d8a4a }));
      y += 42;
    }
    if (this.msg) add(txt(this, 480, y + 4, this.msg, 13, '#a7f070', { wordWrap: { width: 640 }, align: 'center' }).setOrigin(0.5, 0));
    add(button(this, 380, 452, 200, 36, 'Rời đi (E / Esc)', () => this.close(), { size: 14, color: 0x5a2a3a, hover: 0x7a3a4a }));
  }

  buySerum(id) {
    const s = GS.s;
    const sv = SERUMS[id];
    const r = serumRank(id);
    const cost = sv.cost[r];
    const have = (s.inv.sap || 0) + (this.bag?.items.sap || 0);
    if (!cost || have < cost.sap || s.gold < priceOf(cost.gold)) return;
    // trả nhựa: lấy ở kho nhà trước, thiếu thì lấy trong balo
    let need = cost.sap;
    const fromInv = Math.min(s.inv.sap || 0, need);
    s.inv.sap -= fromInv;
    need -= fromInv;
    if (need > 0 && this.bag) this.bag.items.sap -= need;
    s.gold -= priceOf(cost.gold);
    s.serums = s.serums || {};
    s.serums[id] = r + 1;
    if (id === 'vigor') { s.player.maxHp += 15; s.player.hp += 15; }
    if (id === 'kin') refreshFamilyStats();
    Sfx.dawn();
    this.msg = `TS. Lâm tiêm ${sv.name.toLowerCase()}: ${serumDesc(id, r + 1)}.`;
    this.refresh();
  }

  buy(g) {
    const s = GS.s;
    if (s.gold < priceOf(g.price) || stockLeft(this.shopId, g) <= 0) return;
    s.gold -= priceOf(g.price);
    if (g.stock != null) takeStock(this.shopId, g);
    if (g.give) for (const [k, q] of Object.entries(g.give)) GS.add(k, q);
    if (g.weapon) GS.giveWeapon(g.weapon);
    if (g.special === 'dogArmor') {
      s.dogGear.armor = true;
      refreshFamilyStats(); // +50 máu tối đa, cộng luôn vào máu hiện tại
    }
    if (g.special === 'heal') Object.assign(s.player, { hp: s.player.maxHp, sick: false, bleeding: false });
    if (g.special === 'backpack') {
      s.backpacks = (s.backpacks || 0) + 1;
      s.bagCap = bagCapOf(s);
      if (this.bag) this.bag.cap = s.bagCap;
    }
    Sfx.coin();
    this.msg = `Đã mua: ${g.label}`;
    this.refresh();
  }
}
