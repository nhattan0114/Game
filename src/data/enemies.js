// Quái cây đột biến — chỉ hoạt động ban đêm.
import { finale } from './difficulty.js';

export const ENEMIES = {
  vine: { name: 'Dây leo bò', tex: 'e_vine', hp: 22, speed: 42, dmg: 6, dps: 7, gold: 3, r: 6, aggro: 60 },
  spitter: { name: 'Hoa nhả độc', tex: 'e_spitter', hp: 30, speed: 22, dmg: 5, dps: 4, gold: 6, r: 6, aggro: 150, range: 110, shootRate: 2300 },
  brute: { name: 'Gốc cây khổng lồ', tex: 'e_brute', hp: 130, speed: 16, dmg: 15, dps: 14, gold: 15, r: 10, aggro: 50, heavy: true },
  root: { name: 'Rễ ngầm', tex: 'e_root', hp: 26, speed: 30, dmg: 7, dps: 9, gold: 5, r: 6, aggro: 70, noBite: true },
  mother: { name: 'MẸ CÂY', tex: 'e_mother', hp: 1000, speed: 9, dmg: 20, dps: 30, gold: 150, r: 22, aggro: 0, heavy: true, boss: true },
  // boss của Sinh tồn (chiêu: systems/Bosses.js). tip: gợi ý hiện lúc chuẩn bị đêm
  elder: { name: 'CỔ THỤ', tex: 'e_elder', hp: 900, speed: 13, dmg: 20, dps: 0, gold: 150, r: 20, aggro: 0, heavy: true, boss: true, tip: 'vỏ dày đỡ bớt đòn, tiến thẳng tới phá rào và cửa chính. Sửa rào, lắp tấm thép cho cửa' },
  queen: { name: 'RỄ CHÚA', tex: 'e_queen', hp: 800, speed: 16, dmg: 18, dps: 4.5, gold: 150, r: 18, aggro: 0, heavy: true, boss: true, tip: 'chui đất rồi trồi lên sau lưng bạn hoặc sát nhà. Thấy vòng đỏ dưới chân là chạy' },
  shroom: { name: 'NẤM CHÚA', tex: 'e_shroom', hp: 1000, speed: 11, dmg: 18, dps: 0, gold: 300, r: 20, aggro: 0, heavy: true, boss: true, tip: 'ném cầu nấm vào chỗ có vòng đỏ và thả Nấm nổ. Đừng đứng yên' },
  storm: { name: 'BÃO HOA', tex: 'e_storm', hp: 950, speed: 22, dmg: 18, dps: 0, gold: 300, r: 18, aggro: 0, heavy: true, boss: true, tip: 'bay và bắn xoáy qua rào, có lúc hút bạn lại gần. Nên dùng súng' },
  origin: { name: 'CỘI NGUỒN', tex: 'e_origin', hp: 1200, speed: 10, dmg: 20, dps: 0, gold: 400, r: 24, aggro: 0, heavy: true, boss: true, tip: 'có ba giai đoạn, mỗi giai đoạn thêm chiêu của các boss trước' },
  bud: { name: 'Nụ cây ngủ', tex: 'e_bud', hp: 30, speed: 0, dmg: 8, dps: 0, gold: 4, r: 6, aggro: 18 },
  // chỉ gặp ở Sinh tồn (từ ngày 12 trở đi), cách hoạt động ở systems/NightEnemies.js
  puff: { name: 'Nấm nổ', tex: 'e_puff', hp: 34, speed: 38, dmg: 14, dps: 0, gold: 8, r: 6, aggro: 70, noBite: true },
  glider: { name: 'Hạt dù', tex: 'e_glider', hp: 18, speed: 36, dmg: 6, dps: 8, gold: 6, r: 5, aggro: 40 },
  matron: { name: 'Hoa mẹ', tex: 'e_matron', hp: 75, speed: 24, dmg: 8, dps: 8, gold: 18, r: 7, aggro: 40 },
};

/** Quái mới của Sinh tồn: ngày ra mắt và tỉ lệ trong đợt (so với Dây leo bò = 5). */
export const DEBUTS = {
  puff: { day: 12, weight: 2, text: 'Nấm nổ xuất hiện, lao vào rào rồi PHÁT NỔ: hãy bắn từ xa, nổ giữa bầy thì quái cũng dính' },
  glider: { day: 16, weight: 2.2, text: 'Hạt dù xuất hiện, BAY QUA hàng rào và bẫy rồi đáp xuống sát nhà' },
  matron: { day: 20, weight: 0.8, text: 'Hoa mẹ xuất hiện, đứng phía sau HỒI MÁU cho cả bầy: hạ nó trước' },
};
/** Nấm nổ: bán kính, sát thương lên công trình và lên quái khác. Bị hạ trước khi kịp nổ thì chỉ nổ `weak` phần. */
export const PUFF = { r: 34, siege: 60, plants: 60, weak: 0.5 };
/** Hoa mẹ: tầm, nhịp hồi (ms), phần máu hồi mỗi nhịp, số con tối đa, chỗ đứng. */
export const MATRON = { range: 90, every: 3000, heal: 0.1, max: 5, x: 280 };

/** Quái tinh nhuệ (Sinh tồn, từ ngày 25): quái thường cộng thêm một hệ số. taken: phần sát thương phải nhận; regen: phần máu tự hồi mỗi giây. */
export const ELITE_DAY = 25;
export const ELITES = {
  armor: { name: 'Giáp vỏ', color: 0x6ab8ff, hp: 1.3, taken: 0.6 },
  swift: { name: 'Thần tốc', color: 0xffd84a, hp: 1.3, speed: 1.5 },
  regen: { name: 'Tái sinh', color: 0x7aff6a, hp: 1.5, regen: 0.04 },
};
export const ELITE_GOLD = 2.5;
export const eliteChance = (day) => (day < ELITE_DAY ? 0 : Math.min(0.25, 0.08 + 0.006 * (day - ELITE_DAY)));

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
  const out = [...Object.values(SKILLS).flatMap((k) => k.tiers), ...Object.values(DEBUTS)].filter((t) => t.day === day).map((t) => t.text);
  if (day === ELITE_DAY) out.push('Quái TINH NHUỆ xuất hiện: xanh dương có giáp, vàng chạy nhanh, xanh lá tự hồi máu (đốt hoặc đánh liên tục để chặn)');
  return out;
}

/** Sinh tồn: từ sau ngày `day`, máu quái và boss nhân thêm `per` mỗi ngày, để vẫn theo kịp vũ khí, lõi và Bản lĩnh cộng dồn. */
export const HARDEN = { day: 15, per: 0.02 };
const harden = (day) => 1 + HARDEN.per * Math.max(0, day - HARDEN.day);

/** Mấy đêm đầu tăng chậm, càng về sau càng dốc (đêm 10: máu ×3.4, sát thương ×2.3). */
export function dayScale(day) {
  const n = Math.min(day, 10) - 1;
  const late = Math.max(0, day - 10); // Sinh tồn: sau đêm 10 tăng đều, máu thêm harden từ đêm 16
  // máu người chơi gần như có trần, nên sau đêm 30 sát thương chỉ tăng bằng 1/4; máu quái vẫn tăng như cũ
  const dmgLate = 0.08 * Math.min(late, 20) + 0.02 * Math.max(0, late - 20);
  return { hp: (1 + 0.16 * n + 0.012 * n * n + 0.22 * late) * harden(day), dmg: 1 + 0.1 * n + 0.005 * n * n + dmgLate };
}
/** Quái sau đêm 10 trâu gấp mấy lần đêm 10: bẫy và đồng đội (đã hết cấp để lên) mạnh theo chừng đó để không thành vô dụng. */
export const lateMul = (day) => dayScale(Math.max(10, day)).hp / dayScale(10).hp;

/**
 * Máu tối đa, lượng sửa và lượng hồi của gia đình, đồng đội sau đêm 10 (Sinh tồn): tăng bằng `share` mức tăng sát thương quái.
 * Thấp hơn 1 để họ vẫn cần được che chở. Tới đêm 10 luôn là 1.
 */
export const CARE = { share: 0.6 };
export const careMul = (day) => 1 + CARE.share * (dayScale(Math.max(10, day)).dmg / dayScale(10).dmg - 1);

/** Boss tới mỗi 5 đêm. */
export const isBossNight = (day) => day % 5 === 0;
export const nextBossDay = (day) => Math.ceil(day / 5) * 5;
/** Boss của đêm `day` (phải là đêm boss): 10 đêm đầu luôn MẸ CÂY, sau đó luân phiên, đêm cuối chặng là boss riêng. */
export function bossFor(day) {
  if (day <= 10) return 'mother';
  if (isStageNight(day)) return ['shroom', 'storm', 'origin'][(day / STAGE_DAYS - 1) % 3];
  return ['elder', 'queen', 'mother'][(day / 5) % 3];
}
/** Hệ số máu boss: đêm 5 nhẹ, đêm 10 nặng, Sinh tồn mỗi lần quay lại thêm 1.2 (chưa nhân harden). */
export const bossHp = (day) => (day < 10 ? 0.8 : 2.4 + 0.24 * (day - 10)) * (isStageNight(day) ? 1.5 : 1) * harden(day);

/** Sinh tồn: mỗi chặng 30 đêm, đêm cuối chặng gặp boss riêng, trâu gấp rưỡi (phần thưởng: systems/Stages.js). */
export const STAGE_DAYS = 30;
export const isStageNight = (day) => day % STAGE_DAYS === 0;

/** Sinh tồn: số quái trên sân cùng lúc, đông hơn thì chờ tới lượt. */
export const MAX_LIVE = 45;

/** Thành phần đợt quái theo ngày. */
export function nightWaveFor(day) {
  // đêm 10 có 82 con (ngoài Sinh tồn ít hơn, vì còn Mẹ Cây gọi thêm: finale ở difficulty.js); Sinh tồn thêm 2 con mỗi đêm, tối đa 120
  const full = day <= 10 ? 10 + (day - 1) * 8 : Math.min(120, 82 + (day - 10) * 2);
  const total = Math.round(full * finale(day, 'count'));
  const mix = Math.min(day, 14); // tỉ lệ các loài đứng yên từ đêm 14, kẻo về sau toàn gốc cây
  const weights = [['vine', 5]];
  if (day >= 2) weights.push(['spitter', 2 + mix * 0.4]);
  if (day >= 3) weights.push(['root', 2]);
  if (day >= 4) weights.push(['brute', 1 + (mix - 4) * 0.5]);
  for (const [type, d] of Object.entries(DEBUTS)) if (day >= d.day) weights.push([type, d.weight]);
  const list = [];
  const sum = weights.reduce((s, w) => s + w[1], 0);
  for (let i = 0; i < total; i++) {
    let r = Math.random() * sum;
    for (const [t, w] of weights) {
      r -= w;
      if (r <= 0) { list.push(t); break; }
    }
  }
  // đêm ra mắt phải có ít nhất một con
  for (const [type, d] of Object.entries(DEBUTS)) if (d.day === day && !list.includes(type)) list[list.length >> 1] = type;
  // từ đêm 3: một nửa số quái dồn thành các đợt tấn công cùng lúc
  const surges = day >= 3 ? Math.min(4, 1 + Math.floor(day / 3)) : 0;
  return { list, boss: isBossNight(day) ? bossFor(day) : null, surges };
}
