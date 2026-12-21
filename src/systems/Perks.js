// Kinh nghiệm & kỹ năng: hạ quái / lục đồ / qua đêm → lên cấp → sáng hôm sau chọn 1 trong 3 kỹ năng.
import { GS, bagCapOf } from './GameState.js';
import { isEndless } from '../data/difficulty.js';
import { MASTERIES, craftMul, healMul, mightMul, onMastery, repairSpecMul, specNames, trapSpecMul } from './Growth.js';
import { toast } from '../ui/Panel.js';
import { Sfx } from './Sfx.js';

export const BRANCHES = {
  combat: { name: 'Chiến đấu', color: '#ef7d57', fill: 0x5a2a2a },
  survival: { name: 'Sinh tồn', color: '#a7f070', fill: 0x2a4a2a },
  tech: { name: 'Kỹ thuật', color: '#73eff7', fill: 0x24405a },
  mastery: { name: 'Bản lĩnh', color: '#ffcd75', fill: 0x4a3a1a }, // chỉ ở Sinh tồn, xem systems/Growth.js
};

// max: số cấp tối đa. desc(r): mô tả ở cấp r (cấp sẽ có sau khi chọn).
export const PERKS = {
  brawler: { branch: 'combat', name: 'Võ biền', max: 3, desc: (r) => `Sát thương cận chiến +${20 * r}%` },
  gunner: { branch: 'combat', name: 'Tay súng', max: 3, desc: (r) => `Sát thương tầm xa +${15 * r}%, nạp đạn nhanh hơn ${15 * r}%` },
  crit: { branch: 'combat', name: 'Đòn hiểm', max: 2, desc: (r) => `${10 * r}% cơ hội chí mạng (x2 sát thương)` },
  tough: { branch: 'combat', name: 'Da dày', max: 3, desc: (r) => `Máu tối đa +${20 * r}` },
  runner: { branch: 'survival', name: 'Chân nhanh', max: 2, desc: (r) => `Tốc độ chạy +${10 * r}%` },
  quiet: { branch: 'survival', name: 'Bước êm', max: 2, desc: (r) => `Gây ít tiếng động hơn ${25 * r}% (lục đồ, nổ súng)` },
  packer: { branch: 'survival', name: 'Xếp đồ khéo', max: 2, desc: (r) => `Sức chứa balo +${3 * r}` },
  scavenger: { branch: 'survival', name: 'Mắt tinh', max: 2, desc: (r) => `${25 * r}% cơ hội tìm thêm 1 món khi lục soát` },
  medic: { branch: 'survival', name: 'Sơ cứu', max: 1, desc: () => 'Băng gạc hồi thêm +10 máu, thuốc hồi thêm +20' },
  carpenter: { branch: 'tech', name: 'Thợ mộc', max: 2, desc: (r) => `Sửa rào (phím F) hồi +${repairBase() + 15 * r} thay vì +${repairBase()}` },
  trapper: { branch: 'tech', name: 'Bẫy thủ', max: 2, desc: (r) => `Bẫy gai & bình gas mạnh hơn ${40 * r}%` },
  tinker: { branch: 'tech', name: 'Khéo tay', max: 2, desc: (r) => `Chế tạo & nâng cấp vũ khí bớt ${r} nguyên liệu mỗi loại (tối thiểu 1)` },
};
/** Kỹ năng thường hoặc Bản lĩnh. */
export const perkInfo = (id) => PERKS[id] || MASTERIES[id];

function ensure() {
  const s = GS.s;
  if (s.level == null) s.level = 1;
  if (s.xp == null) s.xp = 0;
  if (!s.perks) s.perks = {};
  if (s.pendingPerks == null) s.pendingPerks = 0;
  return s;
}

export function rank(id) {
  return ensure().perks[id] || 0;
}

/** Kinh nghiệm cần để lên cấp tiếp theo. */
export function xpNeed(level = ensure().level) {
  // Sinh tồn: từ cấp 26 (khoảng lúc học hết kỹ năng) mỗi cấp cần như nhau, để Bản lĩnh vẫn tới đều
  return 60 + ((isEndless() ? Math.min(level, 26) : level) - 1) * 45;
}

export function addXp(scene, n) {
  const s = ensure();
  if (n <= 0) return;
  s.xp += n;
  while (s.xp >= xpNeed(s.level)) {
    s.xp -= xpNeed(s.level);
    s.level++;
    Sfx.coin();
    s.pendingPerks++;
    if (scene) toast(scene, `★ LÊN CẤP ${s.level}! Sáng mai ở nhà được chọn kỹ năng mới.`, '#ffcd75');
  }
}

/** Kỹ năng còn nâng được. */
function available() {
  return Object.keys(PERKS).filter((id) => rank(id) < PERKS[id].max);
}

/** 3 lựa chọn (giữ cố định trong save để tải lại không đổi), cố gắng mỗi nhánh một cái. */
export function perkOffer() {
  const s = ensure();
  if (s.perkOffer && s.perkOffer.every((id) => rank(id) < perkInfo(id).max)) return s.perkOffer;
  const pool = available();
  const pick = [];
  for (const br of Object.keys(BRANCHES).sort(() => Math.random() - 0.5)) {
    const opts = pool.filter((id) => PERKS[id].branch === br && !pick.includes(id));
    if (opts.length) pick.push(opts[Math.floor(Math.random() * opts.length)]);
  }
  while (pick.length < 3) {
    const rest = pool.filter((id) => !pick.includes(id));
    if (!rest.length) break;
    pick.push(rest[Math.floor(Math.random() * rest.length)]);
  }
  // Sinh tồn: kỹ năng không còn đủ 3 lựa chọn thì thêm Bản lĩnh
  if (isEndless()) pick.push(...Object.keys(MASTERIES).sort(() => Math.random() - 0.5).slice(0, 3 - pick.length));
  s.perkOffer = pick;
  return pick;
}

export function choosePerk(id) {
  const s = ensure();
  if (s.pendingPerks <= 0 || rank(id) >= perkInfo(id).max) return false;
  s.perks[id] = rank(id) + 1;
  s.pendingPerks--;
  s.perkOffer = null;
  // hiệu ứng tức thời
  if (id === 'tough') { s.player.maxHp += 20; s.player.hp += 20; }
  if (id === 'packer') s.bagCap = bagCapOf(s);
  onMastery(id, rank(id));
  return true;
}

/** Mọi thứ đã học, mỗi mục { name, desc, color }. */
export function perkList() {
  return Object.entries(ensure().perks).filter(([, r]) => r > 0).map(([id, r]) => {
    const p = perkInfo(id);
    return { name: `${p.name}${p.max > 1 ? ` ${r}` : ''}`, desc: p.desc(r), color: BRANCHES[p.branch].color };
  });
}
export function perkSummary() {
  const list = [...specNames(), ...perkList().map((p) => p.name)];
  return list.length ? list.join(' · ') : 'chưa có';
}

// ---------- hệ số dùng trong gameplay ----------
export function damageMul(st) {
  const melee = st.type === 'melee';
  return (melee ? 1 + 0.2 * rank('brawler') : 1 + 0.15 * rank('gunner')) * mightMul(melee);
}
export function reloadMul() {
  return 1 - 0.15 * rank('gunner');
}
export function rollCrit() {
  return Math.random() < 0.1 * rank('crit');
}
export function speedMul() {
  return 1 + 0.1 * rank('runner');
}
export function noiseMul() {
  return 1 - 0.25 * rank('quiet');
}
/** Độ bền gốc mỗi lần bạn sửa bằng phím F (1 gỗ). Sinh tồn giữ 30 vì còn nhân thêm Tay thợ và chuyên môn. */
const repairBase = () => (isEndless() ? 30 : 60);
export function repairAmount() {
  return Math.round((repairBase() + 15 * rank('carpenter')) * craftMul() * repairSpecMul());
}
export function trapMul() {
  return (1 + 0.4 * rank('trapper')) * craftMul() * trapSpecMul();
}
/** Phần cộng thêm vào `base` máu hồi gốc, gồm kỹ năng Sơ cứu và chuyên môn Thầy thuốc. */
const healExtra = (base, medic) => Math.round((base + (rank('medic') ? medic : 0)) * healMul()) - base;
/** Băng gạc dùng lại rất nhanh nên Sơ cứu chỉ cộng ít. */
export function bandageBonus() {
  return healExtra(20, 10);
}
export function healBonus() {
  return healExtra(45, 20);
}
/** Chi phí chế tạo sau kỹ năng Khéo tay. */
export function craftCost(cost) {
  const r = rank('tinker');
  if (!r) return cost;
  const out = {};
  for (const [k, v] of Object.entries(cost)) out[k] = k === 'gold' ? v : Math.max(1, v - r);
  return out;
}
