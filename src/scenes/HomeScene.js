// Buổi sáng ở nhà: bữa sáng, chăm sóc gia đình, bàn chế tạo, ra phố.
import { dayText, isEndless, modeText } from '../data/difficulty.js';
import { bestNights } from '../systems/Records.js';
import Phaser from 'phaser';
import { GS, MAX_DAYS } from '../systems/GameState.js';
import { morningRoutine, useBandage, useMedicine } from '../systems/Survival.js';
import { ITEMS, ITEM_ORDER } from '../data/items.js';
import { openRadio } from '../ui/RadioPanel.js';
import { openNotice } from '../ui/Popup.js';
import { openTeam } from '../ui/TeamPanel.js';
import { MATES, hasMate, refreshMates, teamSize, debugTeam } from '../systems/Team.js';
import { drawWorkbench } from '../ui/Workbench.js';
import { convoyOpen, convoyText, isFullMoon } from '../systems/Schedule.js';
import { traderToday, itemsText } from '../systems/Trader.js';
import { txt, button, panel, drawBar } from '../ui/Panel.js';
import { Sfx } from '../systems/Sfx.js';
import { FAM_INFO, famXpText, famLvl, refreshFamilyStats, dogTex } from '../systems/Family.js';
import { conditionTags } from '../systems/Condition.js';
import { BRANCHES, addXp, perkInfo, perkList, perkOffer, choosePerk, perkSummary, rank, xpNeed } from '../systems/Perks.js';
import { SPECS, chooseSpec, hasSpec, pendingSpec } from '../systems/Growth.js';
import { addCores } from '../systems/Cores.js';
import { stageText } from '../systems/Stages.js';
import { ENEMIES, bossFor, nextBossDay } from '../data/enemies.js';

export class HomeScene extends Phaser.Scene {
  constructor() { super('Home'); }

  create() {
    this.registry.set('mode', 'home');
    const s = GS.s;
    refreshFamilyStats(); // save cũ chưa có cấp gia đình / tính lại máu tối đa
    refreshMates();
    let newDay = false;
    if (!s.morningDone) {
      const night = this.registry.get('nightReport') || [];
      this.registry.set('nightReport', null);
      this.report = s.day === 1
        ? [{ text: 'Ngày đầu tiên. Nhà còn ít đồ ăn — hãy ra phố tìm thêm.', color: '#ffcd75' },
          { text: 'Nhớ quay về trước 18:00, đêm xuống cây quái sẽ tấn công!', color: '#ffcd75' }]
        : [...night, ...morningRoutine()];
      // tin đồn về người có thể mời vào đội
      const tip = s.day === 2 ? 'builder' : s.day === 3 ? 'nurse' : null;
      if (tip && !hasMate(tip)) this.report.unshift({ text: `Radio: ${MATES[tip].hint}`, color: '#ff9a3c' });
      s.morningDone = true;
      GS.save();
      newDay = true;
    } else {
      this.report = this.report || [{ text: 'Tiến trình đã được lưu.', color: '#94b0c2' }];
    }
    this.perkShownOnce = false; // scene dùng lại qua các ngày: mỗi sáng tự mở bảng kỹ năng một lần
    this.perkLayer = null;
    this.drawRoom();
    this.root = this.add.container(0, 0);
    this.refresh();
    if (newDay && convoyOpen()) {
      openNotice(this, 'ĐOÀN TIẾP TẾ ĐÃ TỚI!', [
        { text: 'Trạm tiếp tế ở khu Đại lộ chỉ mở cửa hôm nay.', color: '#a7f070' },
        { text: 'Có bán vũ khí, đạn, balo lớn, thuốc và huyết thanh.' },
        { text: `Bạn đang có ${s.gold} vàng.`, color: '#ffcd75' },
      ], { color: '#a7f070', stroke: 0xa7f070, icon: 'truck' });
    }
    const trader = traderToday();
    if (newDay && trader) {
      openNotice(this, 'CÓ NGƯỜI BUÔN DẠO!', [
        { text: `Radio: hôm nay anh ta đứng ở ${trader.zoneName}, mai đi chỗ khác.`, color: '#ffb84a' },
        ...trader.offers.map((o) => ({ text: `Đổi ${itemsText(o.cost)} lấy ${itemsText(o.give)}` })),
        { text: 'Ra tới cổng thì bấm X để lấy đồ trong kho ra balo. Mỗi món đổi được một lần.', color: '#94b0c2' },
      ], { color: '#ffb84a', stroke: 0xffb84a, icon: 'trader_0' });
    }
    const clear = this.registry.get('stageClear');
    this.registry.set('stageClear', null);
    if (clear) openNotice(this, clear.title, clear.lines, { color: '#73eff7', stroke: 0x73eff7 });
    if (GS.debug && isEndless()) this.input.keyboard.on('keydown-O', () => { addCores(5); addXp(this, xpNeed() - s.xp); this.refresh(); });
    if (GS.debug) this.input.keyboard.on('keydown-G', () => { s.gold += 100; this.refresh(); });
    if (GS.debug) this.input.keyboard.on('keydown-J', () => { debugTeam(); this.refresh(); });
  }

  drawRoom() {
    this.add.rectangle(0, 0, 960, 540, 0x1b1410).setOrigin(0);
    const g = this.add.graphics();
    for (let y = 0; y < 540; y += 24) {
      g.fillStyle(y % 48 ? 0x5e4529 : 0x6a4e30, 1).fillRect(0, y, 470, 24);
      g.fillStyle(0x3e2c1a, 1).fillRect(0, y, 470, 2);
    }
    g.fillStyle(0x0b0d12, 0.45).fillRect(0, 0, 470, 540);
  }

  refresh() {
    this.root.removeAll(true);
    const r = this.root;
    const s = GS.s;
    const add = (o) => { r.add(o); return o; };

    add(txt(this, 20, 14, `BUỔI SÁNG — NGÀY ${dayText()}`, 20, '#ffcd75'));
    add(txt(this, 20, 44, isEndless()
      ? `${stageText()}  ·  Kỷ lục ${bestNights()}  ·  ${ENEMIES[bossFor(nextBossDay(s.day))].name}: ${s.day % 5 ? `${5 - (s.day % 5)} đêm nữa` : 'ĐÊM NAY'}`
      : `Còn ${MAX_DAYS - s.day + 1} đêm nữa đến khi trực thăng cứu hộ tới.  ·  ${modeText()}`, 14, '#c8d8ff'));
    add(txt(this, 20, 63, convoyText() + (traderToday() ? `   ·   Người buôn dạo: ${traderToday().zoneName}` : '') + (isFullMoon() ? '   ·   Đêm nay TRĂNG RẰM!' : ''), 13, convoyOpen() ? '#a7f070' : '#94b0c2'));
    this.report.slice(0, 6).forEach((l, i) => add(txt(this, 20, 82 + i * 17, '• ' + l.text, 12, l.color)));
    add(button(this, 372, 12, 92, 28, `Đồng đội (${teamSize()}/${Object.keys(MATES).length})`, () => openTeam(this, () => this.refresh()), { size: 12, color: 0x2a5a6a, hover: 0x3a7a8a }));
    add(button(this, 290, 12, 76, 28, 'Radio', () => openRadio(this, () => this.refresh()), { size: 12, color: 0x6a5a1a, hover: 0x8a7a2a }));

    // thẻ thành viên gia đình
    const members = [
      { key: 'player', name: 'Bạn', obj: s.player, tex: 'player_0' },
      { key: 'wife', name: 'Vợ', obj: s.family.wife, tex: 'wife_0' },
      { key: 'child', name: 'Con', obj: s.family.child, tex: 'child_0' },
      { key: 'dog', name: 'Chó Mực', obj: s.family.dog, tex: `${dogTex()}_0` },
    ];
    members.forEach((m, i) => {
      const x = 16 + i * 112;
      const y = 186;
      add(panel(this, x, y, 104, 236, 0x141a26, 0.9));
      const img = add(this.add.image(x + 52, y + 50, m.tex).setScale(4));
      if (m.obj.down) img.setTint(0x555555).setAngle(90);
      add(txt(this, x + 52, y + 86, m.name, 15).setOrigin(0.5, 0));
      const lvlTxt = m.key === 'player' ? `Cấp ${s.level || 1}` : famXpText(m.key).replace(' · KN ', ' · ');
      const lt = add(txt(this, x + 52, y + 104, lvlTxt, 10, '#ffcd75', { align: 'center' }).setOrigin(0.5, 0));
      if (m.key !== 'player') {
        lt.setInteractive({ useHandCursor: true });
        lt.on('pointerover', () => this.showFamTip(m.key, x));
        lt.on('pointerout', () => { this.famTip?.destroy(true); this.famTip = null; });
      }
      const g = add(this.add.graphics());
      drawBar(g, x + 8, y + 130, 88, 8, m.obj.hp / m.obj.maxHp, m.obj.hp > m.obj.maxHp * 0.35 ? 0x38b764 : 0xb13e53);
      add(txt(this, x + 52, y + 138, `${Math.ceil(m.obj.hp)}/${m.obj.maxHp}`, 11).setOrigin(0.5, 0));
      const st = [];
      if (m.obj.down) st.push('Trọng thương');
      if (m.obj.sick) st.push('Ốm');
      st.push(...conditionTags(m.obj));
      if (m.obj.bleeding) st.push('Chảy máu');
      add(txt(this, x + 52, y + 154, (st.length > 1 ? st.map((x) => x.split(' -')[0]) : st).join(', ') || 'Ổn', 11, st.length ? '#ff7a9a' : '#a7f070', { align: 'center', wordWrap: { width: 96 } }).setOrigin(0.5, 0));
      const needB = !m.obj.down && (m.obj.hp < m.obj.maxHp || !!m.obj.bleeding);
      const needM = !!(m.obj.down || m.obj.sick || m.obj.hp < m.obj.maxHp);
      add(button(this, x + 6, y + 176, 92, 24, `Băng gạc (${s.inv.bandage})`, () => {
        useBandage(m.obj); Sfx.pickup(); this.refresh();
      }, { size: 11, enabled: needB && s.inv.bandage > 0 }));
      add(button(this, x + 6, y + 204, 92, 24, `Thuốc (${s.inv.medicine})`, () => {
        useMedicine(m.obj); Sfx.pickup(); this.refresh();
      }, { size: 11, enabled: needM && s.inv.medicine > 0, color: 0x5a2a4a, hover: 0x7a3a6a }));
    });
    add(txt(this, 20, 432, 'Thiếu đồ hộp thì đói (yếu đi), thiếu nước thì khát (chậm đi). Người gục cần thuốc.\nRê chuột lên cấp của vợ/con/chó để xem khả năng.', 12, '#94b0c2'));

    // ---- kho đồ ----
    add(panel(this, 480, 10, 470, 180));
    add(txt(this, 494, 18, 'KHO ĐỒ', 18, '#ffcd75'));
    add(txt(this, 936, 20, `Vàng: ${s.gold}`, 16, '#ffcd75').setOrigin(1, 0));
    ITEM_ORDER.forEach((k, i) => {
      const cx = 494 + (i % 3) * 152;
      const cy = 50 + Math.floor(i / 3) * 27;
      add(this.add.image(cx + 8, cy + 8, `i_${k}`).setScale(2));
      add(txt(this, cx + 22, cy, `${ITEMS[k].name}: ${s.inv[k]}`, 13, s.inv[k] ? '#ffffff' : '#666e80'));
    });

    drawWorkbench(this, add, 480, 198, () => this.refresh());

    // ---- đi ra phố ----
    add(button(this, 480, 476, 470, 50, 'RA THÀNH PHỐ TÌM ĐỒ  ▶', () => {
      GS.save();
      // luôn bắt đầu ngày mới sạch sẽ: Phaser giữ lại data của lần restart trước nếu không truyền
      this.scene.start('City', { zone: 'street', from: 'left', carry: null });
    }, { size: 20, color: 0x2d6a3a, hover: 0x3d8a4a }));
    add(button(this, 16, 486, 120, 34, 'Về menu', () => { GS.save(); this.scene.start('Menu'); }, { size: 12, color: 0x333c57 }));

    // ---- cấp độ & kỹ năng ----
    add(txt(this, 146, 476, `Cấp ${s.level || 1} · KN ${s.xp || 0}/${xpNeed()}`, 13, '#ffcd75'));
    const learned = perkList().length;
    // Sinh tồn học được rất nhiều: danh sách dài thì gom vào một nút
    if (isEndless() && learned > 5) add(button(this, 146, 496, 176, 24, `Xem ${learned} kỹ năng đã học`, () => this.showLearned(), { size: 11, color: 0x333c57 }));
    else add(txt(this, 146, 494, `Kỹ năng: ${perkSummary()}`, 11, '#c8d8ff', { wordWrap: { width: 326 } }));
    const picks = (s.pendingPerks || 0) + (pendingSpec() ? 1 : 0);
    if (picks > 0) {
      add(button(this, 330, 470, 140, 24, `★ Chọn kỹ năng (${picks})`, () => this.showPerks(), { size: 11, color: 0x6a5a1a, hover: 0x8a7a2a }));
      if (!this.perkShownOnce) { this.perkShownOnce = true; this.showPerks(); }
    }
  }

  /** Ô chú thích khi rê chuột lên cấp của thành viên gia đình. */
  showFamTip(key, x) {
    this.famTip?.destroy(true);
    const info = FAM_INFO[key];
    const l = famLvl(key);
    const lines = [
      `${info.name} — cấp ${l}`,
      info.how,
      `Hiện tại: ${info.stat(l)}`,
      `${l >= 3 ? '✔' : '✖'} Cấp 3 — ${info.ab3}`,
      `${l >= 5 ? '✔' : '✖'} Cấp 5 — ${info.ab5}`,
    ];
    const c = this.add.container(Math.min(x, 470 - 300), 300).setDepth(900);
    // dòng dài tự xuống hàng nên xếp theo chiều cao thật của từng dòng
    let y = 8;
    const ts = lines.map((ln, i) => {
      const t = txt(this, 10, y, ln, i ? 12 : 14, i ? (i >= 3 ? (ln.startsWith('✔') ? '#a7f070' : '#94b0c2') : '#c8d8ff') : '#ffcd75', { wordWrap: { width: 280 } });
      y += t.height + 4;
      return t;
    });
    c.add([panel(this, 0, 0, 300, y + 4, 0x0b0d12, 0.96, 0xffcd75), ...ts]);
    this.famTip = c;
  }

  /** Danh sách mọi thứ đã học, xếp hai cột. */
  showLearned() {
    const L = this.add.container(0, 0).setDepth(1000);
    const add = (o) => { L.add(o); return o; };
    add(this.add.rectangle(0, 0, 960, 540, 0x000000, 0.75).setOrigin(0).setInteractive());
    add(panel(this, 60, 30, 840, 480));
    add(txt(this, 480, 42, 'KỸ NĂNG ĐÃ HỌC', 22, '#ffcd75').setOrigin(0.5, 0));
    const specs = SPECS.flatMap((t) => t.options).filter((o) => hasSpec(o.id)).map((o) => ({ name: `Chuyên môn: ${o.name}`, desc: o.desc, color: '#73eff7' }));
    [...specs, ...perkList()].forEach((p, i) => {
      const x = 80 + (i % 2) * 405;
      const y = 76 + Math.floor(i / 2) * 35;
      add(txt(this, x, y, p.name, 13, p.color));
      add(txt(this, x, y + 16, p.desc, 10, '#c8d8ff', { wordWrap: { width: 395 }, lineSpacing: -3 }));
    });
    add(button(this, 400, 468, 160, 32, 'Đóng', () => L.destroy(true), { size: 13, color: 0x333c57 }));
  }

  /** Bảng chọn chuyên môn: 1 trong 2, bỏ hẳn cái kia. */
  showSpec(spec) {
    const L = this.add.container(0, 0).setDepth(1000);
    this.perkLayer = L;
    const add = (o) => { L.add(o); return o; };
    add(this.add.rectangle(0, 0, 960, 540, 0x000000, 0.7).setOrigin(0).setInteractive());
    add(panel(this, 160, 90, 640, 350, 0x10222a, 0.97, 0x73eff7));
    add(txt(this, 480, 104, `★ CHUYÊN MÔN CẤP ${spec.level}`, 24, '#73eff7').setOrigin(0.5, 0));
    add(txt(this, 480, 138, 'Chỉ được chọn một, giữ tới hết ván. Cái còn lại mất hẳn.', 13, '#94b0c2').setOrigin(0.5, 0));
    spec.options.forEach((o, i) => {
      const x = 180 + i * 310;
      add(this.add.rectangle(x, 168, 290, 210, 0x24405a, 0.95).setOrigin(0).setStrokeStyle(2, 0x0b0d12));
      add(txt(this, x + 145, 184, o.name, 24).setOrigin(0.5, 0));
      add(txt(this, x + 145, 226, o.desc, 14, '#c8d8ff', { wordWrap: { width: 262 }, align: 'center' }).setOrigin(0.5, 0));
      add(button(this, x + 45, 332, 200, 34, `Chọn ${o.name}`, () => {
        chooseSpec(spec.level, o.id);
        Sfx.dawn();
        GS.save();
        this.refresh();
        this.showPerks();
      }, { size: 15, color: 0x2d6a3a, hover: 0x3d8a4a }));
    });
    add(button(this, 400, 392, 160, 34, 'Để sau', () => { this.perkLayer.destroy(true); this.perkLayer = null; }, { size: 13, color: 0x333c57 }));
  }

  /** Bảng chọn 1 trong 3 kỹ năng khi đã lên cấp. */
  showPerks() {
    const s = GS.s;
    this.perkLayer?.destroy(true);
    this.perkLayer = null;
    const spec = pendingSpec();
    if (spec) { this.showSpec(spec); return; }
    if ((s.pendingPerks || 0) <= 0) return;
    const L = this.add.container(0, 0).setDepth(1000);
    this.perkLayer = L;
    const add = (o) => { L.add(o); return o; };
    add(this.add.rectangle(0, 0, 960, 540, 0x000000, 0.7).setOrigin(0).setInteractive());
    add(panel(this, 120, 70, 720, 400));
    add(txt(this, 480, 84, `★ LÊN CẤP ${s.level}! Chọn 1 kỹ năng`, 24, '#ffcd75').setOrigin(0.5, 0));
    add(txt(this, 480, 116, s.pendingPerks > 1 ? `Còn ${s.pendingPerks} lượt chọn` : 'Kỹ năng có hiệu lực ngay và giữ tới hết ván.', 13, '#94b0c2').setOrigin(0.5, 0));
    const offer = perkOffer();
    offer.forEach((id, i) => {
      const pk = perkInfo(id);
      const br = BRANCHES[pk.branch];
      const r = rank(id);
      const x = 140 + i * 230;
      const y = 146;
      add(this.add.rectangle(x, y, 220, 250, br.fill, 0.95).setOrigin(0).setStrokeStyle(2, 0x0b0d12));
      add(txt(this, x + 110, y + 12, br.name.toUpperCase(), 12, br.color).setOrigin(0.5, 0));
      add(txt(this, x + 110, y + 34, pk.name, 22, '#ffffff').setOrigin(0.5, 0));
      add(txt(this, x + 110, y + 66, `Cấp ${r} → ${r + 1}  (${pk.max === Infinity ? 'không giới hạn' : `tối đa ${pk.max}`})`, 12, '#ffcd75').setOrigin(0.5, 0));
      add(txt(this, x + 110, y + 92, pk.desc(r + 1), 14, '#ffffff', { wordWrap: { width: 196 }, align: 'center' }).setOrigin(0.5, 0));
      if (r > 0) add(txt(this, x + 110, y + 168, `Hiện tại: ${pk.desc(r)}`, 11, '#94b0c2', { wordWrap: { width: 196 }, align: 'center' }).setOrigin(0.5, 0));
      add(button(this, x + 20, y + 208, 180, 32, 'Chọn', () => {
        if (!choosePerk(id)) return;
        Sfx.dawn();
        GS.save();
        this.refresh();
        this.showPerks();
      }, { size: 15, color: 0x2d6a3a, hover: 0x3d8a4a }));
    });
    if (!offer.length) add(txt(this, 480, 240, 'Bạn đã học hết mọi kỹ năng!', 18).setOrigin(0.5, 0));
    add(button(this, 400, 418, 160, 34, 'Để sau', () => { this.perkLayer.destroy(true); this.perkLayer = null; }, { size: 13, color: 0x333c57 }));
  }
}
