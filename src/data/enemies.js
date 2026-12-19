// Quái cây đột biến — chỉ hoạt động ban đêm.
export const ENEMIES = {
  vine: { name: 'Dây leo bò', tex: 'e_vine', hp: 22, speed: 42, dmg: 6, dps: 7, gold: 3, r: 6, aggro: 60 },
  spitter: { name: 'Hoa nhả độc', tex: 'e_spitter', hp: 30, speed: 22, dmg: 5, dps: 4, gold: 6, r: 6, aggro: 150, range: 110, shootRate: 2300 },
  brute: { name: 'Gốc cây khổng lồ', tex: 'e_brute', hp: 130, speed: 16, dmg: 15, dps: 14, gold: 15, r: 10, aggro: 50, heavy: true },
  root: { name: 'Rễ ngầm', tex: 'e_root', hp: 26, speed: 30, dmg: 7, dps: 9, gold: 5, r: 6, aggro: 70 },
  mother: { name: 'MẸ CÂY', tex: 'e_mother', hp: 1000, speed: 9, dmg: 20, dps: 30, gold: 150, r: 22, aggro: 0, heavy: true, boss: true },
  bud: { name: 'Nụ cây ngủ', tex: 'e_bud', hp: 30, speed: 0, dmg: 8, dps: 0, gold: 4, r: 6, aggro: 18 },
};

// Kỹ năng riêng của từng loài, mở khóa dần theo ngày. evo: từ bậc này cây đổi hình dạng (texture thêm số 2).
export const SKILLS = {
  vine: { evo: 2, tiers: [
    { day: 2, text: 'Dây leo bò biết QUẤT ROI: đánh nhanh từ xa hơn, đau ít' },
    { day: 6, text: 'Dây leo bò quất HAI ROI liền, roi sau quấn chân làm chậm' },
  ] },
  root: { evo: 2, tiers: [
    { day: 3, text: 'Rễ ngầm xuất hiện, đâm GAI từ dưới đất' },
    { day: 8, text: 'Rễ ngầm đâm gai HAI LẦN, lần sau đuổi theo bạn' },
  ] },
  brute: { evo: 2, tiers: [
    { day: 4, text: 'Gốc cây khổng lồ xuất hiện, ĐẬP ĐẤT phá nát rào chắn' },
    { day: 7, text: 'Gốc cây khổng lồ biết NÉM KHÚC GỖ vào công trình từ xa' },
  ] },
  spitter: { evo: 1, tiers: [{ day: 5, text: 'Hoa nhả độc bắn CHÙM BA bào tử' }] },
};
/** Sát thương lên công trình (rào, cửa) của Gốc cây khổng lồ, chưa nhân hệ số theo ngày. */
export const SIEGE = { slam: 38, log: 26 };

export function skillTier(type, day) {
  return (SKILLS[type]?.tiers || []).filter((t) => day >= t.day).length;
}
/** Kỹ năng mới mở đúng trong ngày này. */
export function evolvedOn(day) {
  return Object.values(SKILLS).flatMap((k) => k.tiers.filter((t) => t.day === day).map((t) => t.text));
}

/** Mấy đêm đầu tăng chậm, càng về sau càng dốc (đêm 10: máu ×3.4, sát thương ×2.3). */
export function dayScale(day) {
  const n = day - 1;
  return { hp: 1 + 0.16 * n + 0.012 * n * n, dmg: 1 + 0.1 * n + 0.005 * n * n };
}

/** Thành phần đợt quái theo ngày. */
export function nightWaveFor(day) {
  const total = 10 + (day - 1) * 8;
  const weights = [['vine', 5]];
  if (day >= 2) weights.push(['spitter', 2 + day * 0.4]);
  if (day >= 3) weights.push(['root', 2]);
  if (day >= 4) weights.push(['brute', 1 + (day - 4) * 0.5]);
  const list = [];
  const sum = weights.reduce((s, w) => s + w[1], 0);
  for (let i = 0; i < total; i++) {
    let r = Math.random() * sum;
    for (const [t, w] of weights) {
      r -= w;
      if (r <= 0) { list.push(t); break; }
    }
  }
  // từ đêm 3: một nửa số quái dồn thành các đợt tấn công cùng lúc
  const surges = day >= 3 ? Math.min(4, 1 + Math.floor(day / 3)) : 0;
  return { list, boss: day === 5 || day === 10, surges };
}
