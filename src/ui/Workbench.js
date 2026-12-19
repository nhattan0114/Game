// Bàn chế tạo: nâng cấp vũ khí + công thức. Dùng chung cho buổi sáng ở nhà và lúc chuẩn bị đêm.
import { diff } from '../data/difficulty.js';
import { GS, costText } from '../systems/GameState.js';
import { WEAPON_ORDER, WEAPONS, UPGRADE_COST, RECIPES } from '../data/weapons.js';
import { craftCost } from '../systems/Perks.js';
import { Sfx } from '../systems/Sfx.js';
import { txt, button, panel } from './Panel.js';

/** Vẽ vào vị trí (x, y), khung 470×268. add: hàm thêm vào container; refresh: vẽ lại sau khi chế tạo. */
export function drawWorkbench(scene, add, x, y, refresh) {
  const s = GS.s;
  add(panel(scene, x, y, 470, 268));
  add(txt(scene, x + 14, y + 8, 'BÀN CHẾ TẠO — nâng cấp vũ khí', 18, '#ffcd75'));
  let cy = y + 38;
  for (const id of WEAPON_ORDER) {
    const w = s.weapons[id];
    if (!w) continue;
    add(scene.add.image(x + 24, cy + 10, `w_${id}`).setScale(2).setOrigin(0, 0.5));
    add(txt(scene, x + 66, cy + 2, `${WEAPONS[id].name}  Lv${w.lvl}/${diff().weaponMax}`, 13));
    if (w.lvl < diff().weaponMax) {
      const cost = craftCost(UPGRADE_COST[w.lvl + 1]);
      add(button(scene, x + 240, cy, 220, 22, `Nâng Lv${w.lvl + 1}: ${costText(cost)}`, () => {
        if (GS.pay(cost)) { w.lvl++; Sfx.repair(); refresh(); }
      }, { size: 11, enabled: GS.has(cost) }));
    } else {
      add(txt(scene, x + 350, cy + 3, 'Tối đa', 12, '#a7f070').setOrigin(0.5, 0));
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
