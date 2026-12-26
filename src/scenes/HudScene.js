// Lớp giao diện luôn nằm trên cùng khi đang chơi (thành phố / ban đêm).
import Phaser from 'phaser';
import { GS } from '../systems/GameState.js';
import { dayText } from '../data/difficulty.js';
import { heldStats } from '../systems/WeaponTraits.js';
import { countItem } from '../systems/Inventory.js';
import { ITEM_ORDER } from '../data/items.js';
import { txt, setTxt, drawBar, panel } from '../ui/Panel.js';
import { xpNeed } from '../systems/Perks.js';
import { pendingSpec } from '../systems/Growth.js';
import { playerDebuffs } from '../systems/Condition.js';
import { cdLeft, cdSec } from '../systems/Cooldown.js';
import { convoyOpen } from '../systems/Schedule.js';
import { traderToday } from '../systems/Trader.js';

export class HudScene extends Phaser.Scene {
  constructor() { super('Hud'); }

  create() {
    this.tint = this.add.rectangle(0, 0, 960, 540, 0x000000, 0).setOrigin(0);
    this.g = this.add.graphics();
    // Hai khung mỏng (cao 58px) ở hai góc: ban đêm nằm gọn trên dải bụi cây, không che sân.
    this.dayText = txt(this, 14, 5, '', 15, '#ffcd75');
    this.lvlText = txt(this, 302, 7, '', 12, '#ffcd75').setOrigin(1, 0);
    this.hpText = txt(this, 170, 24, '', 11, '#ffffff');
    this.statusText = txt(this, 302, 24, '', 11, '#e07ab0').setOrigin(1, 0);
    // vật phẩm dùng nhanh: biểu tượng + số lượng + phím
    this.supplies = [0, 1, 2, 3, 4].map((i) => ({
      img: this.add.image(21 + i * 58, 51, 'i_bandage'),
      t: txt(this, 31 + i * 58, 43, '', 11),
    }));
    // ban ngày: mọi vật phẩm, số trong balo (trắng) và số ở nhà (vàng)
    this.bagCells = ITEM_ORDER.map((k, i) => {
      const x = 656 + (i % 5) * 59;
      const y = 66 + Math.floor(i / 5) * 24;
      return { k, x, y, img: this.add.image(x + 9, y + 11, `i_${k}`), bag: txt(this, x + 21, y + 2, '', 13), home: txt(this, x + 38, y + 4, '', 11, '#ffcd75') };
    });
    this.itemsHint = txt(this, 946, 119, '[V] ẩn bảng', 11, '#94b0c2').setOrigin(1, 0);
    // ban đêm: số nhựa cây đang có, ô riêng dưới khung máu
    this.sapImg = this.add.image(21, 74, 'i_sap').setScale(1.5);
    this.sapText = txt(this, 31, 66, '', 11, '#a7f070');
    this.debuffText = txt(this, 14, 66, '', 11, '#ff9ab0');
    this.weaponText = txt(this, 658, 6, '', 13, '#c8d8ff');
    this.goldText = txt(this, 946, 5, '', 15, '#ffcd75').setOrigin(1, 0);
    this.extraText = txt(this, 658, 25, '', 12, '#ffffff');
    this.houseText = txt(this, 658, 43, '', 11, '#e8d0a8');
    // chỉ số vũ khí chỉ hiện vài giây khi vừa đổi vũ khí
    this.statText = txt(this, 946, 66, '', 11, '#c8d8ff').setOrigin(1, 0);
    this.statKey = '';
    this.statUntil = 0;
    this.zoneG = this.add.graphics();
    this.noiseLabel = txt(this, 658, 25, 'Tiếng động', 12, '#c8d8ff');
    this.zoneText = txt(this, 868, 226, '', 12, '#ffcd75').setOrigin(0.5, 0);
    // tên viết tắt trên từng ô của sơ đồ khu + chú thích màu
    this.cellLabels = [];
    this.zoneLegend = txt(this, 868, 454, 'Vàng: đang ở · Xanh: nhà\nÔ càng đỏ càng nguy hiểm\nKhung dưới: bản đồ khu đang đứng\n[Tab] ẩn/hiện bản đồ', 10, '#94b0c2', { align: 'center' }).setOrigin(0.5, 0);
    this.zoneHint = txt(this, 946, 226, '[Tab] Bản đồ', 11, '#94b0c2').setOrigin(1, 0);
    this.input.keyboard.addCapture('TAB');
    this.input.keyboard.on('keydown-TAB', () => {
      if (this.registry.get('mode') !== 'city') return;
      this.registry.set('zoneHidden', !this.registry.get('zoneHidden'));
    });
    this.input.keyboard.on('keydown-V', (ev) => {
      if (ev.repeat || this.registry.get('mode') !== 'city') return;
      this.registry.set('itemsHidden', !this.registry.get('itemsHidden'));
    });
    this.prompt = txt(this, 480, 470, '', 16, '#ffffff').setOrigin(0.5);
    this.help = txt(this, 480, 528, 'WASD: đi · Chuột: đánh/bắn · E: tương tác · R: nạp đạn · Q: băng gạc · Z: thuốc · 1-7/lăn chuột: đổi vũ khí · M: tắt tiếng · Esc: tạm dừng', 11, '#94b0c2').setOrigin(0.5, 1);
    this.toasts = [];
    this.game.events.on('toast', this.addToast, this);
    this.game.events.on('banner', this.showBanner, this);
    this.events.once('shutdown', () => {
      this.game.events.off('toast', this.addToast, this);
      this.game.events.off('banner', this.showBanner, this);
    });
    this.input.keyboard.on('keydown-M', () => {
      GS.muted = !GS.muted;
      this.addToast(GS.muted ? 'Đã tắt tiếng' : 'Đã bật tiếng', '#94b0c2');
    });
  }

  /** Băng rôn lớn giữa phía trên màn hình, tự trượt vào rồi biến mất. */
  showBanner({ title, text, open }) {
    this.banner?.destroy(true);
    const c = this.add.container(480, 40).setAlpha(0);
    this.banner = c;
    const a = txt(this, 0, 10, title, 20, open ? '#a7f070' : '#ffcd75').setOrigin(0.5, 0);
    const b = txt(this, 0, 38, text, 14).setOrigin(0.5, 0);
    const w = Math.max(a.width, b.width) + 60;
    c.add([panel(this, -w / 2, 0, w, 66, 0x0e1626, 0.95, open ? 0xa7f070 : 0x94b0c2), a, b]);
    this.tweens.chain({ targets: c, tweens: [
      { alpha: 1, y: 76, duration: 350, ease: 'Back.easeOut' },
      { alpha: 0, y: 60, delay: 4500, duration: 400, onComplete: () => { c.destroy(true); if (this.banner === c) this.banner = null; } },
    ] });
  }

  addToast(text, color = '#ffffff') {
    if (!this.sys.isActive() || !this.visibleMode()) return;
    const t = txt(this, 14, 440, text, 14, color);
    this.toasts.unshift(t);
    this.toasts.forEach((o, i) => o.setY(440 - i * 20));
    while (this.toasts.length > 6) this.toasts.pop().destroy();
    this.tweens.add({
      targets: t, alpha: 0, delay: 3000, duration: 700,
      onComplete: () => { this.toasts = this.toasts.filter((o) => o !== t); t.destroy(); },
    });
  }

  visibleMode() {
    const m = this.registry.get('mode');
    return m === 'city' || m === 'night';
  }

  update() {
    const mode = this.registry.get('mode');
    const show = this.visibleMode() && GS.s;
    this.children.list.forEach((c) => c.setVisible(!!show));
    if (!show) return;
    const s = GS.s;
    const tint = this.registry.get('tint') || { color: 0, alpha: 0 };
    this.tint.setFillStyle(tint.color, tint.alpha);

    const clock = this.registry.get('clock') || '';
    const night = mode === 'night';
    const moon = night && this.registry.get('fullMoon');
    setTxt(this.dayText, `${moon ? '● ĐÊM TRĂNG RẰM' : night ? '☾ ĐÊM' : '☀ NGÀY'} ${dayText()}   ${clock}`);
    const g = this.g;
    g.clear();
    g.fillStyle(0x0b0d12, 0.5).fillRect(8, 4, 300, 58).fillRect(652, 4, 300, 58);
    const hp = s.player.hp / s.player.maxHp;
    drawBar(g, 14, 27, 150, 9, hp, s.player.hp > 35 ? 0x38b764 : 0xb13e53);
    drawBar(g, 14, 37, 150, 4, (s.xp || 0) / xpNeed(), 0xffcd75);
    setTxt(this.hpText, `${Math.ceil(s.player.hp)}/${s.player.maxHp}`);
    const st = [];
    if (s.player.sick) st.push('ỐM');
    if (s.player.bleeding) st.push('CHẢY MÁU');
    const resolve = night && this.registry.get('resolve');
    setTxt(this.statusText, st.join(' · ') || (resolve || ''), st.length ? '#ff7a9a' : '#a7f070');
    this.sapImg.setVisible(night);
    this.sapText.setVisible(night);
    if (night) {
      setTxt(this.sapText, `Nhựa cây: ${s.inv.sap}`);
      g.fillStyle(0x0b0d12, 0.5).fillRect(8, 64, this.sapText.width + 30, 20);
    }
    this.debuffText.setY(night ? 88 : 66);
    setTxt(this.debuffText, playerDebuffs().join('\n'));
    setTxt(this.lvlText, `Cấp ${s.level || 1}${s.pendingPerks || pendingSpec() ? ' ★' : ''}`);
    const scene = this.scene.get(night ? 'Night' : 'City');
    const slots = [['bandage', ' [Q]'], ['medicine', ' [Z]'], ...(night ? [['wood', ' [F]'], ...(s.weapons.pistol ? [['ammo', '']] : []), ...(s.weapons.shotgun ? [['shell', '']] : [])] : [])];
    this.supplies.forEach(({ img, t }, i) => {
      const sl = slots[i];
      img.setVisible(!!sl);
      t.setVisible(!!sl);
      if (!sl) return;
      const n = countItem(scene, sl[0]);
      img.setTexture(`i_${sl[0]}`).setScale(1.5).setAlpha(n ? 1 : 0.4);
      // đang chờ: hiện số giây thay cho phím, biểu tượng tối đi
      const cd = { wood: 'repair', bandage: 'bandage', medicine: 'medicine' }[sl[0]];
      const wait = cd && cdLeft(cd) > 0;
      if (wait) img.setAlpha(0.35);
      setTxt(t, wait ? `${n} (${cdSec(cd)}s)` : `${n}${sl[1]}`, wait ? '#94b0c2' : n ? '#ffffff' : '#ef7d57');
    });

    setTxt(this.goldText, `${s.gold} vàng`);
    const ws = heldStats();
    let ammo = '';
    if (ws.ammo) {
      const reserve = countItem(scene, ws.ammo);
      ammo = `  ${s.weapons[s.current].mag}/${ws.mag} (+${reserve}${ws.tank ? ' can' : ''})`;
    }
    setTxt(this.weaponText, `${ws.name} Lv${ws.lvl}${ammo}`);
    const key = `${s.current}${ws.lvl}${mode}`;
    if (key !== this.statKey) { this.statKey = key; this.statUntil = this.time.now + 4000; }
    const bag = night || this.registry.get('itemsHidden') ? null : scene.bag;
    setTxt(this.statText, weaponLine(ws)).setY(bag ? 142 : 66).setVisible(this.time.now < this.statUntil);
    this.itemsHint.setVisible(!!bag);
    if (bag) g.fillStyle(0x0b0d12, 0.5).fillRect(652, 64, 300, 74);
    for (const c of this.bagCells) {
      [c.img, c.bag, c.home].forEach((o) => o.setVisible(!!bag));
      if (!bag) continue;
      const n = bag.items[c.k] || 0;
      const h = s.inv[c.k] || 0;
      c.img.setScale(1.75).setAlpha(n || h ? 1 : 0.35);
      setTxt(c.bag, String(n), n ? '#ffffff' : '#566c86');
      setTxt(c.home, `/${h}`, h ? '#ffcd75' : '#8a5a4a');
    }
    const extra = this.registry.get('extra') || '';
    this.houseText.setVisible(true);
    if (night) {
      setTxt(this.extraText, extra);
      const hi = s.house.integrity / 100;
      setTxt(this.houseText, `Nhà ${Math.ceil(s.house.integrity)}%`);
      drawBar(g, 720, 47, 226, 9, hi, hi > 0.4 ? 0xc8a070 : 0xb13e53);
    } else {
      this.extraText.setVisible(false);
      setTxt(this.houseText, extra);
    }
    const zm = mode === 'city' ? this.registry.get('zoneMap') : null;
    const hidden = !!this.registry.get('zoneHidden');
    this.zoneHint.setVisible(!!zm && hidden);
    this.drawZoneMap(hidden ? null : zm);
    // người chơi đi vào phía sau bản đồ thì làm mờ để nhìn xuyên qua
    const fa = this.registry.get('zoneFade') ? 0.18 : 1;
    [this.zoneG, this.zoneText, this.zoneLegend, ...this.cellLabels].forEach((o) => o.setAlpha(fa));
    const noise = mode === 'city' ? this.registry.get('noise') : null;
    this.noiseLabel.setVisible(noise != null);
    if (noise != null) {
      drawBar(g, 730, 29, 216, 9, noise, noise > 0.7 ? 0xef7d57 : noise > 0.4 ? 0xffcd75 : 0x73eff7);
    }
    setTxt(this.prompt, this.registry.get('prompt') || '');
  }

  /** Sơ đồ các khu ở thành phố (góc phải, trên bản đồ nhỏ). */
  drawZoneMap(zm) {
    const g = this.zoneG;
    g.clear();
    this.zoneText.setVisible(!!zm);
    this.zoneLegend.setVisible(!!zm);
    if (!zm) { this.cellLabels.forEach((l) => l.setVisible(false)); return; }
    g.fillStyle(0x0b0d12, 0.6).fillRect(778, 220, 180, 280);
    const cw = 38;
    const ch = 20;
    const ox = 868 - (cw * 4 + 6 * 3) / 2;
    const oy = 246;
    const pos = (c) => ({ x: ox + c.gx * (cw + 6), y: oy + c.gy * (ch + 6) });
    g.lineStyle(2, 0x566c86, 1);
    for (const c of zm.cells) {
      const a = pos(c);
      for (const id of c.links) {
        const o = zm.cells.find((z) => z.id === id);
        if (!o) continue;
        const b = pos(o);
        g.lineBetween(a.x + cw / 2, a.y + ch / 2, b.x + cw / 2, b.y + ch / 2);
      }
    }
    const trader = traderToday();
    for (const c of zm.cells) {
      const p = pos(c);
      const fill = c.id === zm.current ? 0xffcd75 : c.id === 'home' ? 0x38b764 : [0x3a4a66, 0x4a4a3a, 0x5a3a3a, 0x6a2a4a][c.danger || 0];
      g.fillStyle(fill, 1).fillRect(p.x, p.y, cw, ch);
      if (c.id === 'avenue' && convoyOpen()) g.lineStyle(3, 0xa7f070, 1).strokeRect(p.x, p.y, cw, ch);
      else if (c.id === trader?.zone) g.lineStyle(3, 0xffb84a, 1).strokeRect(p.x, p.y, cw, ch);
      else g.lineStyle(1, 0x0b0d12, 1).strokeRect(p.x, p.y, cw, ch);
    }
    zm.cells.forEach((c, i) => {
      if (!this.cellLabels[i]) this.cellLabels[i] = txt(this, 0, 0, '', 9, '#ffffff').setOrigin(0.5);
      const p = pos(c);
      setTxt(this.cellLabels[i], c.short || '', c.id === zm.current ? '#1a1c2c' : '#ffffff')
        .setPosition(p.x + cw / 2, p.y + ch / 2).setVisible(true);
    });
    setTxt(this.zoneText, zm.title);
    setTxt(this.zoneLegend, `${convoyOpen() ? 'Viền xanh sáng: đoàn tiếp tế\n' : trader ? 'Viền cam: người buôn dạo\n' : ''}Vàng: đang ở · Xanh: nhà\nÔ càng đỏ càng nguy hiểm\n[Tab] ẩn/hiện bản đồ`);
  }
}

/** Dòng chỉ số vũ khí: sát thương, tốc độ đánh, DPS — để so sánh vũ khí. */
function weaponLine(ws) {
  const per = Math.round(ws.dmg);
  const n = ws.pellets || 1;
  const aps = 1000 / ws.rate;
  const dps = Math.round(ws.dmg * n * aps);
  const kind = ws.type === 'melee' ? 'cận chiến, đánh lan' : ws.fire ? 'gây cháy' : n > 1 ? 'tầm gần, toả đạn' : 'tầm xa';
  return `ST ${per}${n > 1 ? `×${n}` : ''} · ${aps.toFixed(1)} đòn/s · DPS ${dps} · ${kind}`;
}
