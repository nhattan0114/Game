// Nâng cấp dài hạn của nhân vật ở chế độ Sinh tồn:
// - Bản lĩnh: sau khi học hết kỹ năng, mỗi lần lên cấp vẫn chọn 1 trong 3, không giới hạn cấp, càng về sau tăng càng ít.
// - Chuyên môn: ở vài mốc cấp, chọn 1 trong 2 và bỏ hẳn cái kia.
import { GS } from './GameState.js';
import { isEndless } from '../data/difficulty.js';

/** Căn bậc hai: cấp 1 = 1, cấp 4 = 2, cấp 9 = 3. Luôn tăng nhưng chậm dần. */
const grow = (per, r) => per * Math.sqrt(r);
const pct = (v) => `${Math.round(v * 100)}%`;

const MIGHT = 0.08;
const VIGOR = 15;
const GUARD = 0.06;
const HASTE = 0.08;
const CRAFT = 0.2;
const STURDY = 0.08;
const BOND = 0.1;

const guardCut = (r) => 1 - 1 / (1 + grow(GUARD, r));
const sturdyCut = (r) => 1 - 1 / (1 + grow(STURDY, r));
const vigorHp = (r) => Math.round(grow(VIGOR, r));

// Cùng dạng với PERKS để dùng chung bảng chọn và s.perks
export const MASTERIES = {
  m_might: { branch: 'mastery', name: 'Sức mạnh', max: Infinity, desc: (r) => `Mọi sát thương của bạn +${pct(grow(MIGHT, r))}` },
  m_vigor: { branch: 'mastery', name: 'Dẻo dai', max: Infinity, desc: (r) => `Máu tối đa +${vigorHp(r)}` },
  m_guard: { branch: 'mastery', name: 'Lì đòn', max: Infinity, desc: (r) => `Bớt ${pct(guardCut(r))} sát thương phải nhận` },
  m_haste: { branch: 'mastery', name: 'Nhanh tay', max: Infinity, desc: (r) => `Đánh và bắn nhanh hơn ${pct(grow(HASTE, r))}` },
  m_craft: { branch: 'mastery', name: 'Tay thợ', max: Infinity, desc: (r) => `Sửa rào và bẫy mạnh hơn ${pct(grow(CRAFT, r))}. Rào, cửa và nhà bớt ${pct(sturdyCut(r))} hư hại` },
  m_bond: { branch: 'mastery', name: 'Đồng lòng', max: Infinity, desc: (r) => `Gia đình, đồng đội và lính gác đánh mạnh hơn ${pct(grow(BOND, r))}` },
};

export const SPECS = [
  { level: 8, options: [
    { id: 'fighter', name: 'Đấu sĩ', desc: 'Cận chiến +25% sát thương. Cầm vũ khí cận chiến thì bớt 10% sát thương phải nhận.' },
    { id: 'shooter', name: 'Xạ thủ', desc: 'Tầm xa +25% sát thương. 20% phát bắn không tốn đạn.' },
  ] },
  { level: 16, options: [
    { id: 'leader', name: 'Chỉ huy', desc: 'Gia đình, đồng đội và lính gác +35% sát thương.' },
    { id: 'lone', name: 'Sói đơn độc', desc: 'Bạn +35% sát thương, nhưng gia đình, đồng đội và lính gác -25%.' },
  ] },
  { level: 24, options: [
    { id: 'engineer', name: 'Kỹ sư', desc: 'Đặt được gấp đôi số bẫy, bẫy +100% sát thương. Mỗi lần sửa hồi thêm 50%, chờ 1,5 giây thay vì 3.' },
    { id: 'doctor', name: 'Thầy thuốc', desc: 'Băng gạc và thuốc hồi thêm 40%. Ban đêm tự hồi 1 máu mỗi 3 giây.' },
  ] },
];

const m = (id) => GS.s.perks?.[id] || 0;
export const hasSpec = (id) => !!GS.s.specs && Object.values(GS.s.specs).includes(id);

/** Mốc chuyên môn đã tới mà chưa chọn, null nếu không có. */
export function pendingSpec() {
  if (!isEndless()) return null;
  return SPECS.find((t) => (GS.s.level || 1) >= t.level && !GS.s.specs?.[t.level]) || null;
}
export function chooseSpec(level, id) {
  (GS.s.specs ??= {})[level] ??= id;
}
export const specNames = () => SPECS.flatMap((t) => t.options).filter((o) => hasSpec(o.id)).map((o) => o.name);

/** Hiệu ứng tức thời khi lên một cấp Bản lĩnh (r: cấp mới). */
export function onMastery(id, r) {
  if (id !== 'm_vigor') return;
  const add = vigorHp(r) - vigorHp(r - 1);
  GS.s.player.maxHp += add;
  GS.s.player.hp += add;
}

// ---------- hệ số dùng trong gameplay (= 1 khi chưa có gì) ----------
export function mightMul(melee) {
  const spec = melee ? (hasSpec('fighter') ? 1.25 : 1) : hasSpec('shooter') ? 1.25 : 1;
  return (1 + grow(MIGHT, m('m_might'))) * spec * (hasSpec('lone') ? 1.35 : 1);
}
export const takenMul = (melee) => (1 - guardCut(m('m_guard'))) * (melee && hasSpec('fighter') ? 0.9 : 1);
/** Nhân vào thời gian giữa hai đòn. */
export const rateMul = () => 1 / (1 + grow(HASTE, m('m_haste')));
export const craftMul = () => 1 + grow(CRAFT, m('m_craft'));
export const trapSpecMul = () => (hasSpec('engineer') ? 2 : 1);
export const allyMul = () => (1 + grow(BOND, m('m_bond'))) * (hasSpec('leader') ? 1.35 : hasSpec('lone') ? 0.75 : 1);
/** Nhân vào số bẫy tối đa được đặt. */
export const trapSlots = () => (hasSpec('engineer') ? 2 : 1);
export const repairSpecMul = () => (hasSpec('engineer') ? 1.5 : 1);
/** Nhân vào mọi hư hại của rào, cửa và nhà. */
export const sturdyMul = () => 1 - sturdyCut(m('m_craft'));
export const healMul = () => (hasSpec('doctor') ? 1.4 : 1);
export const repairWait = (ms) => (hasSpec('engineer') ? ms / 2 : ms);
export const freeShot = () => hasSpec('shooter') && Math.random() < 0.2;
