// Đồng đội tìm được khi khám phá thành phố + hàng rào ngoài sân do thợ xây dựng.
import { GS } from './GameState.js';
import { careMul } from '../data/enemies.js';

export const MATE_MAX_LVL = 5;

export const builderRepair = (l) => Math.round((12 + 3 * l) * careMul(GS.s.day));
export const builderDmg = (l) => 12 + 4 * l;
export const nurseHeal = (l) => Math.round((5 + l) * careMul(GS.s.day));
export const nurseEvery = (l) => 3600 - 200 * l;

export const MATES = {
  builder: {
    name: 'Bác Tư', job: 'Thợ xây', tex: 'builder', hp: 90, perLvl: 12, zone: 'hardware', zoneText: 'Khu xưởng', cell: [32, 20],
    hint: 'Nghe nói có người thợ xây kẹt ở Khu xưởng, bị cây quái vây.',
    role: 'Tuyến trước: giữ hàng rào ngoài sân. Trong đêm tự sửa và dựng lại rào bị phá (tốn gỗ, hết gỗ thì dùng đinh). Rảnh tay hoặc hết vật liệu thì xách búa đi đánh quái.',
    stat: (l) => `sửa +${builderRepair(l)} mỗi nhịp, búa ${builderDmg(l)} ST`,
    gift: 'Mỗi sáng nhặt về 3 gỗ, 1 sắt vụn',
  },
  nurse: {
    name: 'Cô Lan', job: 'Y tá', tex: 'nurse', hp: 60, perLvl: 8, zone: 'market', zoneText: 'Khu chợ', cell: [26, 13],
    hint: 'Có cô y tá còn ở lại nhà thuốc Khu chợ, đang thiếu nước và thuốc.',
    role: 'Trong nhà: chữa cho người yếu nhất, ném băng tới tận hàng rào (xa nhà thì hồi 60%). Có thuốc thì đỡ người gục dậy, và mỗi đêm 1 lần cứu bạn khi bạn ngã.',
    stat: (l) => `hồi ${nurseHeal(l)} máu mỗi ${(nurseEvery(l) / 1000).toFixed(1)} giây`,
    gift: 'Mỗi sáng làm 1 thuốc hoặc 1 băng gạc',
    needs: { water: 2, medicine: 1 },
  },
};

/** Trạng thái đồng đội (tự tạo cho save cũ). stage: 0 chưa giúp, 1 đang giúp, 2 đã giúp xong. */
export function mate(id) {
  const s = GS.s;
  s.mates = s.mates || {};
  if (!s.mates[id]) s.mates[id] = { name: MATES[id].name, stage: 0, joined: false, hp: MATES[id].hp, maxHp: MATES[id].hp, down: false, lvl: 1 };
  return s.mates[id];
}
export const hasMate = (id) => mate(id).joined;
export const teamSize = () => Object.keys(MATES).filter(hasMate).length;

/** Tính lại máu tối đa của đồng đội theo cấp và theo ngày; phần tăng thêm cộng luôn vào máu hiện tại. */
export function refreshMates() {
  for (const id of Object.keys(MATES)) {
    const m = mate(id);
    const max = Math.round((MATES[id].hp + MATES[id].perLvl * (m.lvl - 1)) * careMul(GS.s.day));
    if (max > m.maxHp && !m.down) m.hp += max - m.maxHp;
    m.maxHp = max;
    m.hp = Math.min(m.hp, max);
  }
}

export function joinMate(id) {
  refreshMates();
  const m = mate(id);
  Object.assign(m, { stage: 2, joined: true, down: false, hp: m.maxHp });
}

/** Phím debug: có đủ đồng đội và hàng rào thép ngay. */
export function debugTeam() {
  Object.keys(MATES).forEach(joinMate);
  for (const f of fences()) Object.assign(f, { lvl: 2, hp: FENCE_MAX[2] });
}

/** Qua mỗi đêm cùng nhau, đồng đội quen việc hơn (lên cấp). */
export function matesAfterNight() {
  const out = [];
  for (const id of Object.keys(MATES)) {
    const m = mate(id);
    if (!m.joined) continue;
    if (m.down) { out.push({ text: `${m.name} bị thương nặng — cần thuốc.`, color: '#ff7a9a' }); continue; }
    if (m.lvl >= MATE_MAX_LVL) continue;
    m.lvl++;
    refreshMates();
    out.push({ text: `★ ${m.name} lên cấp ${m.lvl}!`, color: '#ffcd75' });
  }
  return out;
}

/** Buổi sáng: ai cũng góp đồ về (phần ăn tính chung với cả nhà ở Condition.household). */
export function matesMorning() {
  const s = GS.s;
  const out = [];
  const got = [];
  for (const id of Object.keys(MATES)) {
    const m = mate(id);
    if (!m.joined) continue;
    if (m.down) continue;
    if (!m.hungry) m.hp = Math.min(m.maxHp, m.hp + 8);
    if (id === 'builder') { GS.add('wood', 3); GS.add('metal', 1); got.push(`${m.name} nhặt 3 gỗ, 1 sắt vụn`); }
    else if (s.day % 2) { GS.add('medicine', 1); got.push(`${m.name} pha 1 thuốc`); }
    else { GS.add('bandage', 1); got.push(`${m.name} làm 1 băng gạc`); }
  }
  if (got.length) out.push({ text: `${got.join(', ')}.`, color: '#a7f070' });
  return out;
}

// ---------- hàng rào ngoài sân ----------
export const FENCE_X = 200;
export const FENCE_NAMES = ['Đoạn trên', 'Đoạn giữa', 'Đoạn dưới'];
export const FENCE_LVL = ['Chưa dựng', 'Cọc gỗ', 'Rào thép'];
export const FENCE_MAX = [0, 240, 540];
export const FENCE_GNAW = 0.4; // cọc chịu cắn tốt, nhưng đòn đập/ném của Gốc cây khổng lồ vẫn ăn trọn
export const STEEL_THORN = 14; // gai rào thép đâm lại quái đang cắn, mỗi 1.5 giây
export const FENCE_COST = { 1: { wood: 3, nails: 2 }, 2: { metal: 3, nails: 2 } };

/** 3 đoạn rào, mỗi đoạn cao 64px, phủ kín chiều dọc sân. */
export function fences() {
  const s = GS.s;
  if (!s.fences) s.fences = [0, 1, 2].map(() => ({ lvl: 0, hp: 0 }));
  return s.fences;
}
