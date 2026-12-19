// Sinh tồn: bữa sáng mỗi ngày, ốm, chảy máu, dùng thuốc.
import { diff } from '../data/difficulty.js';
import { GS } from './GameState.js';
import { bandageBonus, healBonus } from './Perks.js';
import { matesMorning } from './Team.js';
import { household, MISS_HP } from './Condition.js';

// Băng gạc: rẻ, cầm máu, hồi ít. Thuốc: đắt hơn, hồi nhiều, chữa ốm, cứu người gục.
export const BANDAGE_HEAL = 20;
export const MEDICINE_HEAL = 45;

/** Xử lý buổi sáng: ăn uống, bệnh tật. Trả về danh sách dòng báo cáo {text, color}. */
export function morningRoutine() {
  const s = GS.s;
  const lines = [];
  // ưu tiên con trước, rồi vợ, rồi bạn — người cha nhịn cho gia đình
  const hungry = [];
  const thirsty = [];
  for (const { name, m, drinks } of household()) {
    if (s.inv.food > 0) { s.inv.food--; m.hungry = 0; }
    else { m.hungry = (m.hungry || 0) + 1; hungry.push(name); }
    if (drinks) {
      if (s.inv.water > 0) { s.inv.water--; m.thirsty = 0; }
      else { m.thirsty = (m.thirsty || 0) + 1; thirsty.push(name); }
    }
    const miss = (m.hungry ? 1 : 0) + (m.thirsty ? 1 : 0);
    if (miss && !m.down) m.hp = Math.max(1, m.hp - MISS_HP * miss);
  }
  if (hungry.length) lines.push({ text: `ĐÓI: ${hungry.join(', ')} — yếu đi 20% (nhịn 2 ngày: 35%), -${MISS_HP} máu`, color: '#ef7d57' });
  if (thirsty.length) lines.push({ text: `KHÁT: ${thirsty.join(', ')} — chậm đi 20% (nhịn 2 ngày: 35%), -${MISS_HP} máu`, color: '#ef7d57' });
  if (hungry.length || thirsty.length) lines.push({ text: 'Mang đồ ăn, nước về trước khi trời tối để cả nhà ăn bù.', color: '#ffcd75' });
  if (s.player.sick) {
    s.player.hp = Math.max(1, s.player.hp - 8);
    lines.push({ text: 'Bạn đang ốm (-8 máu). Hãy uống thuốc!', color: '#e07ab0' });
  }
  if (s.player.bleeding) {
    s.player.hp = Math.max(1, s.player.hp - 10);
    lines.push({ text: 'Vết thương vẫn chảy máu (-10). Hãy băng bó!', color: '#b13e53' });
  }
  // nghỉ ngơi qua đêm hồi một chút
  for (const p of [s.player, s.family.wife, s.family.child, s.family.dog]) {
    if (!p.down && !p.hungry && !p.thirsty) p.hp = Math.min(p.maxHp, p.hp + 5);
  }
  const team = matesMorning();
  if (!lines.length) lines.push({ text: 'Cả nhà đã ăn sáng đầy đủ.', color: '#a7f070' });
  lines.push(...team);

  // thành phố: một số chỗ đã lục được bổ sung đồ (gió cuốn, người khác bỏ lại)
  for (const id of Object.keys(s.containers)) {
    if (Math.random() < diff().restock) delete s.containers[id];
  }
  return lines;
}

export function useBandage(target) {
  const s = GS.s;
  if (s.inv.bandage <= 0) return false;
  s.inv.bandage--;
  target.hp = Math.min(target.maxHp, target.hp + BANDAGE_HEAL + bandageBonus());
  if ('bleeding' in target) target.bleeding = false;
  return true;
}

export function useMedicine(target) {
  const s = GS.s;
  if (s.inv.medicine <= 0) return false;
  s.inv.medicine--;
  if (target.down) {
    target.down = false;
    target.hp = Math.round(target.maxHp * 0.5);
  } else {
    target.hp = Math.min(target.maxHp, target.hp + MEDICINE_HEAL + healBonus());
  }
  if ('sick' in target) target.sick = false;
  return true;
}
