// Ba mức độ khó, chọn khi bắt đầu ván mới và giữ tới hết ván (GS.s.diff).
import { GS, MAX_DAYS } from '../systems/GameState.js';

// stashMin: phút trong game mỗi lần cất đồ ở cổng nhà | loot: tỉ lệ giữ lại mỗi món khi lục đồ
// restock: tỉ lệ một chỗ đã lục có đồ lại mỗi sáng | price: giá mua và Radio | hp, dmg: máu, sát thương quái
// odds: món nào dễ / khó gặp hơn so với bảng rơi gốc. Vũ khí nhiều cấp hơn cần nhiều linh kiện, sắt hơn;
// quái trâu hơn cần nhiều đạn hơn; đồ hồi máu ít đi để phải né đòn.
// weaponMax: cấp vũ khí tối đa | wifeShare: phần sát thương nâng cấp vũ khí mà vợ được hưởng
// moon: phần sức mạnh cộng thêm của đêm trăng rằm (1 = trọn hệ số MOON ở systems/Plant.js)
// finale: đêm 10, count = phần số quái so với đủ đợt, boss = phần máu Mẹ Cây. Bỏ trống: 1
export const DIFFS = {
  easy: { name: 'Dễ', color: '#a7f070', note: 'Thong thả làm quen', stashMin: 30, loot: 1, restock: 0.3, price: 1, hp: 1, dmg: 1, weaponMax: 3, odds: { parts: 1.5 }, wifeShare: 0, finale: { count: 0.9, boss: 1 } },
  normal: { name: 'Thường', color: '#ffcd75', note: 'Phải né đòn và tính toán', stashMin: 45, loot: 0.9, restock: 0.25, price: 1.1, hp: 1.2, dmg: 1.2, weaponMax: 5, odds: { parts: 2.1, metal: 1.15, fuel: 1.15, food: 1.1, ammo: 1.15, shell: 1.5, medicine: 0.85, bandage: 0.95 }, wifeShare: 0.5, moon: 0.5, finale: { count: 0.78, boss: 0.9 } },
  hard: { name: 'Khó', color: '#ff7a6a', note: 'Thiếu thốn, quái rất đau', stashMin: 60, loot: 0.8, restock: 0.2, price: 1.25, hp: 1.4, dmg: 1.45, weaponMax: 7, odds: { parts: 2, metal: 1.8, fuel: 1.4, food: 0.9, water: 0.8, ammo: 1.4, shell: 1.8, medicine: 0.75, bandage: 0.95 }, wifeShare: 0.5, moon: 0.35, finale: { count: 0.78, boss: 0.8 } },
  // Chế độ riêng, không giới hạn ngày: quái theo ngày ở data/enemies.js, mốc vũ khí ở data/weapons.js.
  // weaponStep: sát thương cộng thêm mỗi cấp từ cấp 4 (các mức khác 0.12); thấp hơn vì còn có mốc đặc biệt
  survival: { name: 'Sinh tồn', color: '#73eff7', note: 'Không có trực thăng. Trụ được bao nhiêu đêm?', endless: true, stashMin: 45, loot: 0.9, restock: 0.3, price: 1.1, hp: 1.25, dmg: 1.2, weaponMax: 40, weaponStep: 0.08, odds: { parts: 2.1, metal: 1.4, fuel: 1.2, food: 1.15, water: 1.05, ammo: 1.25, shell: 1.5, medicine: 0.85, bandage: 0.95 }, wifeShare: 0.5 },
};

export const diff = () => DIFFS[GS.s?.diff] || DIFFS.easy;
export const isEndless = () => !!diff().endless;
/** Hệ số riêng của đêm 10 theo mức độ (Sinh tồn không có). */
export const finale = (day, key) => (day === MAX_DAYS && diff().finale?.[key]) || 1;
/** "Mức Thường" hoặc "Chế độ Sinh tồn". */
export const modeText = () => `${isEndless() ? 'Chế độ' : 'Mức'} ${diff().name}`;
/** "7/10", hoặc chỉ "7" khi không giới hạn ngày. */
export const dayText = () => (isEndless() ? `${GS.s.day}` : `${GS.s.day}/${MAX_DAYS}`);
export const priceOf = (gold) => Math.round(gold * diff().price);

/** Bớt đồ lục được theo mức độ: từng món một, không đụng tới vàng và linh kiện. */
export function thinLoot(contents) {
  const keep = diff().loot;
  if (keep >= 1) return contents;
  for (const [k, n] of Object.entries(contents)) {
    if (k === 'gold' || k === 'parts') continue;
    let left = 0;
    for (let i = 0; i < n; i++) if (Math.random() < keep) left++;
    if (left) contents[k] = left; else delete contents[k];
  }
  return contents;
}
