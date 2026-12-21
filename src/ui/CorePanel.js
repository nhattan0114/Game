// Bảng gắn Lõi cây vào một vũ khí (chế độ Sinh tồn). Mở từ bàn chế tạo.
import { GS } from '../systems/GameState.js';
import { WEAPONS } from '../data/weapons.js';
import { CORES, CORE_MAX, canForge, coreCount, coreOf, fitCore, forgeCore, forgePrice } from '../systems/Cores.js';
import { Sfx } from '../systems/Sfx.js';
import { txt, button, panel } from './Panel.js';
import { hideTip } from './Popup.js';

/** onChange: gọi khi đóng bảng sau khi đã gắn lõi, để màn bên dưới vẽ lại. */
export function openCores(scene, wid, onChange, changed = false) {
  hideTip(scene);
  scene.coreLayer?.destroy(true);
  const L = scene.add.container(0, 0).setDepth(1150);
  scene.coreLayer = L;
  const add = (o) => { L.add(o); return o; };
  const close = () => {
    L.destroy(true);
    scene.coreLayer = null;
    if (changed) onChange();
  };
  const cur = coreOf(wid);
  add(scene.add.rectangle(0, 0, 960, 540, 0x05070c, 0.85).setOrigin(0).setInteractive());
  add(panel(scene, 170, 80, 620, 380));
  add(scene.add.image(192, 108, `w_${wid}`).setScale(2).setOrigin(0, 0.5));
  add(txt(scene, 240, 94, `Lõi cây cho ${WEAPONS[wid].name}`, 22, '#73eff7'));
  add(txt(scene, 770, 98, `Đang có: ${coreCount()} lõi`, 16, '#ffcd75').setOrigin(1, 0));
  add(txt(scene, 190, 128, 'Hạ boss được 1 lõi, qua mỗi chặng 30 đêm được 2 lõi. Gắn cùng loại để lên bậc; đổi loại thì mất lõi cũ.', 12, '#94b0c2'));
  Object.entries(CORES).forEach(([id, c], i) => {
    const y = 154 + i * 62;
    const on = cur?.id === id;
    const r = on ? cur.r : 0;
    const full = r >= CORE_MAX;
    add(scene.add.rectangle(190, y, 580, 56, on ? 0x24405a : 0x1e2738).setOrigin(0));
    add(txt(scene, 204, y + 6, `${c.name}${on ? `  bậc ${r}/${CORE_MAX}` : ''}`, 16, c.color));
    add(txt(scene, 204, y + 30, full ? c.desc(r) : `${on ? 'Bậc sau: ' : ''}${c.desc(r + 1)}`, 12, '#c8d8ff'));
    const label = full ? 'Tối đa' : on ? 'Lên bậc' : cur ? 'Đổi lõi' : 'Gắn';
    // đổi lõi là mất lõi cũ nên phải bấm hai lần
    let sure = on || !cur;
    const b = add(button(scene, 650, y + 12, 108, 32, label, () => {
      if (!sure) { sure = true; b.label.setText('Mất lõi cũ?'); return; }
      if (!fitCore(wid, id)) return;
      Sfx.dawn();
      GS.save();
      openCores(scene, wid, onChange, true);
    }, { size: 13, enabled: !full && coreCount() > 0, color: 0x2a5a6a, hover: 0x3a7a8a }));
  });
  const price = forgePrice();
  add(button(scene, 190, 412, 330, 34, `Ép 1 lõi: ${price.gold} vàng + ${price.sap} nhựa`, () => {
    if (!forgeCore()) return;
    Sfx.dawn();
    GS.save();
    openCores(scene, wid, onChange, true);
  }, { size: 13, enabled: canForge(), color: 0x5a4a1e, hover: 0x7a6a2e }));
  add(button(scene, 610, 412, 160, 34, 'Xong', close, { size: 14, color: 0x2d6a3a, hover: 0x3d8a4a }));
}
