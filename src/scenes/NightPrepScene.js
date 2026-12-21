// Chuẩn bị cho đêm: trang bị cho vợ/con/chó, gia cố nhà, đặt bẫy.
import Phaser from 'phaser';
import { dayText, isEndless } from '../data/difficulty.js';
import { GS, OPENING_MAX, OPENING_NAMES } from '../systems/GameState.js';
import { txt, button, panel, drawBar } from '../ui/Panel.js';
import { Sfx } from '../systems/Sfx.js';
import { ITEMS, ITEM_ORDER, AMMO_GUN } from '../data/items.js';
import { openRadio } from '../ui/RadioPanel.js';
import { WALL_MAX } from '../systems/Radio.js';
import { trapSlots } from '../systems/Growth.js';
import { openNotice, hoverTip, hideTip, costButton } from '../ui/Popup.js';
import { openTeam } from '../ui/TeamPanel.js';
import { MATES, teamSize } from '../systems/Team.js';
import { ENEMIES, bossFor, evolvedOn, isBossNight, isStageNight } from '../data/enemies.js';
import { drawWorkbench } from '../ui/Workbench.js';
import { isFullMoon, nextConvoy } from '../systems/Schedule.js';
import { FAM_INFO, famXpText, famLvl, dogTex } from '../systems/Family.js';
import { conditionTags, mealNeeds, catchUpMeal } from '../systems/Condition.js';
import { FLOOD_MAX, FLOOD_COST, FLOOD_BATTERY } from '../systems/NightLamps.js';
import { useBandage, useMedicine } from '../systems/Survival.js';

const WIFE_WEAPONS = [
  { id: 'none', name: 'Chảo gang (ném)', need: null, note: 'Yếu nhưng không tốn gì.' },
  { id: 'slingshot', name: 'Súng cao su', need: 'slingshot', note: 'Không tốn đạn.' },
  { id: 'pistol', name: 'Súng lục', need: 'pistol', note: 'Chung đạn với bạn. Hết đạn tự đổi súng cao su/chảo.' },
  { id: 'shotgun', name: 'Shotgun', need: 'shotgun', note: 'Chung đạn với bạn. Hết đạn tự đổi súng cao su/chảo.' },
];
const CHILD_ROLES = [
  { id: 'repair', name: 'Giữ & sửa rào', short: 'Rào bền hơn, tự sửa', get note() { return isEndless() ? 'Giữ chặt ba cửa: cửa chịu ít hư hại hơn 20%+. Tự sửa cửa yếu nhất (tốn gỗ).' : 'Giữ chặt ba cửa: cửa chịu ít hư hại hơn 20%+. Tự sửa cửa, hàng rào yếu nhất (tốn gỗ); ra sân thì có thể bị thương.'; } },
  { id: 'lamp', name: 'Soi đèn pin', short: 'Làm quái chậm và yếu đi', note: 'Tốn 1 pin/đêm. Tự rọi vào chỗ đông quái: quái bị rọi chậm 40%, nhận +25% sát thương.' },
  { id: 'water', name: 'Súng nước', short: 'Đẩy lùi, ngắt đòn quái', note: 'Không tốn gì. Tia nước xuyên cả hàng quái, tới tận hàng rào: đẩy lùi, ngắt đòn đập đất, ném gỗ, quất roi. Quái ướt không bắt lửa, kỵ súng phun lửa.' },
  { id: 'hide', name: 'Trốn kỹ', short: 'Bạn và vợ gục được cứu', note: 'Con không bị thương. Bạn và vợ mỗi người 1 lần gượng dậy khi gục, không tốn thuốc. Cả đội hồi 1 máu mỗi 2 giây (yếu máu thì hồi gấp đôi).' },
];
const UPGRADE = { 1: { wood: 2, nails: 1 }, 2: { metal: 2, nails: 2 } };
const SPIKE_COST = { metal: 1, nails: 2 };
const GAS_COST = { fuel: 1, metal: 1 };
const KENNEL_COST = { wood: 4, nails: 4 };

export class NightPrepScene extends Phaser.Scene {
  constructor() { super('NightPrep'); }

  init(data) {
    this.report = data?.report || [];
  }

  create() {
    this.registry.set('mode', 'prep');
    // lưu ngay khi về tới nhà: đóng game hay thua đêm nay thì quay lại đúng lúc này, không đi phố lại được
    GS.s.phase = 'dusk';
    GS.save();
    this.add.rectangle(0, 0, 960, 540, 0x0e1222).setOrigin(0);
    const g = this.add.graphics();
    for (let i = 0; i < 80; i++) g.fillStyle(0xffffff, Math.random() * 0.6).fillRect(Math.random() * 960, Math.random() * 540, 1, 1);
    this.root = this.add.container(0, 0);
    this.refresh();
    this.showNotices();
    this.cameras.main.fadeIn(400);
  }

  /** Mọi tin tức của buổi tối gom vào một popup; mở lại bằng nút "Thông báo". */
  notices() {
    const { day } = GS.s;
    const out = [];
    if (isEndless() && isStageNight(day)) out.push({ text: 'ĐÊM CUỐI CHẶNG! Qua được thì nhận thưởng lớn.', color: '#73eff7' });
    const boss = isBossNight(day) && ENEMIES[bossFor(day)];
    if (boss) out.push({ text: `Đêm nay ${boss.name} xuất hiện${boss.tip ? `: ${boss.tip}.` : '!'}`, color: '#ff7a9a' });
    else if (isFullMoon()) out.push({ text: 'Đêm nay TRĂNG RẰM: cây quái mạnh và hung dữ hơn.', color: '#ffcd75' });
    for (const t of evolvedOn(day)) out.push({ text: `Tiến hóa! ${t}.`, color: '#ff9a6a' });
    out.push(...this.report);
    if (nextConvoy() === day + 1) out.push({ text: 'Ngày mai đoàn tiếp tế tới khu Đại lộ.', color: '#a7f070' });
    return out;
  }

  showNotices() {
    const list = this.notices();
    if (list.length) openNotice(this, `CHẠNG VẠNG NGÀY ${GS.s.day}`, list);
  }

  refresh() {
    const s = GS.s;
    const r = this.root;
    hideTip(this);
    r.removeAll(true);
    const add = (o) => { r.add(o); return o; };
    const redraw = () => this.refresh();

    // ---- tiêu đề & các bảng phụ ----
    add(txt(this, 16, 12, `CHẠNG VẠNG ${dayText()}`, 22, '#ffcd75'));
    const count = this.notices().length;
    [
      [`Thông báo (${count})`, () => this.showNotices(), 0x333c57, 0x4a5578, count > 0],
      [`Đồng đội & rào (${teamSize()}/${Object.keys(MATES).length})`, () => openTeam(this, redraw), 0x2a5a6a, 0x3a7a8a, true],
      [`Radio · ${s.gold} vàng`, () => openRadio(this, redraw), 0x6a5a1a, 0x8a7a2a, true],
      ['Bàn chế tạo', () => this.openWorkbench(), 0x5a3a2a, 0x7a523a, true],
    ].forEach(([label, fn, color, hover, enabled], i) => add(button(this, 290 + i * 166, 10, 158, 32, label, fn, { size: 13, color, hover, enabled })));

    // ---- kho: biểu tượng + số, rê chuột để xem tên ----
    ITEM_ORDER.filter((k) => k !== 'sap' && (!AMMO_GUN[k] || s.inv[k] || GS.ownsWeapon(AMMO_GUN[k]))).forEach((k, i) => {
      const x = 16 + i * 50;
      const hit = add(this.add.rectangle(x, 54, 48, 24, 0x1a2234).setOrigin(0));
      hoverTip(this, hit, [ITEMS[k].name, ITEMS[k].desc]);
      add(this.add.image(x + 12, 66, `i_${k}`).setScale(1.5));
      add(txt(this, x + 23, 58, String(s.inv[k]), 13, s.inv[k] ? '#ffffff' : '#ef7d57'));
    });

    // ---- ăn bù cho người đang đói / khát ----
    const need = mealNeeds();
    if (need.food || need.water) {
      const can = (need.food && s.inv.food > 0) || (need.water && s.inv.water > 0);
      const cost = Object.fromEntries(Object.entries(need).filter(([, n]) => n));
      add(costButton(this, 660, 52, 286, 28, 'Cho cả nhà ăn bù', cost, () => {
        catchUpMeal(); Sfx.pickup(); this.refresh();
      }, { size: 13, enabled: !!can, color: 0x2d6a3a, hover: 0x3d8a4a }));
    }

    // ---- gia đình: mỗi thẻ chỉ còn máu, một lựa chọn và hai nút chữa; chi tiết nằm ở chú thích ----
    const fam = s.family;
    const card = (x, key, title, tex, member, body) => {
      const info = FAM_INFO[key];
      const l = famLvl(key);
      const head = add(panel(this, x, 92, 304, 168));
      hoverTip(this, head, [
        `${info.name} — ${famXpText(key)}`, info.stat(l), info.how,
        `${l >= 3 ? '✔' : 'Cấp 3:'} ${info.ab3}`, `${l >= 5 ? '✔' : 'Cấp 5:'} ${info.ab5}`,
      ]);
      const img = add(this.add.image(x + 34, 126, tex).setScale(3));
      if (member.down) img.setTint(0x666666).setAngle(90);
      add(txt(this, x + 68, 100, title, 17));
      add(txt(this, x + 292, 103, `Cấp ${l}`, 12, '#ffcd75').setOrigin(1, 0));
      const g = add(this.add.graphics());
      drawBar(g, x + 68, 127, 160, 10, member.hp / member.maxHp, member.hp > member.maxHp * 0.35 ? 0x38b764 : 0xb13e53);
      add(txt(this, x + 292, 123, member.down ? 'GỤC' : `${Math.ceil(member.hp)}/${member.maxHp}`, 12, member.down ? '#ff7a9a' : '#ffffff').setOrigin(1, 0));
      const tags = member.down ? ['Cần thuốc để đỡ dậy'] : conditionTags(member);
      if (tags.length) add(txt(this, x + 68, 141, tags.join(' · '), 11, '#ef7d57'));
      body(x + 12);
      const hurt = member.hp < member.maxHp;
      add(costButton(this, x + 12, 224, 136, 26, 'Băng bó', { bandage: 1 }, () => {
        if (useBandage(member)) { Sfx.pickup(); this.refresh(); }
      }, { size: 12, enabled: !member.down && hurt && s.inv.bandage > 0 }));
      add(costButton(this, x + 156, 224, 136, 26, 'Uống thuốc', { medicine: 1 }, () => {
        if (useMedicine(member)) { Sfx.pickup(); this.refresh(); }
      }, { size: 12, enabled: (member.down || hurt) && s.inv.medicine > 0, color: 0x5a2a4a, hover: 0x7a3a6a }));
    };
    // nút chọn: bấm để đổi sang lựa chọn kế tiếp
    const picker = (x, list, curId, short, set) => {
      const i = Math.max(0, list.findIndex((o) => o.id === curId));
      const cur = list[i];
      const b = add(button(this, x, 162, 280, 30, `${cur.name}  ▶`, () => { set(list[(i + 1) % list.length].id); this.refresh(); }, { size: 14, enabled: list.length > 1 }));
      hoverTip(this, b.bg, [cur.name, cur.note, ...(list.length > 1 ? ['Bấm để đổi.'] : [])]);
      add(txt(this, x + 140, 197, short(cur), 11, '#94b0c2').setOrigin(0.5, 0));
    };

    card(14, 'wife', 'Vợ', 'wife_0', fam.wife, (x) => {
      picker(x, WIFE_WEAPONS.filter((w) => !w.need || GS.ownsWeapon(w.need)), fam.wife.weapon, (c) => c.note, (id) => { fam.wife.weapon = id; });
    });
    card(328, 'child', 'Con', 'child_0', fam.child, (x) => {
      picker(x, CHILD_ROLES, fam.child.role, (c) => (c.id === 'lamp' && s.inv.battery <= 0 ? 'Hết pin, đèn sẽ không sáng!' : c.short), (id) => { fam.child.role = id; });
    });
    card(642, 'dog', 'Chó Mực', `${dogTex()}_0`, fam.dog, (x) => {
      if (s.house.kennel) add(txt(this, x + 140, 168, 'Chuồng: đã có', 13, '#a7f070').setOrigin(0.5, 0));
      else {
        const b = add(costButton(this, x, 162, 280, 30, 'Xây chuồng', KENNEL_COST, () => {
          if (GS.pay(KENNEL_COST)) { s.house.kennel = true; Sfx.repair(); this.refresh(); }
        }, { size: 13, enabled: GS.has(KENNEL_COST), color: 0x3a3a22, hover: 0x5a5a32 }));
        hoverTip(this, b.bg, ['Chuồng cho Mực', 'Mực gục sẽ về chuồng hồi sức rồi quay lại. Ban đêm bấm C để gọi Mực lui về hoặc xông lên.']);
      }
      const gear = (on, name) => `${name} ${on ? '✔' : '✖'}`;
      add(txt(this, x + 140, 197, `${gear(s.dogGear.collar, 'Vòng gai')}   ${gear(s.dogGear.armor, 'Áo giáp')}`, 11, '#94b0c2').setOrigin(0.5, 0));
    });

    // ---- nhà ----
    add(panel(this, 14, 272, 618, 172));
    add(txt(this, 26, 280, 'GIA CỐ NHÀ', 16, '#ffcd75'));
    const wall = s.house.wall || 0;
    add(txt(this, 138, 284, wall ? `Tường cấp ${wall}/${WALL_MAX}: đánh 100 mất ${100 - 15 * wall}` : 'Tường: chưa gia cố (Radio)', 11, wall ? '#a7f070' : '#94b0c2'));
    const hp = s.house.integrity / 100;
    const hg = add(this.add.graphics());
    add(txt(this, 400, 283, 'Độ bền nhà', 12, '#c8d8ff').setOrigin(1, 0));
    drawBar(hg, 410, 286, 160, 10, hp, hp > 0.4 ? 0xc8a070 : 0xb13e53);
    add(txt(this, 620, 283, `${Math.ceil(s.house.integrity)}%`, 12).setOrigin(1, 0));
    const lvlName = ['Chưa gia cố', 'Ván gỗ', 'Tấm thép'];
    Object.keys(OPENING_NAMES).forEach((k, i) => {
      const o = s.house.openings[k];
      const y = 314 + i * 42;
      const max = OPENING_MAX[o.lvl];
      add(txt(this, 26, y - 1, OPENING_NAMES[k], 14));
      add(txt(this, 26, y + 17, lvlName[o.lvl], 11, '#94b0c2'));
      const gg = add(this.add.graphics());
      drawBar(gg, 132, y + 9, 120, 10, o.hp / max, 0xc8a070);
      const missing = max - o.hp;
      const cost = { wood: Math.max(1, Math.ceil(missing / 30)) };
      if (missing > 0) add(costButton(this, 268, y, 120, 30, 'Sửa', cost, () => {
        if (GS.pay(cost)) { o.hp = max; Sfx.repair(); this.refresh(); }
      }, { size: 13, enabled: GS.has(cost) }));
      else add(txt(this, 328, y + 7, 'Nguyên vẹn', 12, '#94b0c2').setOrigin(0.5, 0));
      if (o.lvl < 2) {
        const c = UPGRADE[o.lvl + 1];
        add(costButton(this, 400, y, 220, 30, `Lắp ${lvlName[o.lvl + 1].toLowerCase()}`, c, () => {
          if (GS.pay(c)) { o.lvl++; o.hp = OPENING_MAX[o.lvl]; Sfx.repair(); this.refresh(); }
        }, { size: 13, enabled: GS.has(c), color: 0x3a3a22, hover: 0x5a5a32 }));
      } else add(txt(this, 510, y + 7, 'Cấp tối đa', 12, '#a7f070').setOrigin(0.5, 0));
    });

    // ---- bẫy & đèn ----
    add(panel(this, 644, 272, 302, 172));
    add(txt(this, 656, 280, 'BẪY & ĐÈN', 16, '#ffcd75'));
    const flood = s.house.flood || 0;
    if (flood) {
      const on = !s.house.floodOff;
      add(button(this, 800, 278, 134, 24, on ? `Đèn BẬT · ${flood * FLOOD_BATTERY} pin` : 'Đèn đang TẮT', () => {
        s.house.floodOff = on; this.refresh();
      }, { size: 11, color: on ? 0x6a5a1a : 0x333c57, hover: on ? 0x8a7a2a : 0x4a5578 }));
    }
    [
      ['Bẫy gai', s.house.spikes, 6 * trapSlots(), SPIKE_COST, () => { s.house.spikes++; }, 'Rải ngoài sân, đâm quái đi qua.'],
      ['Bình gas', s.house.gas, 3 * trapSlots(), GAS_COST, () => { s.house.gas++; }, 'Đặt trước cửa, nổ tung khi quái tới gần.'],
      ['Đèn pha', flood, FLOOD_MAX, FLOOD_COST, () => { s.house.flood = flood + 1; s.house.floodOff = false; },
        `Mỗi đèn tốn ${FLOOD_BATTERY} pin/đêm. Quái bị rọi chậm 25%, nhận +15% sát thương.`],
    ].forEach(([name, n, max, cost, build, note], i) => {
      const label = `${name} ${n}/${max}`;
      const y = 314 + i * 42;
      const b = n >= max
        ? button(this, 656, y, 278, 30, `${label} — đủ`, () => {}, { size: 13, enabled: false })
        : costButton(this, 656, y, 278, 30, label, cost, () => {
          if (GS.pay(cost)) { build(); Sfx.repair(); this.refresh(); }
        }, { size: 13, enabled: GS.has(cost) });
      add(b);
      hoverTip(this, b.bg, [name, note]);
    });

    // ---- bắt đầu ----
    const warn = isBossNight(s.day) ? [`⚠ ${ENEMIES[bossFor(s.day)].name} xuất hiện đêm nay`, '#ff7a9a'] : isFullMoon() ? ['● Đêm nay trăng rằm', '#ffcd75'] : null;
    if (warn) add(txt(this, 16, 478, warn[0], 18, warn[1]));
    else add(txt(this, 16, 482, 'Rê chuột lên từng mục để xem chi tiết.', 12, '#566c86'));
    add(button(this, 644, 462, 302, 56, 'BẮT ĐẦU ĐÊM  ☾', () => {
      GS.save();
      this.scene.start('Night');
    }, { size: 20, color: 0x4a2a5a, hover: 0x6a3a7a }));
  }

  /** Chế tạo / nâng cấp bằng nguyên liệu vừa mang về, kịp dùng ngay trong đêm. */
  openWorkbench() {
    this.bench?.destroy(true);
    const L = this.add.container(0, 0).setDepth(1000);
    this.bench = L;
    const add = (o) => { L.add(o); return o; };
    add(this.add.rectangle(0, 0, 960, 540, 0x000000, 0.75).setOrigin(0).setInteractive());
    const s = GS.s;
    const have = ['metal', 'parts', ...(isEndless() ? ['sap'] : []), 'nails', 'wood', 'fuel'].map((k) => `${ITEMS[k].name}: ${s.inv[k]}`).join('     ');
    add(txt(this, 480, 92, have, 14, '#c8d8ff').setOrigin(0.5, 0));
    drawWorkbench(this, add, 245, 122, () => { this.refresh(); this.openWorkbench(); });
    add(button(this, 400, 404, 160, 34, 'Xong', () => { this.bench.destroy(true); this.bench = null; }, { size: 14, color: 0x2d6a3a, hover: 0x3d8a4a }));
  }
}
