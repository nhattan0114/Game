// Thành phố chia thành nhiều khu nhỏ. Mỗi khu là một bản đồ riêng, nối nhau qua các đầu đường.
// Bản đồ sinh theo hạt giống của save + mã khu (cố định suốt ván chơi).
import { rng } from '../art/PixelArt.js';
import { T, TS } from '../art/sprites.js';

export const MW = 37;
export const MH = 37;
const ROAD = [17, 18, 19]; // lối ra luôn nằm giữa mỗi cạnh (3 làn)
const MID = 18;
export const SIDES = ['left', 'right', 'up', 'down'];
export const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };
const ARROW = { left: '←', right: '→', up: '↑', down: '↓' };

// Lưới khu: gx/gy dùng cho sơ đồ HUD. danger 0..3 quyết định lượng cây săn mồi ban ngày.
// short: tên viết tắt trên sơ đồ. Mỗi khu có bố cục đường & công trình riêng (xem LAYOUTS bên dưới).
export const ZONES = {
  street: {
    short: 'Phố', name: 'Phố nhà mình', gx: 1, gy: 1, danger: 0,
    exits: { left: 'home', up: 'residential', right: 'avenue', down: 'park' },
  },
  residential: {
    short: 'Dân cư', name: 'Khu dân cư', gx: 1, gy: 0, danger: 1,
    special: { res: 'bat' },
    exits: { down: 'street', right: 'police' },
  },
  police: {
    short: 'Công an', name: 'Đồn công an', gx: 2, gy: 0, danger: 2,
    exits: { left: 'residential', down: 'avenue' },
  },
  avenue: {
    short: 'Tiếp tế', name: 'Đại lộ — Trạm tiếp tế', gx: 2, gy: 1, danger: 1,
    exits: { left: 'street', up: 'police', right: 'lab', down: 'market' },
  },
  lab: {
    short: 'Lab', name: 'Phòng thí nghiệm', gx: 3, gy: 1, danger: 3,
    exits: { left: 'avenue', down: 'hardware' },
  },
  park: {
    short: 'C.viên', name: 'Công viên', gx: 1, gy: 2, danger: 2,
    exits: { up: 'street', right: 'market' },
  },
  market: {
    short: 'Chợ', name: 'Khu chợ — Siêu thị', gx: 2, gy: 2, danger: 2,
    exits: { left: 'park', up: 'avenue', right: 'hardware' },
  },
  hardware: {
    short: 'Xưởng', name: 'Khu xưởng', gx: 3, gy: 2, danger: 2,
    exits: { left: 'market', up: 'lab' },
  },
};
export const HOME_CELL = { id: 'home', name: 'Nhà mình', short: 'Nhà', gx: 0, gy: 1, danger: 0 };

export function zoneName(id) {
  return id === 'home' ? 'NHÀ MÌNH' : ZONES[id].name;
}

/** Dữ liệu sơ đồ khu cho HUD. */
export function zoneMapInfo(current) {
  const cells = [{ ...HOME_CELL, links: ['street'] }];
  for (const [id, z] of Object.entries(ZONES)) {
    cells.push({ id, name: z.name, short: z.short, gx: z.gx, gy: z.gy, danger: z.danger, links: Object.values(z.exits) });
  }
  const z = ZONES[current];
  return { cells, current, title: `${z.name}  ${'★'.repeat(z.danger)}${'☆'.repeat(3 - z.danger)}` };
}

/** Vị trí xuất hiện khi đi vào khu từ cạnh `side`. */
export function entryPoint(side) {
  const c = MID * TS + 8;
  const far = MW * TS;
  if (side === 'left') return { x: 44, y: c };
  if (side === 'right') return { x: far - 44, y: c };
  if (side === 'up') return { x: c, y: 44 };
  return { x: c, y: far - 44 };
}

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function generateZone(seed, zoneId) {
  const Z = ZONES[zoneId];
  const R = rng((seed ^ hashStr(zoneId)) >>> 0);
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const data = Array.from({ length: MH }, () => Array(MW).fill(T.GRASS));
  const inMap = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;
  const set = (x, y, t) => { if (inMap(x, y)) data[y][x] = t; };
  const get = (x, y) => data[y]?.[x];
  const fill = (x, y, w, h, t) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, t); };
  const objects = [];
  const npcs = [];
  const spores = [];
  const buds = [];
  const labels = [];
  const markers = [];
  const signs = [];
  const deco = [];
  let oid = 0;
  const obj = (kind, tex, tx, ty, extra = {}) => {
    objects.push({ id: `${zoneId}_${kind}_${oid++}`, kind, tex, x: tx * TS + 8, y: ty * TS + 8, ...extra });
  };
  const P = (tx, ty) => ({ x: tx * TS + 8, y: ty * TS + 8 });

  // ---- đường: mỗi đoạn rộng 3 ô, có vỉa hè 2 bên ----
  const roads = [];
  const hroad = (y, x1, x2) => roads.push({ x1, y1: y, x2, y2: y + 2, h: true });
  const vroad = (x, y1, y2) => roads.push({ x1: x, y1, x2: x + 2, y2, h: false });
  const roadCount = new Uint8Array(MW * MH);
  const paintRoads = () => {
    const soft = (t) => t === T.GRASS || t === T.GRASS_DARK || t === T.DIRT;
    for (const r of roads) {
      for (let y = r.y1 - 1; y <= r.y2 + 1; y++) for (let x = r.x1 - 1; x <= r.x2 + 1; x++) {
        if (x <= 0 || y <= 0 || x >= MW - 1 || y >= MH - 1) continue;
        if (soft(get(x, y))) set(x, y, T.SIDEWALK);
      }
    }
    for (const r of roads) {
      for (let y = r.y1; y <= r.y2; y++) for (let x = r.x1; x <= r.x2; x++) {
        if (!inMap(x, y)) continue;
        set(x, y, R() < 0.06 ? T.CRACK : T.ROAD);
        roadCount[y * MW + x]++;
      }
    }
    // vạch giữa đường (bỏ qua chỗ giao nhau)
    for (const r of roads) {
      if (r.h) {
        const y = r.y1 + 1;
        for (let x = r.x1; x <= r.x2; x++) if (x % 2 && roadCount[y * MW + x] === 1 && roadCount[(y - 1) * MW + x] === 1) set(x, y, T.LINE_H);
      } else {
        const x = r.x1 + 1;
        for (let y = r.y1; y <= r.y2; y++) if (y % 2 && roadCount[y * MW + x] === 1 && roadCount[y * MW + x - 1] === 1) set(x, y, T.LINE_V);
      }
    }
  };

  const building = (bx, by, bw, bh, wall, floor, vine = 0.15, doorSide = 'bottom', doorW = 2) => {
    for (let y = by; y < by + bh; y++) {
      for (let x = bx; x < bx + bw; x++) {
        const edge = x === bx || y === by || x === bx + bw - 1 || y === by + bh - 1;
        set(x, y, edge ? (wall === T.WALL && R() < vine ? T.WALL_VINE : wall) : floor);
      }
    }
    let dx;
    let dy;
    if (doorSide === 'bottom' || doorSide === 'top') {
      dx = bx + Math.floor((bw - doorW) / 2);
      dy = doorSide === 'bottom' ? by + bh - 1 : by;
      for (let i = 0; i < doorW; i++) set(dx + i, dy, floor);
    } else {
      dx = doorSide === 'right' ? bx + bw - 1 : bx;
      dy = by + Math.floor((bh - doorW) / 2);
      for (let i = 0; i < doorW; i++) set(dx, dy + i, floor);
    }
    return { doorX: dx, doorY: dy };
  };
  const scatter = (x, y, w, h, n, tiles, only = [T.GRASS]) => {
    for (let i = 0; i < n; i++) {
      const tx = x + ri(0, w - 1);
      const ty = y + ri(0, h - 1);
      if (only.includes(get(tx, ty))) set(tx, ty, tiles[Math.floor(R() * tiles.length)]);
    }
  };
  // ô trống (chưa có vật) và đi được
  const freeAt = (tx, ty) => [T.GRASS, T.GRASS_DARK, T.DIRT, T.SIDEWALK].includes(get(tx, ty))
    && !objects.some((o) => Math.abs(o.x - (tx * TS + 8)) < 20 && Math.abs(o.y - (ty * TS + 8)) < 20);
  const objFree = (kind, tex, x, y, w, h, extra) => {
    for (let i = 0; i < 20; i++) {
      const tx = x + ri(0, w - 1);
      const ty = y + ri(0, h - 1);
      if (freeAt(tx, ty)) { obj(kind, tex, tx, ty, extra); return true; }
    }
    return false;
  };

  // ---- công trình đặt trong một lô đất (x, y, w, h) ----
  let specialRes = Z.special?.res;
  const F = {
    // nhà dân: tủ lạnh + tủ đồ, vườn nhỏ quanh nhà
    res(L) {
      const w = Math.min(L.w, ri(8, 11));
      const h = Math.min(L.h, ri(7, 9));
      const bx = L.x + ri(0, L.w - w);
      const by = L.y + ri(0, L.h - h);
      building(bx, by, w, h, T.WALL, T.FLOOR, 0.15, L.door);
      const corners = [[bx + 1, by + 1], [bx + w - 2, by + 1], [bx + 1, by + h - 2], [bx + w - 2, by + h - 2]];
      obj('fridge', 'c_fridge', ...corners[0]);
      obj('cabinet', 'c_cabinet', ...corners[3], specialRes ? { special: specialRes } : {});
      specialRes = null;
      obj('cabinet', 'c_cabinet', ...corners[1]);
      if (R() < 0.5) obj('cabinet', 'c_cabinet', ...corners[2]);
      scatter(L.x, L.y, L.w, L.h, 5, [T.BUSH, T.GRASS_DARK]);
      if (R() < 0.5) objFree('pallet', 'c_pallet', L.x, L.y, L.w, L.h);
    },
    // sân bãi: đất, thùng, xe, pallet
    yard(L) {
      for (let y = L.y; y < L.y + L.h; y++) for (let x = L.x; x < L.x + L.w; x++) if (R() < 0.5 && get(x, y) === T.GRASS) set(x, y, T.DIRT);
      objFree('crate', 'c_crate', L.x, L.y, L.w, L.h);
      objFree('trash', 'c_trash', L.x, L.y, L.w, L.h);
      objFree('pallet', 'c_pallet', L.x, L.y, L.w, L.h);
      objFree('pallet', 'c_pallet', L.x, L.y, L.w, L.h);
      objFree('car', `c_car${ri(0, 3)}`, L.x + 1, L.y + 1, L.w - 3, L.h - 2);
    },
    park(L) {
      for (let y = L.y; y < L.y + L.h; y++) for (let x = L.x; x < L.x + L.w; x++) {
        const r = R();
        if (r < 0.1) set(x, y, T.BUSH);
        else if (r < 0.45) set(x, y, T.GRASS_DARK);
      }
      const mx = L.x + Math.floor(L.w / 2);
      const my = L.y + Math.floor(L.h / 2);
      for (let x = L.x; x < L.x + L.w; x++) set(x, my, T.DIRT);
      for (let y = L.y; y < L.y + L.h; y++) set(mx, y, T.DIRT);
      objFree('crate', 'c_crate', L.x, L.y, L.w, L.h);
      spores.push({ x: (L.x + L.w - 4) * TS, y: (L.y + 3) * TS, r: 36 });
      for (let i = 0; i < 3; i++) buds.push(P(L.x + ri(1, L.w - 2), L.y + ri(1, L.h - 2)));
    },
    pharmacy(L) {
      const w = Math.min(L.w, 11);
      const h = Math.min(L.h, 10);
      const bx = L.x + Math.floor((L.w - w) / 2);
      const by = L.y + Math.floor((L.h - h) / 2);
      building(bx, by, w, h, T.WALL, T.LAB_FLOOR, 0.15, L.door);
      for (const [x, y] of [[bx + 1, by + 1], [bx + w - 2, by + 1], [bx + 1, by + h - 2], [bx + w - 2, by + h - 2]]) obj('medcab', 'c_medcab', x, y);
      labels.push({ x: (bx + w / 2) * TS, y: by * TS - 4, text: 'NHÀ THUỐC', color: '#ff7a9a' });
      markers.push({ x: (bx + w / 2) * TS, y: (by + h / 2) * TS, color: 0xe07ab0 });
    },
    hardwareStore(L) {
      const w = Math.min(L.w, 13);
      const h = Math.min(L.h, 11);
      const bx = L.x + Math.floor((L.w - w) / 2);
      const by = L.y + Math.floor((L.h - h) / 2);
      building(bx, by, w, h, T.WALL, T.FLOOR, 0.15, L.door);
      obj('hardware', 'c_shelf', bx + 2, by + 2, { special: 'axe', tint: 0x9aa6b0 });
      obj('hardware', 'c_shelf', bx + 6, by + 2, { tint: 0x9aa6b0 });
      obj('hardware', 'c_shelf', bx + 2, by + h - 3, { tint: 0x9aa6b0 });
      obj('pallet', 'c_pallet', bx + w - 3, by + h - 3);
      obj('crate', 'c_crate', bx + w - 3, by + 2);
      labels.push({ x: (bx + w / 2) * TS, y: by * TS - 4, text: 'CỬA HÀNG VẬT LIỆU', color: '#c8d8ff' });
    },
  };
  const lot = (type, x, y, w, h, door = 'bottom') => F[type]({ x, y, w, h, door });

  // ---- bố cục riêng từng khu ----
  const LAYOUTS = {
    // Phố nhà mình: vòng xuyến giữa khu, 4 góc là nhà hàng xóm
    street() {
      hroad(17, 0, 12); hroad(17, 24, 36); vroad(17, 0, 12); vroad(17, 24, 36);
      hroad(12, 12, 24); hroad(22, 12, 24); vroad(12, 12, 24); vroad(22, 12, 24);
      paintRoads();
      // đảo giữa vòng xuyến: bồn hoa + tượng đài
      fill(16, 16, 5, 5, T.GRASS_DARK);
      for (const [x, y] of [[16, 16], [20, 16], [16, 20], [20, 20]]) set(x, y, T.BUSH);
      deco.push({ tex: 'flag', ...P(18, 18), solid: true });
      labels.push({ x: 18 * TS + 8, y: 15 * TS + 12, text: 'VÒNG XUYẾN', color: '#c8d8ff' });
      lot('res', 1, 1, 15, 10, 'bottom');
      lot('yard', 21, 1, 15, 10, 'bottom');
      lot('res', 1, 26, 15, 10, 'top');
      lot('res', 21, 26, 15, 10, 'top');
      // bãi đất trống hai bên vòng xuyến
      for (const [x, y] of [[2, 12], [30, 12], [2, 22], [30, 22]]) objFree('pallet', 'c_pallet', x, y, 5, 3);
      scatter(1, 11, 10, 5, 4, [T.BUSH]); scatter(26, 11, 10, 5, 4, [T.BUSH]);
    },
    // Khu dân cư: đường vòng quanh các dãy nhà, ngõ cụt phía trên
    residential() {
      vroad(17, 6, 36); hroad(17, 19, 36);
      hroad(6, 4, 30); vroad(4, 6, 30); hroad(28, 4, 19); vroad(28, 6, 17);
      paintRoads();
      lot('res', 8, 10, 8, 8, 'left');
      lot('res', 8, 19, 8, 8, 'left');
      lot('res', 22, 21, 13, 9, 'top');
      lot('yard', 21, 10, 6, 6, 'top');
      for (let x = 22; x < 35; x++) if (R() < 0.5) set(x, 32, T.FENCE);
      objFree('pallet', 'c_pallet', 22, 31, 13, 4);
      scatter(1, 1, 35, 4, 14, [T.BUSH, T.GRASS_DARK]);
      scatter(32, 9, 4, 7, 4, [T.BUSH]);
      for (let i = 0; i < 3; i++) objFree('trash', 'c_trash', 1, 1, 35, 4);
      scatter(1, 32, 15, 4, 8, [T.BUSH, T.GRASS_DARK]);
      buds.push(P(24, 12));
    },
    // Đồn công an: khuôn viên lớn phía trên, bãi xe, đường chữ L
    police() {
      hroad(17, 0, 19); vroad(17, 17, 36);
      paintRoads();
      for (let x = 1; x < 36; x++) if (!(x >= 9 && x <= 12) && !(x >= 25 && x <= 28)) set(x, 15, T.FENCE);
      const b = building(3, 2, 15, 10, T.WALL, T.SIDEWALK, 0.1, 'bottom', 3);
      obj('police', 'c_cabinet', 5, 4, { special: 'pistol', tint: 0x7a9ad8 });
      obj('police', 'c_cabinet', 9, 4, { tint: 0x7a9ad8 });
      obj('police', 'c_cabinet', 13, 4, { tint: 0x7a9ad8 });
      obj('police', 'c_cabinet', 15, 9, { tint: 0x7a9ad8 });
      obj('crate', 'c_crate', 5, 9);
      labels.push({ x: 10.5 * TS, y: 2 * TS - 4, text: 'ĐỒN CÔNG AN', color: '#7a9ad8' });
      markers.push({ x: 10.5 * TS, y: 7 * TS, color: 0x7a9ad8 });
      for (let x = b.doorX; x < b.doorX + 3; x++) for (let y = b.doorY + 1; y <= 14; y++) set(x, y, T.SIDEWALK);
      // bãi đỗ xe công an
      fill(21, 3, 14, 11, T.SIDEWALK);
      for (let x = 21; x < 35; x += 3) { set(x, 3, T.LINE_V); set(x, 13, T.LINE_V); }
      obj('car', 'c_carv1', 22, 4); obj('car', 'c_carv1', 28, 4); obj('car', `c_carv${ri(0, 3)}`, 31, 10);
      obj('car', 'c_car1', 24, 10);
      lot('res', 1, 21, 15, 15, 'top');
      lot('park', 21, 20, 15, 15);
    },
    // Đại lộ: đường đôi có dải phân cách, trạm tiếp tế góc trên trái
    avenue() {
      hroad(15, 0, 36); hroad(19, 0, 36); vroad(17, 0, 36);
      paintRoads();
      for (let x = 5; x < 32; x++) {
        if (x >= 13 && x <= 23) continue;
        set(x, 18, x % 4 === 1 ? T.BUSH : T.GRASS_DARK);
      }
      supply(1, 0);
      lot('res', 21, 1, 15, 12, 'bottom');
      lot('res', 1, 24, 15, 12, 'top');
      lot('yard', 21, 24, 15, 12, 'top');
      deco.push({ tex: 'barrel', ...P(26, 13), solid: true });
    },
    // Phòng thí nghiệm: khuôn viên tường bao, nhà kính bị cây chiếm
    lab() {
      hroad(17, 0, 10); vroad(17, 34, 36);
      // tường bao khuôn viên, cổng trái và cổng dưới
      for (let x = 10; x <= 34; x++) { set(x, 3, T.LAB_WALL); set(x, 33, T.LAB_WALL); }
      for (let y = 3; y <= 33; y++) { set(10, y, T.LAB_WALL); set(34, y, T.LAB_WALL); }
      hroad(17, 10, 19); vroad(17, 17, 33);
      paintRoads();
      for (let y = 4; y < 33; y++) for (let x = 11; x < 34; x++) if (get(x, y) === T.GRASS && R() < 0.35) set(x, y, T.GRASS_DARK);
      building(12, 5, 21, 9, T.LAB_WALL, T.LAB_FLOOR, 0, 'bottom', 3);
      for (let i = 0; i < 8; i++) { const x = ri(12, 32); set(x, R() < 0.5 ? 5 : 13, T.WALL_VINE); }
      obj('labcrate', 'c_labcrate', 13, 6, { special: 'shotgun' });
      obj('labcrate', 'c_labcrate', 31, 6);
      obj('labcrate', 'c_labcrate', 13, 12);
      obj('labcrate', 'c_labcrate', 31, 12);
      obj('labcrate', 'c_labcrate', 22, 7);
      labels.push({ x: 22.5 * TS, y: 5 * TS - 4, text: 'PHÒNG THÍ NGHIỆM ???', color: '#ff7a9a' });
      markers.push({ x: 22.5 * TS, y: 9 * TS, color: 0xb13e53 });
      spores.push({ x: 22 * TS, y: 9 * TS, r: 40 });
      // nhà kính đổ nát
      building(22, 22, 11, 9, T.WALL_VINE, T.GRASS_DARK, 0, 'left');
      scatter(23, 23, 9, 7, 8, [T.BUSH], [T.GRASS_DARK]);
      obj('labcrate', 'c_labcrate', 30, 28);
      spores.push({ x: 27 * TS, y: 26 * TS, r: 44 });
      for (let i = 0; i < 4; i++) buds.push(P(ri(24, 31), ri(23, 29)));
      labels.push({ x: 27.5 * TS, y: 22 * TS - 4, text: 'NHÀ KÍNH', color: '#a7f070' });
      objFree('pallet', 'c_pallet', 11, 22, 5, 10);
      objFree('crate', 'c_crate', 11, 22, 5, 10);
      // ngoài tường: xe cháy, gạch vụn
      scatter(1, 1, 9, 14, 10, [T.RUBBLE, T.GRASS_DARK]);
      scatter(1, 22, 9, 13, 10, [T.BUSH, T.GRASS_DARK]);
      objFree('car', 'c_car3', 2, 3, 6, 10);
      objFree('trash', 'c_trash', 1, 21, 9, 13);
    },
    // Công viên: không có phố, chỉ đường mòn quanh hồ, sân chơi và ki-ốt
    park() {
      vroad(17, 0, 7); hroad(17, 29, 36);
      paintRoads();
      for (let y = 1; y < 36; y++) for (let x = 1; x < 36; x++) if (get(x, y) === T.GRASS && R() < 0.3) set(x, y, T.GRASS_DARK);
      // hồ nước hình bầu dục
      const pcx = 12;
      const pcy = 24;
      for (let y = 17; y < 32; y++) for (let x = 4; x < 21; x++) {
        const d = ((x - pcx) / 6.5) ** 2 + ((y - pcy) / 4.6) ** 2;
        if (d < 1 - R() * 0.12) set(x, y, T.WATER);
        else if (d < 1.55 && get(x, y) !== T.WATER) set(x, y, T.DIRT);
      }
      // đường mòn: từ phố trên xuống, sang phải, vòng quanh hồ
      const path = (x1, y1, x2, y2) => {
        let x = x1; let y = y1;
        while (x !== x2 || y !== y2) {
          for (let k = 0; k < 2; k++) if (get(x + k, y) !== T.WATER) set(x + k, y, T.DIRT);
          if (get(x, y + 1) !== T.WATER) set(x, y + 1, T.DIRT);
          if (x !== x2 && (y === y2 || R() < 0.5)) x += Math.sign(x2 - x); else y += Math.sign(y2 - y);
        }
      };
      path(18, 8, 18, 17); path(18, 17, 29, 18); path(18, 17, 20, 23); path(18, 10, 7, 7);
      path(24, 18, 27, 30);
      path(19, 12, 26, 9);
      // sân chơi
      fill(3, 3, 8, 7, T.DIRT);
      obj('crate', 'c_crate', 4, 4); obj('crate', 'c_crate', 9, 8);
      deco.push({ tex: 'table', ...P(6, 6), solid: true });
      labels.push({ x: 7 * TS, y: 3 * TS - 2, text: 'SÂN CHƠI', color: '#ffcd75' });
      // ki-ốt nước giải khát
      building(23, 3, 8, 6, T.WALL, T.SHOP_FLOOR, 0.3, 'bottom');
      obj('shelf', 'c_shelf', 24, 4);
      obj('fridge', 'c_fridge', 29, 4);
      labels.push({ x: 27 * TS, y: 3 * TS - 4, text: 'KI-ỐT', color: '#c8d8ff' });
      // cây cối dày đặc, không chắn đường mòn
      for (let i = 0; i < 90; i++) {
        const x = ri(1, 35);
        const y = ri(1, 35);
        if (![T.GRASS, T.GRASS_DARK].includes(get(x, y))) continue;
        let nearPath = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ([T.DIRT, T.ROAD, T.SIDEWALK].includes(get(x + dx, y + dy))) nearPath = true;
        if (!nearPath) set(x, y, T.BUSH);
      }
      objFree('pallet', 'c_pallet', 28, 22, 7, 10);
      objFree('crate', 'c_crate', 22, 26, 12, 9);
      objFree('trash', 'c_trash', 14, 9, 10, 6);
      spores.push({ x: 30 * TS, y: 28 * TS, r: 38 });
      spores.push({ x: 6 * TS, y: 14 * TS, r: 30 });
      for (let i = 0; i < 6; i++) buds.push(P(ri(3, 33), ri(10, 33)));
      labels.push({ x: 12 * TS, y: 24 * TS, text: 'HỒ CÔNG VIÊN', color: '#73eff7' });
    },
    // Khu chợ: ngã ba chữ T, siêu thị và chợ trời trên quảng trường lát gạch
    market() {
      hroad(17, 0, 36); vroad(17, 0, 16);
      paintRoads();
      lot('res', 1, 1, 15, 15, 'bottom');
      lot('pharmacy', 21, 1, 15, 15, 'bottom');
      fill(1, 21, 35, 15, T.SIDEWALK);
      const b = building(2, 23, 17, 12, T.WALL, T.SHOP_FLOOR, 0.15, 'top', 3);
      for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) obj('shelf', 'c_shelf', 4 + col * 5, 26 + row * 3);
      npcs.push({ type: 'cashier', shop: 'market', x: (b.doorX + 4) * TS, y: (b.doorY - 1) * TS + 8 });
      labels.push({ x: 10.5 * TS, y: 23 * TS - 4, text: 'SIÊU THỊ MINH AN', color: '#ffcd75' });
      markers.push({ x: 10.5 * TS, y: 29 * TS, color: 0xffcd75 });
      // chợ trời: các sạp hàng xếp hàng lối
      for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
        const x = 23 + col * 4;
        const y = 23 + row * 4;
        const k = R();
        if (k < 0.4) obj('shelf', 'c_shelf', x, y, { tint: 0xd8a070 });
        else if (k < 0.7) obj('crate', 'c_crate', x, y);
        else obj('pallet', 'c_pallet', x, y);
      }
      labels.push({ x: 28 * TS, y: 22 * TS, text: 'CHỢ TRỜI', color: '#ef7d57' });
      deco.push({ tex: 'barrel', ...P(34, 34), solid: true });
    },
    // Khu xưởng: nhà kho lớn, bãi container, bãi bốc dỡ cuối đường
    hardware() {
      hroad(17, 0, 30); vroad(17, 0, 16);
      paintRoads();
      fill(31, 14, 5, 9, T.DIRT);
      deco.push({ tex: 'truck', x: 33 * TS, y: 16 * TS + 8, solid: true });
      deco.push({ tex: 'barrel', ...P(34, 21), solid: true });
      lot('hardwareStore', 1, 1, 15, 15, 'bottom');
      // bãi container
      fill(21, 1, 15, 15, T.DIRT);
      for (const [x, y] of [[22, 2], [22, 7], [29, 2], [29, 11]]) fill(x, y, 6, 3, T.LAB_WALL);
      for (const [x, y] of [[27, 9], [33, 6], [24, 12]]) objFree('pallet', 'c_pallet', x, y, 2, 2);
      objFree('crate', 'c_crate', 21, 5, 15, 2);
      labels.push({ x: 28 * TS, y: 1 * TS + 4, text: 'BÃI CONTAINER', color: '#94b0c2' });
      // nhà kho
      const b = building(2, 22, 30, 12, T.WALL, T.SIDEWALK, 0.1, 'top', 4);
      for (let x = 5; x < 30; x += 5) { obj('hardware', 'c_shelf', x, 25, { tint: 0x9aa6b0 }); obj('pallet', 'c_pallet', x, 30); }
      obj('crate', 'c_crate', 4, 32); obj('crate', 'c_crate', 30, 24);
      labels.push({ x: 17 * TS, y: 22 * TS - 4, text: 'NHÀ KHO', color: '#c8d8ff' });
      markers.push({ x: 17 * TS, y: 28 * TS, color: 0x9aa6b0 });
      for (let y = 21; y < b.doorY; y++) for (let x = b.doorX; x < b.doorX + 4; x++) set(x, y, T.SIDEWALK);
    },
  };

  // trạm tiếp tế (doanh trại 15x15, cổng mở xuống dưới và sang phải)
  function supply(lx, ly) {
    for (let y = ly + 1; y < ly + 14; y++) for (let x = lx + 1; x < lx + 14; x++) set(x, y, T.TENT);
    for (let x = lx + 1; x < lx + 14; x++) {
      set(x, ly + 1, T.SANDBAG);
      if (x < lx + 6 || x > lx + 8) set(x, ly + 13, T.SANDBAG);
    }
    for (let y = ly + 1; y < ly + 14; y++) {
      set(lx + 1, y, T.SANDBAG);
      if (y < ly + 6 || y > ly + 8) set(lx + 13, y, T.SANDBAG);
    }
    deco.push({ tex: 'table', ...P(lx + 7, ly + 7), solid: true });
    npcs.push({ type: 'soldier', shop: 'supply', ...P(lx + 7, ly + 8) });
    deco.push({ tex: 'tent', x: (lx + 4) * TS, y: (ly + 3) * TS + 6, solid: true });
    npcs.push({ type: 'medic', shop: 'medic', ...P(lx + 4, ly + 5) });
    deco.push({ tex: 'tent_plain', x: (lx + 11) * TS, y: (ly + 3) * TS + 6, solid: true });
    deco.push({ tex: 'table', ...P(lx + 9, ly + 5), solid: true });
    npcs.push({ type: 'scientist', shop: 'science', ...P(lx + 11, ly + 5) });
    deco.push({ tex: 'campfire_0', anim: 'campfire', ...P(lx + 4, ly + 10), solid: true, light: true });
    npcs.push({ type: 'refugee', talk: 'refugee', ...P(lx + 3, ly + 10), flip: false });
    npcs.push({ type: 'refugee2', talk: 'refugee', ...P(lx + 5, ly + 11), flip: true });
    npcs.push({ type: 'soldier', talk: 'guard', ...P(lx + 5, ly + 12) });
    npcs.push({ type: 'soldier', talk: 'guard', ...P(lx + 12, ly + 9) });
    deco.push({ tex: 'truck', x: (lx + 10) * TS + 4, y: (ly + 11) * TS + 8, solid: true });
    deco.push({ tex: 'flag', ...P(lx + 2, ly + 7), solid: true });
    deco.push({ tex: 'barrel', ...P(lx + 2, ly + 12), solid: true });
    deco.push({ tex: 'barrel', ...P(lx + 3, ly + 12), solid: true });
    deco.push({ tex: 'barrel', ...P(lx + 12, ly + 2), solid: true });
    obj('crate', 'c_crate', lx + 2, ly + 2);
    obj('crate', 'c_crate', lx + 9, ly + 2);
    labels.push({ x: (lx + 7.5) * TS, y: ly * TS + 8, text: 'TRẠM TIẾP TẾ', color: '#a7f070' });
    markers.push({ x: (lx + 7.5) * TS, y: (ly + 7) * TS, color: 0x73eff7 });
  }

  LAYOUTS[zoneId]();

  // ---- ranh giới khu: bụi rậm không qua được, chừa lối ra ----
  for (let i = 0; i < MW; i++) { set(i, 0, T.BUSH); set(i, MH - 1, T.BUSH); set(0, i, T.BUSH); set(MW - 1, i, T.BUSH); }
  const edgeCells = (side) => ROAD.map((r) => (side === 'left' ? [0, r] : side === 'right' ? [MW - 1, r] : side === 'up' ? [r, 0] : [r, MH - 1]));
  const inward = { left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1] };
  const exits = {};
  for (const side of SIDES) {
    const to = Z.exits[side];
    if (!to) continue;
    exits[side] = to;
    for (const [x, y] of edgeCells(side)) set(x, y, to === 'home' ? T.DIRT : T.ROAD);
    const e = entryPoint(side);
    markers.push({ x: e.x, y: e.y, color: to === 'home' ? 0x38b764 : 0xffffff });
    // biển chỉ đường đặt gần lối ra (mỗi lối một biển)
    const [dx, dy] = inward[side];
    const x = e.x + dx * 40 + (dy ? 46 : 0);
    const y = e.y + dy * 40 + (dx ? -30 : 0);
    signs.push({ x, y, text: side === 'left' || side === 'up' ? `${ARROW[side]} ${zoneName(to)}` : `${zoneName(to)} ${ARROW[side]}`, home: to === 'home' });
  }

  // ---- xe bỏ hoang trên làn ngoài (làn giữa luôn trống), thùng rác trên vỉa hè ----
  const nCars = ri(2, 4);
  for (let i = 0, tries = 0; i < nCars && tries < 60; tries++) {
    const r = roads[Math.floor(R() * roads.length)];
    if (r.h) {
      const x = ri(r.x1 + 1, r.x2 - 2);
      const y = R() < 0.5 ? r.y1 : r.y2;
      if (x < 4 || x > MW - 6 || roadCount[y * MW + x] !== 1 || roadCount[y * MW + x + 1] !== 1 || !freeAt2(x, y)) continue;
      obj('car', `c_car${ri(0, 3)}`, x, y);
    } else {
      const y = ri(r.y1 + 1, r.y2 - 2);
      const x = R() < 0.5 ? r.x1 : r.x2;
      if (y < 4 || y > MH - 6 || roadCount[y * MW + x] !== 1 || roadCount[(y + 1) * MW + x] !== 1 || !freeAt2(x, y)) continue;
      obj('car', `c_carv${ri(0, 3)}`, x, y);
    }
    i++;
  }
  function freeAt2(tx, ty) {
    return !objects.some((o) => Math.abs(o.x - (tx * TS + 8)) < 56 && Math.abs(o.y - (ty * TS + 8)) < 56);
  }
  for (let i = 0; i < 14; i++) {
    const x = ri(3, MW - 4);
    const y = ri(3, MH - 4);
    if (get(x, y) === T.SIDEWALK && freeAt(x, y) && R() < 0.7) obj('trash', 'c_trash', x, y);
  }
  // nụ cây ngủ rải rác (khu nguy hiểm nhiều hơn)
  for (let i = 0, n = 0; n < 1 + Z.danger * 2 && i < 50; i++) {
    const x = ri(4, MW - 5);
    const y = ri(4, MH - 5);
    if ([T.ROAD, T.SIDEWALK, T.GRASS, T.DIRT].includes(get(x, y))) { buds.push(P(x, y)); n++; }
  }

  return { data, objects, npcs, spores, buds, labels, markers, signs, exits, deco };
}
