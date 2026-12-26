// Bàn chế tạo: nâng cấp vũ khí + công thức. Dùng chung cho buổi sáng ở nhà và lúc chuẩn bị đêm.
import { diff, isEndless } from '../data/difficulty.js';
import { GS, costText } from '../systems/GameState.js';
import { WEAPON_ORDER, WEAPONS, UPGRADE_COST, RECIPES, TRAITS, TRAIT_LEVELS, endlessCost, traitTier } from '../data/weapons.js';
import { craftCost } from '../systems/Perks.js';
import { Sfx } from '../systems/Sfx.js';
import { txt, button, panel, toast } from './Panel.js';
import { costButton, hideTip, hoverTip } from './Popup.js';
import { CORES, canForge, coreCount, coreOf } from '../systems/Cores.js';
import { openCores } from './CorePanel.js';

/** Vẽ vào vị trí (x, y), khung 470×268. add: hàm thêm vào container; refresh: vẽ lại sau khi chế tạo. */
export function drawWorkbench(scene, add, x, y, refresh) {
  const s = GS.s;
  const endless = isEndless();
  hideTip(scene);
  add(panel(scene, x, y, 470, 268));
  add(txt(scene, x + 14, y + 8, 'BÀN CHẾ TẠO — nâng cấp vũ khí', 18, '#ffcd75'));
  if (endless) add(txt(scene, x + 456, y + 5, `Rê tên: xem mốc  ·  Lõi: ${coreCount()}`, 11, coreCount() ? '#73eff7' : '#94b0c2').setOrigin(1, 0));
  // nhựa cây là thứ quyết định việc nâng cấp nên luôn hiện số đang có ngay trên bàn
  if (endless) {
    const n = add(txt(scene, x + 456, y + 20, `Nhựa: ${s.inv.sap}`, 13, '#a7f070').setOrigin(1, 0));
    add(scene.add.image(n.x - n.width - 10, y + 28, 'i_sap').setScale(1.5));
  }
  let cy = y + 40;
  for (const id of WEAPON_ORDER) {
    const w = s.weapons[id];
    if (!w) continue;
    add(scene.add.image(x + 24, cy + 10, `w_${id}`).setScale(2).setOrigin(0, 0.5));
    const tier = endless ? traitTier(w.lvl) : 0;
    const name = add(txt(scene, x + 66, cy + 2, `${WEAPONS[id].name}  Lv${w.lvl}/${diff().weaponMax}`, 13, tier ? '#73eff7' : '#ffffff'));
    if (endless) hoverTip(scene, name, [`${WEAPONS[id].name}: mốc đặc biệt`, ...TRAITS[id].map((t, i) => `${i < tier ? '✔' : '✖'} Cấp ${TRAIT_LEVELS[i]}: ${t}`)]);
    if (endless) {
      const core = coreOf(id);
      const b = add(button(scene, x + 404, cy, 56, 22, core ? `${CORES[core.id].name.slice(4)} ${core.r}` : 'Lõi', () => openCores(scene, id, refresh), {
        size: 10, color: 0x24405a, hover: 0x3a6a8a, enabled: !!core || coreCount() > 0 || canForge(), textColor: core ? CORES[core.id].color : '#ffffff',
      }));
      if (core) hoverTip(scene, b.bg, [`${CORES[core.id].name} bậc ${core.r}`, CORES[core.id].desc(core.r)]);
    }
    if (endless && w.lvl < diff().weaponMax) {
      const cost = craftCost(endlessCost(w.lvl + 1));
      add(costButton(scene, x + 230, cy, 170, 22, `Lv${w.lvl + 1}`, cost, () => {
        if (!GS.pay(cost)) return;
        w.lvl++;
        Sfx.repair();
        const k = TRAIT_LEVELS.indexOf(w.lvl);
        if (k >= 0) { Sfx.dawn(); toast(scene, `★ ${WEAPONS[id].name} cấp ${w.lvl}: ${TRAITS[id][k]}`, '#73eff7'); }
        refresh();
      }, { size: 12, enabled: GS.has(cost) }));
    } else if (w.lvl < diff().weaponMax) {
      const cost = craftCost(UPGRADE_COST[w.lvl + 1]);
      add(button(scene, x + 240, cy, 220, 22, `Nâng Lv${w.lvl + 1}: ${costText(cost)}`, () => {
        if (GS.pay(cost)) { w.lvl++; Sfx.repair(); refresh(); }
      }, { size: 11, enabled: GS.has(cost) }));
    } else {
      add(txt(scene, x + (endless ? 320 : 350), cy + 3, 'Tối đa', 12, '#a7f070').setOrigin(0.5, 0));
    }
    cy += 26;
  }
  // chỉ hiện công thức chưa làm (có rồi thì nằm ở danh sách trên) để không tràn khung
  const todo = Object.entries(RECIPES).filter(([id, rc]) => !(rc.kind === 'weapon' ? GS.ownsWeapon(id) : s.dogGear.collar));
  if (!todo.length) return;
  cy += 4;
  add(txt(scene, x + 14, cy, 'Chế tạo:', 14, '#c8d8ff'));
  cy += 22;
  for (const [id, rc] of todo) {
    const cost = craftCost(rc.cost);
    add(button(scene, x + 14, cy, 446, 22, `${rc.name}: ${costText(cost)}`, () => {
      if (!GS.pay(cost)) return;
      if (rc.kind === 'weapon') GS.giveWeapon(id);
      else s.dogGear.collar = true;
      Sfx.pickup();
      refresh();
    }, { size: 12, enabled: GS.has(cost), color: 0x3a3a22, hover: 0x5a5a32 }));
    cy += 26;
  }
}
