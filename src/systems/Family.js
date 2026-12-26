// Gia đình lên cấp: vợ, con, chó tích kinh nghiệm từ việc họ làm ban đêm.
// Cấp tăng chỉ số; cấp 3 và cấp 5 mở khả năng đặc biệt.
import { GS } from './GameState.js';
import { serumRank } from './Serum.js';
import { careMul } from '../data/enemies.js';

export const FAM_MAX_LVL = 5;
export const FAM_BASE_HP = { wife: 70, child: 50, dog: 60 };
const HP_PER_LVL = { wife: 10, child: 8, dog: 12 };

/** KN cần để từ cấp lvl lên lvl+1. */
export function famXpNeed(lvl) {
  return 20 + lvl * 15; // 35, 50, 65, 80
}

// pháo tự chế của con (cấp 5): tầm ném qua khỏi hàng rào, nổ một vùng nhỏ; boss không bị choáng
export const CRACKER = { every: 20000, range: 230, radius: 40, dmg: 35, stun: 800 };

// súng nước của con: tia xuyên hàng quái, đẩy lùi (px) xa hơn theo cấp; wet: thời gian quái ướt, không cháy được
export const WATER = { every: 2200, range: 210, half: 7, wet: 3000 };
export const waterPush = (l = famLvl('child')) => 25 + 3 * (l - 1);

// con trốn kỹ: mỗi người gượng dậy được 1 lần mỗi đêm với phần máu này (cấp 5 tính cả đồng đội); gục thì đẩy bật quái quanh mình
export const gritHeal = (l = famLvl('child')) => 0.3 + 0.05 * (l - 1);
export const GRIT_PUSH = 45;

export const FAM_INFO = {
  wife: {
    name: 'Vợ',
    how: 'Nhận KN khi hạ quái, nửa phần khi bắn trúng mà người khác kết liễu, và +14 mỗi đêm trụ được. Trừ mức Dễ, vợ hưởng một nửa phần sát thương bạn nâng cho súng cùng loại.',
    stat: (l) => `Sát thương +${10 * (l - 1)}%, bắn nhanh hơn ${6 * (l - 1)}%`,
    ab3: 'Ngắm chuẩn: 20% chí mạng (x2)',
    ab5: 'Bắn đôi: mỗi lượt bắn 2 phát (tốn đạn)',
  },
  child: {
    name: 'Con',
    how: 'Nhận KN khi giữ cửa, sửa cửa và rào, bắn súng nước, soi đèn cho cả nhà hạ quái, hoặc trốn kỹ.',
    stat: (l) => `Giữ cửa -${Math.round(childBrace(l) * 100)}% hư hại, sửa +${childRepair(l)}, súng nước đẩy xa ${waterPush(l)}, trốn kỹ: gượng dậy với ${Math.round(gritHeal(l) * 100)}% máu`,
    ab3: 'Tiết kiệm: 1 gỗ sửa được 6 lần thay vì 4',
    ab5: `Pháo tự chế: mỗi ${CRACKER.every / 1000}s ném vào đám quái, ${CRACKER.dmg} ST và choáng. Khi trốn: đồng đội cũng gượng dậy được`,
  },
  dog: {
    name: 'Chó Mực',
    how: 'Nhận KN khi hạ được quái mình đã cắn trúng, ai kết liễu cũng tính. Không với tới quái đang bay.',
    stat: (l) => `Cắn +${20 * (l - 1)}%, chạy nhanh hơn ${5 * (l - 1)}%`,
    ab3: 'Cắn choáng: quái bị cắn khựng lại 0.5s',
    ab5: 'Đầu đàn: canh cả sân, mỗi đêm 1 lần gượng dậy',
  },
};

/** Tên bộ sprite của Mực theo trang bị đang mặc (dog, dogc, doga, dogca). */
export function dogTex() {
  const g = GS.s.dogGear;
  return `dog${g.collar ? 'c' : ''}${g.armor ? 'a' : ''}`;
}

function ensure(key) {
  const m = GS.s.family[key];
  if (m.lvl == null) m.lvl = 1;
  if (m.xp == null) m.xp = 0;
  return m;
}

export function famLvl(key) {
  return ensure(key).lvl;
}

/** Tính lại máu tối đa theo cấp + áo giáp chó + huyết thanh gia đình, nhân careMul theo ngày; giữ tỷ lệ không đổi khi tăng. */
export function refreshFamilyStats() {
  const s = GS.s;
  for (const key of Object.keys(FAM_BASE_HP)) {
    const m = ensure(key);
    let max = FAM_BASE_HP[key] + HP_PER_LVL[key] * (m.lvl - 1) + 10 * serumRank('kin');
    if (key === 'dog' && s.dogGear.armor) max += 50;
    max = Math.round(max * careMul(s.day));
    if (max > m.maxHp && !m.down) m.hp += max - m.maxHp;
    m.maxHp = max;
    m.hp = Math.min(m.hp, max);
  }
}

/** Cộng KN cho một thành viên, trả về danh sách thông báo lên cấp. */
export function addFamXp(key, n, out = []) {
  const m = ensure(key);
  if (n <= 0 || m.lvl >= FAM_MAX_LVL) return out;
  m.xp += n;
  while (m.lvl < FAM_MAX_LVL && m.xp >= famXpNeed(m.lvl)) {
    m.xp -= famXpNeed(m.lvl);
    m.lvl++;
    const info = FAM_INFO[key];
    let extra = '';
    if (m.lvl === 3) extra = ` Mở khóa: ${info.ab3}.`;
    if (m.lvl === 5) extra = ` Mở khóa: ${info.ab5}.`;
    out.push({ text: `★ ${info.name} lên cấp ${m.lvl}!${extra}`, color: '#ffcd75' });
  }
  if (m.lvl >= FAM_MAX_LVL) m.xp = 0;
  refreshFamilyStats();
  return out;
}

export function famXpText(key) {
  const m = ensure(key);
  return m.lvl >= FAM_MAX_LVL ? `Cấp ${m.lvl} (tối đa)` : `Cấp ${m.lvl} · KN ${m.xp}/${famXpNeed(m.lvl)}`;
}

// ---------- hệ số dùng ban đêm ----------
export const wifeDmgMul = () => 1 + 0.1 * (famLvl('wife') - 1);
export const wifeRateMul = () => 1 - 0.06 * (famLvl('wife') - 1);
export const wifeCrit = () => famLvl('wife') >= 3 && Math.random() < 0.2;
export const wifeDouble = () => famLvl('wife') >= 5;
export const childRepair = (l = famLvl('child')) => Math.round((10 + 3 * (l - 1)) * careMul(GS.s.day));
export const childWoodValue = () => (famLvl('child') >= 3 ? 60 : 40);
export const childWaterDmg = () => 2 + famLvl('child');
export const childCracker = () => famLvl('child') >= 5;
/** Phần sát thương rào chắn được con giữ bớt khi làm nhiệm vụ sửa rào. */
export function childBrace(l = famLvl('child')) { return 0.2 + 0.04 * (l - 1); }
export const dogDmgMul = () => 1 + 0.2 * (famLvl('dog') - 1);
export const dogSpeedMul = () => 1 + 0.05 * (famLvl('dog') - 1);
export const dogStuns = () => famLvl('dog') >= 3;
export const dogAlpha = () => famLvl('dog') >= 5;
