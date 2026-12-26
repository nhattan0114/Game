// Bảng radio: đặt hàng thả dù, thuê lính gác, sửa và gia cố nhà bằng vàng. Mở từ màn Nhà và màn Chuẩn bị đêm.
import { GS } from '../systems/GameState.js';
import { RADIO, radioBuy, soldOut, leanDrops } from '../systems/Radio.js';
import { ITEMS } from '../data/items.js';
import { Sfx } from '../systems/Sfx.js';
import { txt, button, panel } from './Panel.js';

/** onChange: gọi sau mỗi lần mua để màn bên dưới vẽ lại. */
export function openRadio(scene, onChange) {
  scene.radioLayer?.destroy(true);
  const L = scene.add.container(0, 0).setDepth(1000);
  scene.radioLayer = L;
  const add = (o) => { L.add(o); return o; };
  const { gold } = GS.s;
  add(scene.add.rectangle(0, 0, 960, 540, 0x05070c, 0.85).setOrigin(0).setInteractive());
  add(panel(scene, 180, 50, 600, 440));
  add(txt(scene, 200, 64, 'RADIO CỨU TRỢ', 22, '#ffcd75'));
  add(txt(scene, 760, 66, `${gold} vàng`, 18, '#ffcd75').setOrigin(1, 0));
  const rule = leanDrops() ? 'Máy bay cạn hàng: mỗi ngày chỉ còn 1 chuyến thả dù.' : 'Mỗi loại thả dù gọi được 1 lần mỗi ngày.';
  add(txt(scene, 200, 94, `${rule} ${GS.s.phase === 'dusk' ? 'Gọi lúc này thì hàng vào thẳng kho.' : 'Gọi buổi sáng thì ra Phố nhà mình nhặt thùng.'}`, 13, '#ffcd75'));
  RADIO.forEach((g, i) => {
    const y = 122 + i * 52;
    add(scene.add.rectangle(200, y, 560, 46, 0x1e2738).setOrigin(0));
    add(scene.add.image(226, y + 23, g.icon).setScale(g.icon === 'soldier_0' ? 2 : 3));
    add(txt(scene, 254, y + 5, g.name, 15));
    add(txt(scene, 254, y + 26, g.desc, 11, '#94b0c2'));
    const out = soldOut(g);
    add(button(scene, 620, y + 8, 130, 30, out ? g.done : `${g.price()} vàng`, () => {
      if (!radioBuy(g)) return;
      Sfx.coin();
      onChange();
      openRadio(scene, onChange);
      if (g.give) showDrop(scene, g.give);
    }, { size: out ? 11 : 14, enabled: !out && gold >= g.price(), color: 0x6a5a1a, hover: 0x8a7a2a }));
  });
  add(button(scene, 400, 444, 160, 34, 'Xong', () => { L.destroy(true); scene.radioLayer = null; }, { size: 14, color: 0x2d6a3a, hover: 0x3d8a4a }));
}

/** Thùng hàng bung dù rơi xuống, kèm danh sách món nhận được. */
function showDrop(scene, give) {
  const dusk = GS.s.phase === 'dusk';
  const c = scene.add.container(860, -60).setDepth(1100);
  const chute = scene.add.image(0, -44, 'parachute').setScale(3);
  c.add([chute, scene.add.image(0, 12, 'c_crate').setScale(3)]);
  scene.tweens.add({ targets: c, angle: { from: -5, to: 5 }, duration: 500, yoyo: true, repeat: 1 });
  scene.tweens.add({
    targets: c, y: 400, duration: 1300, ease: 'Sine.easeOut',
    onComplete: () => {
      chute.setVisible(false);
      c.setAngle(0);
      Sfx.pickup();
      const list = Object.entries(give).map(([k, n]) => `+${n} ${ITEMS[k].name.toLowerCase()}`).join('\n');
      c.add(txt(scene, 0, -24, dusk ? list : 'Ra Phố nhà mình\nnhặt thùng hàng!', 14, '#a7f070', { align: 'center' }).setOrigin(0.5, 1));
      scene.tweens.add({ targets: c, alpha: 0, delay: 1500, duration: 400, onComplete: () => c.destroy(true) });
    },
  });
}
