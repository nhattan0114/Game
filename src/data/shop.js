// Hàng hóa ở trạm tiếp tế quân đội và siêu thị.
// stock: số lượng mỗi ngày (không có = không giới hạn). Trạm tiếp tế chỉ mở vào ngày có đoàn xe (systems/Schedule.js).
// needs: vũ khí phải có trước thì mới bán.
// give: { item: qty } vào kho nhà | weapon: id | special: hàm đặc biệt
export const SHOPS = {
  supply: {
    title: 'TRẠM TIẾP TẾ QUÂN ĐỘI',
    greet: 'Hạ sĩ hậu cần: "Đạn dược, vũ khí, đồ nghề. Cần chữa thương thì qua lều quân y, có nhựa cây thì đưa nhà khoa học."',
    goods: [
      { label: 'Đạn súng lục x10', price: 18, stock: 2, needs: 'pistol', give: { ammo: 10 } },
      { label: 'Đạn shotgun x4', price: 28, stock: 2, needs: 'shotgun', give: { shell: 4 } },
      { label: 'Xăng', price: 16, stock: 1, give: { fuel: 1 } },
      { label: 'Tấm thép x2', price: 22, stock: 3, give: { metal: 2 } },
      { label: 'Súng lục', price: 80, weapon: 'pistol' },
      { label: 'Shotgun', price: 170, weapon: 'shotgun' },
      { label: 'Áo giáp cho chó', price: 60, special: 'dogArmor' },
      { label: 'Balo lớn (+4 sức chứa)', price: 50, special: 'backpack' },
    ],
  },
  medic: {
    title: 'LỀU QUÂN Y',
    greet: 'Y tá quân y: "Bị thương thì vào đây. Chữa tại chỗ cho anh, còn thuốc thì mang về cho cả nhà."',
    goods: [
      { label: 'Chữa trị tại chỗ (đầy máu, hết ốm/chảy máu)', price: 25, special: 'heal' },
      { label: 'Thuốc', price: 25, stock: 2, give: { medicine: 1 } },
      { label: 'Băng gạc x2', price: 18, stock: 2, give: { bandage: 2 } },
    ],
  },
  science: {
    title: 'NHÀ KHOA HỌC DÃ CHIẾN',
    greet: 'TS. Lâm: "Đưa tôi nhựa cây đột biến, tôi chế huyết thanh cho anh — hoặc trả tiền mặt."',
    goods: [
      { label: 'Linh kiện', price: 18, stock: 3, give: { parts: 1 } },
      { label: 'Pin x2', price: 12, stock: 1, give: { battery: 2 } },
      { label: 'Xăng x2', price: 30, stock: 1, give: { fuel: 2 } },
    ],
    buysSap: 7,
    serums: true,
  },
  market: {
    title: 'SIÊU THỊ MINH AN',
    greet: 'Cô thu ngân: "Chú ơi, còn ít hàng lắm, mua nhanh kẻo hết!"',
    goods: [
      { label: 'Đồ hộp', price: 8, stock: 4, give: { food: 1 } },
      { label: 'Nước sạch', price: 6, stock: 4, give: { water: 1 } },
      { label: 'Pin x2', price: 12, stock: 1, give: { battery: 2 } },
      { label: 'Đinh x5', price: 8, give: { nails: 5 }, stock: 2 },
      { label: 'Gỗ x2', price: 10, give: { wood: 2 }, stock: 2 },
      { label: 'Băng gạc', price: 10, stock: 2, give: { bandage: 1 } },
    ],
  },
};
