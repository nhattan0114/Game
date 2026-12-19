// Bảng đồng đội + hàng rào ngoài sân. Mở được từ màn Nhà và màn Chuẩn bị đêm.
import { GS, costText } from '../systems/GameState.js';
import { MATES, mate, hasMate, fences, FENCE_NAMES, FENCE_LVL, FENCE_MAX, FENCE_COST } from '../systems/Team.js';
import { useBandage, useMedicine } from '../systems/Survival.js';
import { Sfx } from '../systems/Sfx.js';
import { ITEMS } from '../data/items.js';
import { conditionTags } from '../systems/Condition.js';
import { txt, button, panel, drawBar } from './Panel.js';

/** onChange: gọi sau mỗi thay đổi để màn bên dưới vẽ lại số đồ. */
export function openTeam(scene, onChange) {
  scene.teamLayer?.destroy(true);
  const L = scene.add.container(0, 0).setDepth(1000);
  scene.teamLayer = L;
  const add = (o) => { L.add(o); return o; };
  const redo = () => { onChange(); openTeam(scene, onChange); };
  const s = GS.s;
  add(scene.add.rectangle(0, 0, 960, 540, 0x05070c, 0.94).setOrigin(0).setInteractive());
  add(txt(scene, 480, 14, 'ĐỒNG ĐỘI', 24, '#ffcd75').setOrigin(0.5, 0));
  const have = ['wood', 'metal', 'nails', 'bandage', 'medicine', 'food'].map((k) => `${ITEMS[k].name}: ${s.inv[k]}`).join('     ');
  add(txt(scene, 480, 48, have, 13, '#c8d8ff').setOrigin(0.5, 0));

  Object.entries(MATES).forEach(([id, d], i) => {
    const x = 60 + i * 430;
    const y = 76;
    const m = mate(id);
    add(panel(scene, x, y, 410, 194));
    const img = add(scene.add.image(x + 42, y + 48, `${d.tex}_0`).setScale(4));
    if (!m.joined) {
      img.setTintFill(0x2b3a55);
      add(txt(scene, x + 86, y + 12, `Chưa gặp — ${d.job}`, 17));
      add(txt(scene, x + 86, y + 40, d.hint, 13, '#ffcd75', { wordWrap: { width: 310 } }));
      add(txt(scene, x + 14, y + 94, d.role, 12, '#94b0c2', { wordWrap: { width: 384 } }));
      add(txt(scene, x + 14, y + 168, `Tìm ở: ${d.zoneText}`, 13, '#a7f070'));
      return;
    }
    if (m.down) img.setTint(0x555555).setAngle(90);
    add(txt(scene, x + 86, y + 8, `${m.name} — ${d.job}`, 17));
    const g = add(scene.add.graphics());
    drawBar(g, x + 86, y + 36, 150, 10, m.hp / m.maxHp, 0x38b764);
    add(txt(scene, x + 244, y + 32, m.down ? 'GỤC' : `${Math.ceil(m.hp)}/${m.maxHp}`, 12, m.down ? '#ff7a9a' : '#ffffff'));
    add(txt(scene, x + 86, y + 53, `Cấp ${m.lvl}: ${d.stat(m.lvl)}`, 12, '#ffcd75'));
    const tags = conditionTags(m);
    add(txt(scene, x + 86, y + 71, tags.length ? tags.join(' · ') : `${d.gift}, ăn 1 đồ hộp`, 12, tags.length ? '#ef7d57' : '#a7f070'));
    add(txt(scene, x + 14, y + 96, d.role, 12, '#94b0c2', { wordWrap: { width: 384 } }));
    add(button(scene, x + 14, y + 158, 130, 26, `Băng gạc (${s.inv.bandage})`, () => { if (useBandage(m)) redo(); }, { size: 12, enabled: !m.down && m.hp < m.maxHp && s.inv.bandage > 0 }));
    add(button(scene, x + 152, y + 158, 130, 26, `Thuốc (${s.inv.medicine})`, () => { if (useMedicine(m)) redo(); }, { size: 12, enabled: (m.down || m.hp < m.maxHp) && s.inv.medicine > 0, color: 0x5a2a4a, hover: 0x7a3a6a }));
  });

  // ---- hàng rào ----
  add(panel(scene, 60, 284, 840, 190));
  add(txt(scene, 74, 292, 'HÀNG RÀO NGOÀI SÂN', 17, '#ffcd75'));
  const can = hasMate('builder') && !mate('builder').down;
  const note = can ? 'Chặn quái từ xa; bạn, Mực và đạn vẫn đi qua được. Dựng đủ 3 đoạn để bịt kín sân. Rào thép có gai đâm lại quái.'
    : hasMate('builder') ? 'Bác Tư đang gục, cần thuốc mới dựng rào được.' : 'Cần có thợ xây trong đội để dựng rào.';
  add(txt(scene, 74, 317, note, 12, can ? '#94b0c2' : '#ef7d57'));
  fences().forEach((f, i) => {
    const y = 344 + i * 42;
    const fell = f.lvl > 0 && f.hp <= 0;
    add(txt(scene, 74, y + 5, FENCE_NAMES[i], 14));
    add(txt(scene, 170, y + 6, fell ? 'Đã đổ' : FENCE_LVL[f.lvl], 12, fell ? '#ff7a9a' : '#c8d8ff'));
    if (f.lvl) {
      const max = FENCE_MAX[f.lvl];
      const g = add(scene.add.graphics());
      drawBar(g, 250, y + 8, 130, 11, f.hp / max, 0xc8a070);
      add(txt(scene, 388, y + 5, `${Math.ceil(f.hp)}/${max}`, 12));
      const miss = max - f.hp;
      const c = { wood: Math.max(1, Math.ceil(miss / 80)) };
      add(button(scene, 470, y, 160, 28, miss > 0 ? `Sửa (${c.wood} gỗ)` : 'Nguyên vẹn', () => {
        if (GS.pay(c)) { f.hp = max; Sfx.repair(); redo(); }
      }, { size: 12, enabled: can && miss > 0 && GS.has(c) }));
    }
    if (f.lvl < 2) {
      const c = FENCE_COST[f.lvl + 1];
      add(button(scene, 642, y, 244, 28, `${FENCE_LVL[f.lvl + 1]}: ${costText(c)}`, () => {
        if (GS.pay(c)) { f.lvl++; f.hp = FENCE_MAX[f.lvl]; Sfx.repair(); redo(); }
      }, { size: 12, enabled: can && GS.has(c), color: 0x3a3a22, hover: 0x5a5a32 }));
    } else add(txt(scene, 764, y + 6, 'Tối đa', 12, '#a7f070').setOrigin(0.5, 0));
  });
  add(button(scene, 400, 486, 160, 36, 'Xong', () => { L.destroy(true); scene.teamLayer = null; }, { size: 15, color: 0x2d6a3a, hover: 0x3d8a4a }));
}
