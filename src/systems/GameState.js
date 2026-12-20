// Trạng thái toàn cục của ván chơi + lưu/tải bằng localStorage.
import { ITEMS } from '../data/items.js';

const SAVE_KEY = 'muoi_dem_xanh_save_v1'; // tên cũ của game, giữ nguyên để không mất ván đã lưu
export const OPENING_MAX = [40, 90, 180]; // máu rào chắn theo cấp: trống / ván gỗ / tấm thép
// Ban đêm nhà áp mép trái, quái tới từ bên phải: 3 lỗ thủ trên mặt tiền.
export const OPENING_NAMES = { top: 'Cửa sổ trên', door: 'Cửa chính', bottom: 'Cửa sổ dưới' };
export const MAX_DAYS = 10;

function defaultState() {
  return {
    day: 1,
    diff: 'easy', // mức độ khó, xem data/difficulty.js (save cũ: Dễ)
    gold: 25,
    seed: Math.floor(Math.random() * 1e9),
    player: { hp: 100, maxHp: 100, sick: false, bleeding: false },
    family: {
      wife: { name: 'Vợ', hp: 70, maxHp: 70, down: false, weapon: 'none', lvl: 1, xp: 0 },
      child: { name: 'Con', hp: 50, maxHp: 50, down: false, role: 'repair', lvl: 1, xp: 0 },
      dog: { name: 'Chó Mực', hp: 60, maxHp: 60, down: false, lvl: 1, xp: 0 },
    },
    house: {
      integrity: 100,
      openings: {
        top: { lvl: 0, hp: OPENING_MAX[0] },
        door: { lvl: 1, hp: OPENING_MAX[1] },
        bottom: { lvl: 1, hp: OPENING_MAX[1] },
      },
      spikes: 0,
      gas: 0,
      kennel: false, // chuồng cho Mực
    },
    inv: { food: 4, water: 4, medicine: 1, bandage: 1, wood: 4, metal: 1, nails: 3, parts: 0, ammo: 0, shell: 0, fuel: 0, battery: 0, sap: 0 },
    dogGear: { collar: false, armor: false },
    bagCap: 20, // xem bagCapOf
    weapons: { pipe: { lvl: 1, mag: 0 } },
    current: 'pipe',
    containers: {}, // id -> phần đồ còn lại ({} = đã vét sạch)
    specials: {}, // vũ khí đặc biệt đã nhặt
    stats: { kills: 0, goldEarned: 0, looted: 0 },
    morningDone: false,
    phase: 'morning', // 'dusk': đã đi phố về, đang chuẩn bị đêm (tải lại thì vào thẳng màn Chuẩn bị đêm)
    // kinh nghiệm & kỹ năng (xem systems/Perks.js)
    level: 1,
    xp: 0,
    perks: {},
    pendingPerks: 0,
    perkOffer: null,
    backpacks: 0,
    serums: {}, // huyết thanh đã tiêm (xem systems/Serum.js)
  };
}

/** Sức chứa balo: 20 ban đầu, +4 mỗi Balo lớn, +3 mỗi cấp kỹ năng Xếp đồ khéo. */
export const bagCapOf = (s) => 20 + 4 * (s.backpacks || 0) + 3 * (s.perks?.packer || 0);

export const GS = {
  s: null,
  debug: false,
  muted: false,

  newGame(diff = 'easy') {
    // vũ khí trong thành phố đổi chỗ mỗi ván (systems/Finds.js); Sinh tồn và save cũ giữ chỗ cố định
    this.s = { ...defaultState(), diff, randomFinds: diff !== 'survival' };
    this.save();
  },
  hasSave() {
    try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
  },
  save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.s)); } catch { /* bỏ qua */ }
  },
  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      this.s = { ...defaultState(), ...JSON.parse(raw) };
      this.s.bagCap = bagCapOf(this.s); // save cũ tính theo mức 15 / +6
      // save cũ có bộ cửa khác: chỉ giữ 3 lỗ thủ mặt tiền, thêm cái còn thiếu
      const op = this.s.house.openings;
      for (const k of Object.keys(op)) if (!OPENING_NAMES[k]) delete op[k];
      for (const k of Object.keys(OPENING_NAMES)) if (!op[k]) op[k] = { lvl: 0, hp: OPENING_MAX[0] };
      return true;
    } catch { return false; }
  },
  /** Màn cần mở khi tải lại ván đã lưu. */
  resumeScene() {
    return this.s.phase === 'dusk' ? 'NightPrep' : 'Home';
  },
  clear() {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* bỏ qua */ }
  },

  // ---- kho đồ ----
  has(cost) {
    return Object.entries(cost).every(([k, v]) => (k === 'gold' ? this.s.gold : this.s.inv[k] || 0) >= v);
  },
  pay(cost) {
    if (!this.has(cost)) return false;
    for (const [k, v] of Object.entries(cost)) {
      if (k === 'gold') this.s.gold -= v;
      else this.s.inv[k] -= v;
    }
    return true;
  },
  add(item, qty) {
    if (item === 'gold') this.s.gold += qty;
    else this.s.inv[item] = (this.s.inv[item] || 0) + qty;
  },
  ownsWeapon(id) {
    return !!this.s.weapons[id];
  },
  giveWeapon(id) {
    if (this.s.weapons[id]) return;
    this.s.weapons[id] = { lvl: 1, mag: 0 };
    this.s.current = id; // cầm luôn món vừa có, để người chơi mới không quên đổi vũ khí
    // súng cao su không tốn đạn và luôn hơn chảo: vợ đang tay không thì dùng ngay
    const { wife } = this.s.family;
    if (id === 'slingshot' && wife.weapon === 'none') wife.weapon = id;
  },
  addGold(n) {
    this.s.gold += n;
    this.s.stats.goldEarned += n;
  },
};

export function costText(cost) {
  return Object.entries(cost)
    .map(([k, v]) => `${v} ${k === 'gold' ? 'vàng' : ITEMS[k].name.toLowerCase()}`)
    .join(', ');
}
