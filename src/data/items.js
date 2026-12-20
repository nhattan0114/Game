// Vật phẩm: tên hiển thị, trọng lượng trong túi (balo), mô tả.
export const ITEMS = {
  food: { name: 'Đồ hộp', w: 1, desc: 'Mỗi người (và Mực) ăn 1 phần mỗi sáng. Đói: yếu đi.' },
  water: { name: 'Nước sạch', w: 1, desc: 'Bạn, vợ, con uống 1 chai mỗi sáng. Khát: chậm đi.' },
  medicine: { name: 'Thuốc', w: 0.5, desc: 'Chữa ốm, hồi 45 máu, cứu người gục. (phím Z)' },
  bandage: { name: 'Băng gạc', w: 0.5, desc: 'Cầm máu, hồi 20 máu. (phím Q)' },
  wood: { name: 'Gỗ', w: 1, desc: 'Gia cố & sửa rào chắn.' },
  metal: { name: 'Sắt vụn', w: 1, desc: 'Nâng cấp vũ khí, tấm thép, bẫy.' },
  nails: { name: 'Đinh', w: 0.2, desc: 'Dùng để gia cố, làm bẫy.' },
  parts: { name: 'Linh kiện', w: 0.5, desc: 'Nâng cấp & chế tạo vũ khí.' },
  ammo: { name: 'Đạn súng lục', w: 0.1, desc: 'Cho súng lục.' },
  shell: { name: 'Đạn shotgun', w: 0.2, desc: 'Cho shotgun.' },
  fuel: { name: 'Xăng', w: 1.5, desc: '1 can = 1 bình súng phun lửa, làm bình gas.' },
  battery: { name: 'Pin', w: 0.3, desc: 'Cho đèn pin của con và đèn pha ngoài sân (cây quái sợ ánh sáng).' },
  sap: { name: 'Nhựa cây đột biến', w: 0.3, desc: 'Bán hoặc chế huyết thanh ở chỗ nhà khoa học. Sinh tồn: nâng vũ khí từ cấp 6.' },
};

export const ITEM_ORDER = ['food', 'water', 'medicine', 'bandage', 'wood', 'metal', 'nails', 'parts', 'ammo', 'shell', 'fuel', 'battery', 'sap'];

// Bảng rơi đồ theo loại vật chứa: [vật phẩm, trọng số, min, max]
export const LOOT_TABLES = {
  // sắt vụn, đồ ăn, nước là thứ hay thiếu nhất; đinh, pin, băng gạc chỉ rơi vừa đủ dùng
  trash: [['food', 14, 1, 1], ['water', 10, 1, 1], ['wood', 24, 1, 2], ['metal', 26, 1, 2], ['nails', 16, 2, 3], ['parts', 6, 1, 1], ['bandage', 3, 1, 1], ['gold', 10, 2, 6], [null, 14]],
  cabinet: [['food', 16, 1, 1], ['water', 14, 1, 1], ['medicine', 18, 1, 1], ['bandage', 10, 1, 1], ['wood', 10, 1, 2], ['nails', 12, 2, 4], ['battery', 10, 1, 2], ['ammo', 6, 4, 8], ['gold', 12, 3, 8]],
  fridge: [['food', 46, 1, 2], ['water', 34, 1, 2], [null, 25]],
  car: [['metal', 38, 1, 3], ['parts', 20, 1, 1], ['fuel', 20, 1, 1], ['battery', 15, 1, 1], ['water', 8, 1, 1], ['bandage', 4, 1, 1], ['gold', 10, 3, 8]],
  shelf: [['food', 39, 1, 2], ['water', 29, 1, 2], ['battery', 13, 1, 2], ['bandage', 6, 1, 1], ['medicine', 9, 1, 1], [null, 12]],
  medcab: [['medicine', 55, 1, 2], ['bandage', 30, 1, 2], ['water', 10, 1, 1]],
  hardware: [['wood', 30, 2, 4], ['metal', 42, 2, 3], ['nails', 38, 3, 5], ['parts', 17, 1, 2], ['fuel', 10, 1, 1]],
  police: [['ammo', 45, 6, 12], ['shell', 26, 2, 4], ['parts', 8, 1, 1], ['metal', 20, 1, 2], ['bandage', 8, 1, 1], ['medicine', 12, 1, 1], ['gold', 15, 5, 12]],
  labcrate: [['parts', 28, 1, 2], ['metal', 18, 1, 2], ['shell', 14, 2, 4], ['fuel', 22, 1, 1], ['medicine', 25, 1, 2], ['sap', 12, 1, 3], ['gold', 15, 8, 20]],
  crate: [['food', 20, 1, 2], ['water', 20, 1, 2], ['medicine', 14, 1, 1], ['ammo', 14, 6, 10], ['shell', 10, 2, 3], ['parts', 7, 1, 1], ['bandage', 6, 1, 1], ['metal', 14, 1, 2], ['wood', 20, 2, 3]],
  pallet: [['wood', 80, 2, 4], ['metal', 12, 1, 1], ['nails', 20, 2, 3], [null, 5]], // chồng pallet gỗ: nguồn gỗ chính
};

// Đạn chỉ bắt đầu xuất hiện khi đã có súng dùng được nó, để balo không bị chiếm chỗ vô ích.
export const AMMO_GUN = { ammo: 'pistol', shell: 'shotgun' };

// số lần bốc thăm theo loại vật chứa
export const LOOT_ROLLS = { trash: 1, cabinet: 2, fridge: 1, car: 2, shelf: 2, medcab: 2, hardware: 2, police: 2, labcrate: 2, crate: 3, pallet: 1 };

/**
 * ownsGun(id): đã có khẩu súng đó chưa; đạn của súng chưa có thì bị loại khỏi bảng rơi.
 * odds: hệ số trọng số theo món, tùy mức độ khó (xem data/difficulty.js).
 */
export function rollLoot(kind, rand = Math.random, ownsGun = () => true, odds = {}) {
  const table = LOOT_TABLES[kind].filter(([k]) => !AMMO_GUN[k] || ownsGun(AMMO_GUN[k]))
    .map(([k, w, ...q]) => [k, w * (odds[k] || 1), ...q]);
  const out = {};
  const rolls = LOOT_ROLLS[kind] || 1;
  for (let i = 0; i < rolls; i++) {
    const total = table.reduce((s, e) => s + e[1], 0);
    let r = rand() * total;
    for (const e of table) {
      r -= e[1];
      if (r <= 0) {
        if (e[0]) {
          const q = e[2] + Math.floor(rand() * (e[3] - e[2] + 1));
          out[e[0]] = (out[e[0]] || 0) + q;
        }
        break;
      }
    }
  }
  return out;
}
