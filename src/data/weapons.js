// Vũ khí của người chơi. type: melee | ranged. ammo: khóa trong kho (null = vô hạn).
export const WEAPONS = {
  pipe: { name: 'Ống thép', type: 'melee', dmg: 12, rate: 420, range: 22, arc: 1.4, knock: 70 },
  bat: { name: 'Gậy bóng chày', type: 'melee', dmg: 18, rate: 460, range: 24, arc: 1.5, knock: 150 },
  axe: { name: 'Rìu cứu hỏa', type: 'melee', dmg: 30, rate: 620, range: 25, arc: 1.3, knock: 90 },
  slingshot: { name: 'Súng cao su', type: 'ranged', dmg: 9, rate: 520, speed: 260, life: 650, tex: 'b_pebble', ammo: null, spread: 0.04 },
  pistol: { name: 'Súng lục', type: 'ranged', dmg: 16, rate: 280, speed: 420, life: 600, tex: 'b_bullet', ammo: 'ammo', mag: 8, reload: 1100, spread: 0.05 },
  shotgun: { name: 'Shotgun', type: 'ranged', dmg: 9, pellets: 5, rate: 850, speed: 380, life: 330, tex: 'b_pellet', ammo: 'shell', mag: 2, reload: 1400, spread: 0.35 },
  flamer: { name: 'Súng phun lửa chế', type: 'ranged', dmg: 4, rate: 70, speed: 170, life: 380, tex: 'b_flame', ammo: 'fuel', mag: 40, tank: true, reload: 1500, spread: 0.25, fire: true },
};

export const WEAPON_ORDER = ['pipe', 'bat', 'axe', 'slingshot', 'pistol', 'shotgun', 'flamer'];

export const UPGRADE_COST = {
  2: { metal: 2, parts: 1 },
  3: { metal: 3, parts: 3 },
  4: { metal: 4, parts: 3 }, // cấp 4-5: từ mức Thường, cấp 6-7: mức Khó (weaponMax ở difficulty.js)
  5: { metal: 5, parts: 4 },
  6: { metal: 6, parts: 5 },
  7: { metal: 7, parts: 6 },
};

/** Hệ số sát thương theo cấp: cấp 2-3 mỗi cấp +35%, từ cấp 4 mỗi cấp +12% sát thương gốc. */
export const weaponDmgMul = (lvl, step = 0.12) => 1 + 0.35 * (Math.min(lvl, 3) - 1) + step * Math.max(0, lvl - 3);

/**
 * Giá nâng lên cấp lvl ở chế độ Sinh tồn (40 cấp): tăng mãi theo cấp, để sắt, linh kiện và gỗ dư về sau có chỗ dùng.
 * Từ cấp 6 tốn thêm gỗ và nhựa cây, thứ kiếm được theo số quái hạ. Nhựa tăng theo bình phương cấp: cấp 40 tốn 53.
 */
export function endlessCost(lvl) {
  const cost = { metal: 2 + Math.floor(lvl / 3), parts: 1 + Math.floor(lvl / 5) };
  if (lvl >= 6) cost.wood = Math.floor(lvl / 2);
  if (lvl >= 6) cost.sap = Math.floor((lvl * lvl) / 30);
  return cost;
}

/** Các cấp mở hiệu ứng đặc biệt ở chế độ Sinh tồn. Cách hoạt động: systems/WeaponTraits.js. */
export const TRAIT_LEVELS = [5, 10, 15, 25, 40];
export const TRAITS = {
  pipe: ['30% làm choáng 0,5 giây', 'Đánh rộng và xa hơn', 'Đòn thứ ba mạnh gấp đôi', 'Đòn thứ ba hất văng cả nhóm', 'Đòn thứ ba tạo sóng chấn động quanh người'],
  bat: ['Đẩy lùi xa hơn 60%', 'Vung trúng bào tử thì đánh tan nó', 'Quái bị đánh bật va vào nhau mất máu', '35% làm choáng 0,9 giây', 'Bào tử bị đánh bật lại và phát nổ'],
  axe: ['Gây chảy máu 2 giây', '+30% sát thương lên quái to và boss', 'Kết liễu quái còn dưới 15% máu (trừ boss)', 'Mỗi quái hạ được hồi 2 máu', 'Cứ bốn đòn có một đòn chém xoáy quanh người'],
  slingshot: ['Đá nảy sang 1 quái nữa (còn 60% sức)', 'Làm chậm 40% trong 1,5 giây', 'Bắn 2 viên, mỗi viên 70% sức', 'Đá nảy tới 3 lần, mỗi lần còn 60% sức', '15% đá phát nổ'],
  pistol: ['Đạn xuyên 1 quái', 'Nạp đạn nhanh hơn 35%', '+15% chí mạng', 'Đạn xuyên 3 quái', 'Hạ quái được hoàn 1 viên vào băng'],
  shotgun: ['+30% sát thương, đẩy lùi mạnh hơn', 'Thêm 2 viên mỗi phát', 'Thêm 2 viên vào băng', 'Bắn gần làm choáng', 'Đạn lửa thiêu cháy quái'],
  flamer: ['Cháy lâu gần gấp đôi', 'Bình to hơn 50%, đỡ tốn xăng', 'Lửa lan sang quái đứng cạnh', 'Để lại vệt lửa trên đất', 'Quái đang cháy chết thì nổ'],
};
/** Số mốc đã mở ở cấp này (0-5). */
export const traitTier = (lvl) => TRAIT_LEVELS.filter((l) => lvl >= l).length;

/** Chỉ số thực tế theo cấp nâng cấp. Tốc độ đánh và băng đạn chỉ tăng tới cấp 3. */
export function weaponStats(id, lvl = 1, step = 0.12) {
  const w = WEAPONS[id];
  const s = { ...w, lvl };
  const n = Math.min(lvl, 3) - 1;
  s.dmg = w.dmg * weaponDmgMul(lvl, step);
  s.rate = w.rate * (1 - 0.12 * n);
  if (w.mag && !w.tank) s.mag = w.mag + Math.floor(w.mag * 0.5 * n);
  if (w.tank) s.mag = w.mag + 10 * n;
  return s;
}

// Công thức chế tạo ở bàn làm việc tại nhà
export const RECIPES = {
  slingshot: { name: 'Súng cao su', cost: { wood: 2, nails: 1 }, kind: 'weapon' },
  flamer: { name: 'Súng phun lửa chế', cost: { metal: 3, parts: 3, fuel: 1 }, kind: 'weapon' },
  collar: { name: 'Vòng cổ gai (chó)', cost: { metal: 1, nails: 3 }, kind: 'dog' },
};
