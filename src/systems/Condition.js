// Thể trạng: đói, khát, ốm làm giảm hiệu quả công việc và tốc độ (thay cho việc chỉ trừ máu).
// hungry / thirsty là số ngày nhịn liên tiếp; nhịn từ ngày thứ 2 thì phạt nặng hơn.
import { GS } from './GameState.js';
import { mate, hasMate, MATES } from './Team.js';

const PENALTY = [1, 0.8, 0.65]; // hệ số theo số ngày đói / khát
const SICK = 0.75;
export const MISS_HP = 8; // máu mất mỗi sáng cho mỗi thứ bị thiếu

const pen = (days) => PENALTY[Math.min(2, days || 0)];
const pct = (k) => Math.round((1 - k) * 100);

/** Hiệu quả công việc: sát thương, sửa rào, chữa thương… (đói và ốm làm yếu đi). */
export const workMul = (m) => pen(m.hungry) * (m.sick ? SICK : 1);
/** Nhịp làm việc và tốc độ đi (khát và ốm làm chậm lại). */
export const paceMul = (m) => pen(m.thirsty) * (m.sick ? SICK : 1);
/** Máu nhận được khi y tá chữa: đang đói hoặc khát thì chỉ còn một nửa. */
export const healTakenMul = (m) => (m.hungry || m.thirsty ? 0.5 : 1);

/** Nhãn ngắn cho thẻ nhân vật. */
export function conditionTags(m) {
  const out = [];
  if (m.hungry) out.push(`Đói -${pct(pen(m.hungry))}% sức`);
  if (m.thirsty) out.push(`Khát -${pct(pen(m.thirsty))}% tốc`);
  return out;
}

/** Dòng giải thích các bất lợi của người chơi trên HUD. */
export function playerDebuffs() {
  const p = GS.s.player;
  const out = [];
  if (p.sick) out.push(`ỐM: -${pct(SICK)}% sát thương và tốc độ, ho mất máu — [Z] thuốc`);
  if (p.hungry) out.push(`ĐÓI: -${pct(pen(p.hungry))}% sát thương`);
  if (p.thirsty) out.push(`KHÁT: -${pct(pen(p.thirsty))}% tốc độ`);
  return out;
}

/** Cả nhà theo thứ tự ưu tiên ăn uống: con, vợ, bạn, Mực, đồng đội. */
export function household() {
  const { family, player } = GS.s;
  return [
    { name: 'Con', m: family.child, drinks: true },
    { name: 'Vợ', m: family.wife, drinks: true },
    { name: 'Bạn', m: player, drinks: true },
    { name: 'Mực', m: family.dog, drinks: false },
    ...Object.keys(MATES).filter(hasMate).map((id) => ({ name: MATES[id].name, m: mate(id), drinks: false })),
  ];
}

/** Số phần ăn / nước còn thiếu của những người đang đói khát. */
export function mealNeeds() {
  const all = household();
  return { food: all.filter((h) => h.m.hungry).length, water: all.filter((h) => h.m.thirsty).length };
}

/** Ăn bù buổi tối bằng đồ vừa mang về: ai được ăn/uống thì hết bất lợi ngay. */
export function catchUpMeal() {
  const { inv } = GS.s;
  for (const { m } of household()) {
    if (m.hungry && inv.food > 0) { inv.food--; m.hungry = 0; }
    if (m.thirsty && inv.water > 0) { inv.water--; m.thirsty = 0; }
  }
}
