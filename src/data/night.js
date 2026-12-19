// Hằng số chung của màn ban đêm: thời lượng và bố cục mặt tiền nhà.
export const NIGHT_MS = 150000; // 20:00 -> 05:00
export const W = 480;
export const H = 272;
// Bố cục: ngôi nhà áp sát mép trái, mặt tiền quay sang phải với 3 lỗ thủ
// (cửa sổ trên, cửa chính, cửa sổ dưới). Bờ bụi rậm chắn trên/dưới nên lũ cây chỉ tràn tới từ bên phải.
// Người chơi ra vào nhà qua các lỗ thủ (bắn được từ trong ra); quái thì bị rào chắn cản lại.
export const LANE_TOP = 40; // y nhỏ nhất đi được
export const LANE_BOT = 232; // y lớn nhất đi được
export const HOUSE_X1 = 96; // mép phải (mặt tiền) của nhà
// 3 lỗ thủ: x, y là chỗ rào chắn; ax, ay là chỗ quái đứng phá
export const OPENINGS = {
  top: { x: 88, y: 80, ax: 110, ay: 80, horiz: false },
  door: { x: 88, y: 144, ax: 110, ay: 144, horiz: false },
  bottom: { x: 88, y: 208, ax: 110, ay: 208, horiz: false },
};
