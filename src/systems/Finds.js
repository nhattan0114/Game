// Vũ khí nhặt được trong thành phố: mỗi ván nằm ở khu khác nhau, suy ra từ hạt giống của save nên cố định suốt ván.
// Cách làm: khu nào cũng hợp với độ mạnh của món đó và cả bốn món luôn có mặt, chỉ chỗ là ngẫu nhiên.
import { rng } from '../art/PixelArt.js';
import { GS } from './GameState.js';
import { ZONES } from './CityMap.js';

/** Chỗ cũ: dùng cho Sinh tồn và những ván lưu trước khi có tính năng này. */
export const FIXED_FINDS = { bat: 'residential', axe: 'hardware', pistol: 'police', shotgun: 'lab' };
/** Các khu mỗi món có thể xuất hiện. Súng lục không vào Phòng thí nghiệm vì cả nhà cần nó sớm. */
export const FIND_POOLS = {
  bat: ['residential', 'avenue', 'park'],
  axe: ['park', 'market', 'hardware'],
  pistol: ['police', 'market', 'park'],
  shotgun: ['lab', 'police', 'hardware'],
};
const HIDES = ['cabinet', 'crate', 'shelf', 'hardware', 'police', 'labcrate', 'medcab']; // chỗ giấu được vũ khí

const ARRANGEMENTS = (() => {
  const ids = Object.keys(FIND_POOLS);
  const out = [];
  const walk = (i, got) => {
    if (i === ids.length) { out.push(got); return; }
    for (const z of FIND_POOLS[ids[i]]) if (!Object.values(got).includes(z)) walk(i + 1, { ...got, [ids[i]]: z });
  };
  walk(0, {});
  return out;
})();

const pickOf = (salt) => rng((GS.s.seed ^ salt) >>> 0)();

/** { vũ khí: khu } của ván này; mỗi khu tối đa một món. */
export function findZones() {
  if (!GS.s.randomFinds) return FIXED_FINDS;
  return ARRANGEMENTS[Math.floor(pickOf(0x3f1d) * ARRANGEMENTS.length)];
}

/** Giấu vũ khí của ván này vào một vật chứa trong khu (sửa thẳng danh sách vật thể của bản đồ). */
export function placeFinds(objects, zoneId) {
  if (!GS.s.randomFinds) return;
  for (const o of objects) delete o.special;
  const id = Object.keys(FIND_POOLS).find((k) => findZones()[k] === zoneId);
  if (!id) return;
  const spots = objects.filter((o) => HIDES.includes(o.kind));
  spots[Math.floor(pickOf(0x77c5) * spots.length)].special = id;
}

/** Lời đồn về món chưa ai tìm ra, đúng với ván này. null: đã có người lấy. */
export function findRumor(id, say) {
  if (GS.s.specials[id]) return null;
  return say(ZONES[findZones()[id]].name.split(' — ')[0]);
}
