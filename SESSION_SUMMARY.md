# Tóm tắt phiên làm việc — The Last Hedge (10 Đêm Xanh)

_Ngày: 17/12/2026 (đợt 4 cùng ngày, đợt 5 ngày 18/12/2026)_

## 1. Bối cảnh

**10 Đêm Xanh** là game sinh tồn 2D pixel viết bằng Phaser 3 + Vite. Thành phố bị thực vật đột biến xâm chiếm. Ban ngày người chơi ra phố tìm đồ, ban đêm giữ nhà cùng vợ, con và chó. Mục tiêu là sống sót 10 đêm để được trực thăng giải cứu.

- Chạy game: `npm run dev`, mở `http://localhost:5173`. Thêm `?debug=1` để bật các phím thử nghiệm.
- Phím thử nghiệm (chỉ có tác dụng khi địa chỉ có `?debug=1`):

  | Phím | Ở nhà (sáng) | Thành phố | Ban đêm |
  |---|---|---|---|
  | **N** | – | Kết thúc ngày, về nhà | Tua tới bình minh |
  | **G** | +100 vàng | +100 vàng | +100 vàng |
  | **H** | – | Hồi đầy máu, hết ốm và chảy máu | Như thành phố |
  | **K** | – | Nhảy tới ngày 10 | Nhảy tới ngày 10 |
  | **L** | – | +5 mọi vật phẩm vào kho | – |
  | **T** | – | Tua nhanh thêm 30 giây chơi | – |
  | **B** | – | Gọi cây săn mồi | Gọi boss Mẹ Cây |
  | **Y** | – | – | Đổi thời tiết: mưa → sương mù → mưa giông → trời quang |
  | **U** | – | – | Bật/tắt trăng rằm rồi chơi lại đêm từ đầu |
  | **J** | Có ngay thợ xây, y tá và 3 đoạn rào thép | Như ở nhà | Như ở nhà, rồi chơi lại đêm từ đầu |

  - **U** không tắt được ở đêm vốn đã là trăng rằm theo lịch (một trong đêm 3–4, một trong đêm 7–8).
  - Màn chuẩn bị đêm và cửa hàng không có phím debug.
  - Các thay đổi này tác động vào ván đang chơi và có thể được lưu lại, nên thử trên ván không cần giữ.
- Cấu trúc thư mục:
  - `src/art`: sprite vẽ bằng code
  - `src/data`: vật phẩm, vũ khí, quái, cửa hàng
  - `src/systems`: trạng thái/lưu game, người chơi, quái, bản đồ, kỹ năng
  - `src/scenes`: Menu, Nhà, Thành phố, Cửa hàng, Chuẩn bị đêm, Ban đêm, Kết thúc, HUD

Sau khi chơi thử, người dùng góp ý qua 3 đợt:
1. Ban ngày không có gì đe dọa. Bản đồ là một map tổng cố định. Đêm phải phòng thủ 360°. Không thấy được sát thương gây ra.
2. Biển tên khu bị lặp. Thủ xong đêm phải chờ rất lâu mới sáng. Có lỗi về nhà trễ thì sáng hôm sau bị nhảy thẳng sang đêm. Nhân vật vẽ còn sơ sài. Trạm tiếp tế rộng mà trống. Muốn chỉ thủ phía trước nhà.
3. Hỏi hướng nâng cấp nhân vật, rồi chọn làm **hướng 1: kinh nghiệm + chọn kỹ năng mỗi sáng**.

## 2. Những việc đã làm

### Đợt 1

**Số sát thương & chỉ số vũ khí**
- Số sát thương hiện trên đầu quái. Các đòn liên tiếp trong khoảng 0.35 giây được cộng dồn, ví dụ tổng các viên shotgun hoặc dòng lửa.
- Màu theo nguồn: trắng là người chơi, cam là lửa, xanh là đồng đội, nâu là bẫy. Sau này thêm đỏ to cho chí mạng.
- HUD có dòng chỉ số vũ khí: ST, số đòn/giây, DPS và kiểu đánh.
- File: `systems/Plant.js`, `scenes/HudScene.js`.

**Đe dọa ban ngày** (`scenes/CityScene.js`)
- Cây săn mồi đi lang thang, phát hiện người chơi thì truy đuổi. Chúng dùng flow field (BFS trên lưới ô) để vòng qua tường nhà.
- Số lượng tăng theo giờ (sau 14:00 và 16:00), theo ngày và theo độ nguy hiểm của khu. Loại quái mở dần: Hoa nhả độc từ ngày 2, Rễ ngầm trồi lên cạnh người chơi từ ngày 3, Gốc cây khổng lồ từ ngày 4.
- Thanh **tiếng động**: lục soát, nổ súng và còi báo động xe (25% khi lục xe) làm thanh đầy dần. Đầy thì cả bầy kéo tới. Đánh cận chiến thì êm.

**Bản đồ chia khu** (`systems/CityMap.js`)
- Thành phố chia thành 8 khu, mỗi khu là một bản đồ riêng 37×37 ô, có ngã tư ở giữa.
- Ra khỏi nhà là *Phố nhà mình*: sang trái về nhà, lên/phải/xuống sang các khu khác.
- Có biển mũi tên ghi tên nơi đến, đường cụt có biển "ĐƯỜNG BỊ CHẶN".
- Mỗi khu có độ nguy hiểm ★0–3. Góc phải HUD có sơ đồ các khu, kèm bản đồ nhỏ của khu đang đứng.
- Khi chuyển khu, các trạng thái trong ngày được giữ nguyên: đồng hồ, balo, tiếng động, nụ cây đã diệt.

**Đánh giá ý tưởng phương tiện di chuyển:** chưa cần. Mỗi khu chỉ mất khoảng 7 giây để đi ngang, nếu có xe thì áp lực về nhà trước khi tối sẽ yếu đi. Nếu sau này mở rộng bản đồ, đề xuất làm xe đạp kèm điểm trừ: không đánh được khi đang đạp và gây ồn.

### Đợt 2

**Sửa lỗi & nhịp game**
- **Tên khu bị lặp:** bỏ biển ở mép khu, mỗi nhánh rẽ chỉ còn một biển tại ngã tư.
- **Về trễ thì bị nhảy sang đêm:** Phaser giữ lại dữ liệu `scene.restart` của lần chuyển khu cuối, trong đó đồng hồ đã quá 18:00. Nhà giờ gọi `scene.start('City', { zone: 'street', from: 'left', carry: null })`, và CityScene bỏ qua dữ liệu ngày cũ.
- **Chờ sáng quá lâu:** khi hạ hết quái của đêm, game tua nhanh tới 05:00 trong khoảng 2–3 giây.

**Phòng thủ đêm chỉ phía trước** (`scenes/NightScene.js`, bố cục ở `data/night.js`)
- Nhà áp mép trái. Bờ bụi rậm chắn trên và dưới, quái chỉ tới từ bên phải.
- Mặt tiền có 3 lỗ thủ: cửa sổ trên, cửa chính, cửa sổ dưới. Quái dàn ra đánh cả ba.
- Người chơi ra vào nhà qua các lỗ thủ và bắn được từ trong ra. Đứng chắn ngay sau cửa đang bị đập thì vẫn bị cắn.
- Save cũ tự chuyển sang bộ 3 lỗ thủ (`systems/GameState.js`). Màn Chuẩn bị đêm cập nhật theo.

**Trạm tiếp tế thành doanh trại**
- Có 3 quầy:
  - Quầy hậu cần: bán đạn, vũ khí, đồ nghề.
  - **Lều quân y**: chữa tại chỗ và bán thuốc.
  - **Nhà khoa học**: mua nhựa cây giá 7, bán linh kiện, pin, xăng.
- Có lửa trại động, người tị nạn và lính gác (bấm E để nghe gợi ý), xe tải, cờ, thùng phuy.
- File: `data/shop.js`, `scenes/ShopScene.js`, `systems/CityMap.js`, `scenes/CityScene.js`.

**Đồ họa nhân vật** (`art/sprites.js`)
- Vẽ lại chồng (áo khoác jean, râu), vợ (đuôi ngựa, váy), con (mũ lưỡi trai, áo kẻ sọc), lính (mũ sắt).
- Thêm sprite y tá, nhà khoa học, 2 kiểu người tị nạn.
- Thêm texture lều, lửa trại, xe tải, cờ, thùng phuy, bàn.

### Đợt 3: Kinh nghiệm & kỹ năng (`systems/Perks.js`)

- **Kinh nghiệm:** hạ quái được số KN bằng số vàng của nó, lục chỗ mới +1, sống qua đêm +10. Cấp tiếp theo cần `60 + 45×(cấp−1)` KN. Ước tính cả ván được khoảng 7–8 kỹ năng.
- **Lên cấp:** có thông báo ngay lúc đó. HUD hiện "Cấp N" và thanh KN, kèm ★ khi còn lượt chọn.
- **Buổi sáng ở Nhà:** bảng chọn 1 trong 3 kỹ năng, cố gắng mỗi nhánh một cái. Lựa chọn được lưu trong save nên tải lại không đổi. Có thể bấm "Để sau".
- **12 kỹ năng:**
  - Chiến đấu: Võ biền, Tay súng, Đòn hiểm, Da dày
  - Sinh tồn: Chân nhanh, Bước êm, Xếp đồ khéo, Mắt tinh, Sơ cứu
  - Kỹ thuật: Thợ mộc, Bẫy thủ, Khéo tay
- Hiệu ứng được móc vào các file: `Player.js` (sát thương, chí mạng, nạp đạn, tốc độ), `CityScene.js` (tiếng động, lục thêm đồ), `NightScene.js` (sửa rào, bẫy), `Survival.js` (hồi máu), `HomeScene.js` (chi phí chế tạo).
- Sửa kèm: shop coi balo lớn là "đã có" dựa trên số lần mua (`backpacks`) thay vì sức chứa, để không xung đột với kỹ năng Xếp đồ khéo.

### Đợt 4: Huyết thanh (hướng 3) & gia đình lên cấp (hướng 4)

**Huyết thanh** (`systems/Serum.js`, `scenes/ShopScene.js`)
- Quầy nhà khoa học có thêm mục HUYẾT THANH. Mỗi mũi trả bằng nhựa cây + vàng, hiệu lực vĩnh viễn. Nhựa lấy ở kho nhà trước, thiếu thì lấy trong balo.
  - Sinh lực (3 mức): +15 máu tối đa cho bạn. Giá 3/5/7 nhựa + 15/25/35 vàng.
  - Kháng bào tử (2 mức): mức 1 giảm 60% nguy cơ ốm vì bào tử, mức 2 miễn nhiễm. Áp vào cả đòn trúng (`Player.hurt`) lẫn vùng bào tử ở thành phố. Giá 4/6 nhựa + 20/35 vàng.
  - Cho gia đình (2 mức): +10 máu tối đa cho vợ, con, chó. Giá 4/6 nhựa + 25/40 vàng.
- Vẫn bán nhựa lấy 7 vàng/mẫu được, nên người chơi phải chọn: tiền mặt hay huyết thanh.

**Gia đình lên cấp** (`systems/Family.js`)
- Vợ, con, chó có cấp 1–5 riêng. KN cần: 35, 50, 65, 80.
- Nguồn KN ban đêm: vợ và chó được KN bằng số vàng của quái mình hạ. Con được +1 mỗi lần sửa rào, +0.5 mỗi bóng nước, +8 nếu cầm đèn. Ai còn đứng tới sáng được +5 (con trốn tủ thì không).
- Mỗi cấp tăng chỉ số, cấp 3 và cấp 5 mở khả năng:
  - Vợ: sát thương +15%/cấp, bắn nhanh hơn 8%/cấp, máu +10/cấp. Cấp 3 "Ngắm chuẩn" 20% chí mạng. Cấp 5 "Bắn đôi" (phát thứ hai không tốn đạn).
  - Con: sửa rào +3/cấp, bóng nước +2 ST/cấp, máu +8/cấp. Cấp 3 "Tiết kiệm": 1 gỗ sửa 60 thay vì 40. Cấp 5 "Can đảm": mỗi đêm 1 lần đỡ mẹ dậy (40% máu) sau 2 giây.
  - Chó: cắn +20%/cấp, chạy +5%/cấp, máu +12/cấp. Cấp 3 "Cắn choáng" 0.5s. Cấp 5 "Đầu đàn": canh cả sân, mỗi đêm 1 lần gượng dậy với 50% máu.
- Máu tối đa của gia đình giờ tính lại bằng `refreshFamilyStats()` (cấp + áo giáp chó + huyết thanh), thay cho việc gán cứng 110 khi mua áo giáp. Save cũ tự có cấp 1.
- Lên cấp hiện thông báo lúc bình minh và trong báo cáo sáng. Thẻ ở màn Nhà ghi "Cấp N · KN"; rê chuột lên đó để xem chỉ số và khả năng. Màn Chuẩn bị đêm cũng ghi cấp, chỉ số và khả năng đã mở.

### Đợt 5: Góp ý sau khi chơi thử (18/12/2026)

**Mực & gia đình ban đêm** (`scenes/NightScene.js`, `systems/NightDog.js`, `systems/NightFamily.js`, `scenes/NightPrepScene.js`)
- Màn Chuẩn bị đêm có nút Băng/Thuốc cho vợ, con, chó. Trước đây chỉ chữa được ở màn Nhà buổi sáng, nên Mực gục lúc chạng vạng thì cả đêm vắng mặt.
- Chuồng cho Mực: xây ở màn Chuẩn bị đêm (4 gỗ + 4 đinh), đặt ở góc sân trên (`house.kennel`).
  - Mực gục khi có chuồng: lết về chuồng, hồi 4 máu/giây, đủ 60% thì quay lại. Trong chuồng quái không đánh được.
  - Không có chuồng: lết vào nhà nằm trên đệm tới sáng, vẫn hiển thị chứ không biến mất.
- Phím **C** đổi lệnh cho Mực: xông lên / lui về. Lui về thì vào chuồng hồi máu; nếu chưa có chuồng thì đứng giữ cửa, chỉ cắn quái sát mặt tiền. HUD hiện máu và lệnh của Mực.
- Thanh máu nhỏ trên đầu vợ, con, chó.
- Ai bị đánh: chồng và Mực bị đánh trực tiếp; vợ và con chỉ mất máu khi một lỗ thủ bị phá.
- Nhiệm vụ "Trốn" của con thành **"Trốn kỹ — cả nhà quyết tâm"**: con trốn trong tủ quần áo và không bị thương. Bạn, vợ, Mực hồi 1 máu mỗi 2 giây (nhanh hơn khi con lên cấp) và nhận ít hơn 15% sát thương. Con vẫn được +6 KN mỗi đêm.

**Đồ họa**
- Vũ khí cầm ở bàn tay phía trước (±4px theo hướng nhìn), lắc nhẹ khi đi. Chĩa lên trên thì vũ khí nằm sau lưng. Đạn bắn ra từ đầu nòng. Vợ cũng cầm vũ khí ở tay (`Player.handPos`).
- Ngôi nhà ban đêm vẽ lại (texture `house_night` trong `art/sprites.js`): mái ngói, ống khói, tường gạch, mặt tiền ốp gỗ có khung cửa và chậu hoa, hiên gỗ và bậc thềm, đèn hiên, hộp thư. Bên trong có giường, kệ sách, bàn ăn, thảm, tủ quần áo, sofa, bếp, tủ lạnh, đệm của Mực. Chỉ là hình vẽ, va chạm vẫn theo ô như cũ.

**Đồ rơi** (`data/items.js`, `systems/Survival.js`)
- Đồ hộp và nước giảm mạnh (tủ lạnh chỉ bốc 1 lần, tỷ lệ trống cao). Gỗ, băng gạc, thuốc tăng ở thùng rác, tủ đồ, thùng tiếp tế, xe, đồn công an.
- Thêm vật chứa mới **chồng pallet gỗ** (`c_pallet`), chủ yếu ra gỗ, rải ở sân vườn, kho, chợ.
- Mực ăn 1 đồ hộp mỗi sáng; thiếu thì −12 máu.

**Bản đồ: mỗi khu một bố cục** (`systems/CityMap.js`)
- Bỏ khuôn "ngã tư + 4 lô" dùng chung. Mỗi khu có hàm `LAYOUTS[id]` vẽ đường riêng (`hroad`/`vroad` rộng 3 ô, tự thêm vỉa hè và vạch kẻ). Lối ra vẫn ở giữa mỗi cạnh.
  - Phố nhà mình: vòng xuyến, giữa có tượng đài.
  - Khu dân cư: đường vòng quanh dãy nhà.
  - Đồn công an: đường chữ L, khuôn viên có hàng rào và bãi xe.
  - Đại lộ: đường đôi có dải phân cách.
  - Phòng thí nghiệm: khuôn viên tường bao, 2 cổng, nhà kính bị cây chiếm.
  - Công viên: hồ nước (ô mới `T.WATER`), đường mòn, sân chơi, ki-ốt.
  - Khu chợ: ngã ba chữ T, siêu thị và chợ trời trên quảng trường.
  - Khu xưởng: nhà kho lớn, bãi container, bãi bốc dỡ.
- Xe bỏ hoang chỉ đỗ ở làn ngoài; làn giữa luôn trống.
- Sơ đồ khu trên HUD ghi tên viết tắt từng ô (`short`), có nền tối và chú thích màu.

### Kiểm tra đã làm

Mỗi đợt đều build bằng `npx vite build` (không lỗi) và chạy thử trong trình duyệt. Các phần đã xác nhận:
- Chuyển khu theo cả 4 hướng.
- Bầy cây do tiếng động gọi tới truy đuổi người chơi.
- Số sát thương shotgun cộng dồn.
- Quái đánh đủ 3 lỗ thủ.
- Đêm tua nhanh khi hết quái.
- Tình huống về trễ: ngày hôm sau bắt đầu đúng 06:00.
- Lên cấp, chọn kỹ năng Võ biền: 12 → 14.4 sát thương.
- Đợt 5: kiểm tra tự động 6 seed × 8 khu, mọi lối ra, vật chứa và người bán đều đi tới được. Chạy thử Mực: gục khi có chuồng thì về chuồng hồi sức rồi quay lại; lệnh lui về thì vào chuồng hồi máu; không có chuồng thì giữ cửa, gục thì vào nhà nằm. Dùng thuốc cho Mực ở màn Chuẩn bị đêm đỡ dậy được (30/60).
- Đợt 4: mua đủ 3 loại huyết thanh (máu bạn 100 → 115, gia đình +10, kháng bào tử mức 2 → hệ số ốm 0). Chạy mô phỏng đêm không lỗi: ở ngày 4 với cả nhà cấp 1, KN chia khá đều (vợ 30, con 26, chó 22). Bình minh cộng +5. Chó gượng dậy đúng 1 lần, con đỡ mẹ đúng 1 lần.

## 3. Chưa hoàn thành / có thể làm tiếp

- **Trang bị theo ô (hướng 2):** chưa làm.
- **Ngôi nhà mới là bản demo:** chờ người dùng nhận xét để chỉnh tiếp.
- **Cân bằng đợt 5:** tỷ lệ rơi đồ mới, giá chuồng (4 gỗ + 4 đinh), hiệu ứng "cả nhà quyết tâm" (1 máu/2s, −15%) cần chơi thử thêm.
- **Mẹo khi test trong console:** sau khi sửa file, Vite nạp module kèm `?t=...`. Import `GameState.js` không có dấu thời gian sẽ ra một bản `GS` khác bản game đang dùng; hãy lấy URL từ `performance.getEntriesByType('resource')`.
- **Cân bằng đợt 4:** chó cấp 5 canh cả sân nên có thể cướp gần hết KN của vợ. Giá huyết thanh và `famXpNeed` trong `Family.js` cần chỉnh sau khi chơi thử.
- **Nút bấm không nhận khi chuột đứng yên:** sau khi bảng vẽ lại (mua đồ), bấm lần nữa ở đúng chỗ cũ mà không nhúc nhích chuột thì Phaser bỏ qua. Lỗi này có từ trước, người chơi thật ít gặp.
- **Phương tiện di chuyển (xe đạp):** chỉ đánh giá, chưa làm. Chỉ cần khi mở rộng bản đồ.
- **Cân bằng game:** các con số mới chưa được chơi thử trọn một ván 10 ngày. Cần chỉnh theo cảm giác thực tế:
  - Nhịp sinh cây săn mồi: `huntInterval`, `maxHunters` trong `CityScene.js`
  - Tiếng động: `LOOT_NOISE`, `NOISE_MAX`
  - Sức đi lên cấp: `xpNeed` trong `Perks.js`
  - Đêm có 3 lỗ thủ; trước đây có 4 cửa nên độ khó có thể đã thay đổi.
- **Hạn chế đã biết:**
  - Cây săn mồi có thể kẹt sau xe bỏ hoang, vì flow field chỉ tính tường chứ không tính vật thể.
  - Đứng trong nhà bắn qua lỗ thủ khá an toàn. Nếu quá dễ, có thể thêm đòn đánh tầm xa nhắm vào cửa.
- **Chưa lưu git:** thư mục dự án chưa phải git repository, nên các thay đổi chưa có lịch sử commit.

## Vòng 6 — HUD, bản đồ, cân bằng thủ nhà, con hữu ích hơn
- HUD: dòng vật phẩm dùng nhanh (Băng/Thuốc/Gỗ/Đạn/Đạn SG ban đêm; Băng/Thuốc/Đồ hộp/Nước ở thành phố), đỏ khi hết băng+thuốc. Khung phải co giãn theo số dòng, thanh độ bền nhà nằm ngay dưới dòng "Độ bền nhà".
- Bản đồ khu (thành phố): Tab ẩn/hiện (cả minimap camera); tự mờ 18% khi người chơi đứng phía sau (registry `zoneHidden`, `zoneFade`; `CityScene.updateMapOverlay`).
- Cân bằng: vợ dùng vũ khí cấp 1 (không ăn nâng cấp của chồng), x1.8 thời gian bắn, x0.75 ST, shotgun 3 viên, bắn đôi tốn đạn, chỉ nhắm trong tầm thật (shotgun 115px). Vợ cấp: +10% ST/-6% thời gian mỗi cấp.
  - Hoa nhả độc 45% nhắm vào cửa sổ chỗ vợ (`NightFamily.hurt`).
  - Quái: hp +20%/đêm, dmg +10%/đêm, số lượng 10+8×(đêm-1); từ đêm 3 một nửa quái dồn thành đợt (`surges`).
  - Giá đạn: súng lục x10 = 18, shotgun x4 = 28.
- KN gia đình: theo số quái hạ (2 / quái nặng 5 / boss 20) thay vì theo vàng. Con: giữ rào (rào chịu ít hư hại 20%+4%/cấp, KN = phần chặn/40), sửa +1, bóng nước +1/lần, đèn soi: quái trong vùng đèn +25% ST và con nhận KN mỗi quái hạ trong vùng đèn, trốn kỹ +0.4 KN/1 máu hồi; bình minh con +8, vợ/chó +5.
- Test: đêm 6, vợ shotgun cấp 5, người chơi đứng yên trong nhà → nhà vỡ khoảng phút 1:30 (trước đây vợ thủ một mình được). Số liệu cân bằng chưa thử bằng một ván thật.

## Vòng 7 — Quái tiến hóa, đồng đội, hàng rào
- **Kỹ năng quái** (`systems/Skills.js`, AI ban đêm ở `systems/NightEnemies.js`, mốc ngày trong bảng `SKILLS` ở `data/enemies.js`; dùng cho cả ban đêm và thành phố):
  - Dây leo bò: ngày 2 quất roi (tầm 36px, 50% ST, hồi ~2.6s); ngày 6 quất hai roi, roi sau làm chậm 0.7s.
  - Rễ ngầm: ngày 3 gai đất; ngày 8 thêm gai thứ hai ở chỗ người chơi vừa tới.
  - Gốc cây khổng lồ: ngày 4 đập đất (báo trước ~0.7s, 38 ST công trình × hệ số ngày, trúng người trong vòng đỏ); ngày 7 ném khúc gỗ vào công trình (26 ST). Cắn thường giảm 20 → 14/giây. Sát thương công trình ở `SIEGE`.
  - Hoa nhả độc: ngày 5 cứ hai phát có một chùm ba bào tử.
  - Trăng rằm: hồi chiêu nhanh hơn 25%. Quái lên bậc cao đổi màu (texture có số 2 ở cuối). Ngày mở kỹ năng có dòng "Tiến hóa!" ở màn chuẩn bị và đầu đêm.
- **Đồng đội** (`systems/Team.js`, `systems/NightTeam.js`, `ui/TeamPanel.js`; lưu ở `s.mates`):
  - Bác Tư (thợ xây, Khu xưởng): nói chuyện → hạ bầy cây vây quanh → mời. Đêm đứng sau rào, đánh búa, sửa rào/cửa (1 gỗ = 80 độ bền), dựng lại đoạn đổ (2 gỗ hoặc 2 sắt), yếu thì lui vào nhà.
  - Cô Lan (y tá, Khu chợ): cần 2 nước + 1 thuốc → mời. Đêm hồi máu người yếu nhất, dùng thuốc đỡ người gục, 1 lần/đêm cứu người chơi khi ngã (tốn 1 thuốc).
  - Mỗi người ăn 1 đồ hộp/sáng (thiếu thì -15 máu), sáng góp 2 gỗ / 1 băng gạc, lên cấp sau mỗi đêm (tối đa 5).
  - Chỉ dẫn: radio ở màn nhà ngày 2 và 3, lời người tị nạn, dấu cam trên bản đồ nhỏ.
- **Hàng rào** (`s.fences`): 3 đoạn ở x=200, cọc gỗ 240 / rào thép 540 độ bền (`FENCE_MAX`), quái cắn chỉ ăn 40% (`FENCE_GNAW`), gai thép đâm lại 14 ST mỗi 1.5s (`STEEL_THORN`), dựng ở nút "ĐỒNG ĐỘI & RÀO". Rễ ngầm mọc phía trong thì vượt qua rào.
- **Đo bằng bot** (ngắm lệch, không né đòn báo trước; chỉ vài lượt nên là số tham khảo):
  - Đêm 10, đồ đầy đủ: không đội thua 2/2 (nhà sập giây 109 và 130); có đội cấp 4 + rào thép thắng 2/2.
  - Đêm 10, đồ vừa phải: không đội thua ở giây 85 và 87; có đội + rào gỗ giây 99; có đội + rào thép giây 117 (vẫn thua).
  - Đêm 2, đồ khởi đầu: thắng 6/6; chiêu quất roi làm mất thêm trung bình khoảng 13 máu.
- Bản trước vòng 7: `.backup-before-pixelfx/src-before-team`.

## Vòng 8 — Cân bằng vật phẩm, đói/khát/ốm, đèn pha, thợ xây (18/12/2026)
- **Loot** (`data/items.js`), trung bình mỗi 18 chỗ lục, trước → sau: sắt 3.1 → 9, đồ hộp 3.6 → 5, nước 3.2 → 5, thuốc 3.0 → 3.4, băng gạc 5.2 → 1.9, đinh 7.9 → 3, gỗ và pin giữ nguyên.
  - Đạn chỉ rơi/bán khi đã có súng (`AMMO_GUN`, `needs` ở `data/shop.js`). Súng nhặt được kèm 10 viên (súng lục) hoặc 4 viên (shotgun).
  - Trạm tiếp tế bán 3 lượt tấm thép; siêu thị 4 đồ hộp, 4 nước mỗi ngày. Gốc cây khổng lồ chết rơi 1 gỗ.
  - Bác Tư mỗi sáng góp 3 gỗ + 1 sắt; Cô Lan luân phiên 1 thuốc (ngày lẻ) / 1 băng gạc (ngày chẵn).
- **Thể trạng** (`systems/Condition.js`): đói/khát giảm hiệu quả và tốc độ, mỗi thứ chỉ -8 máu (trước là -20/-25). Ốm thêm giảm sát thương và ho.
- **Đèn pha** (`systems/NightLamps.js`, `s.house.flood`, `s.house.floodOff`): 2 linh kiện + 4 đinh mỗi đèn.
- **Nhịp đêm** (`NightEnemies.idle`, `spawnTime`): sân trống quá 2 giây thì tua nhanh x15 tới con kế tiếp; đêm 1–3 quái ra trong khoảng ngắn hơn. Đo bằng bot: đêm 1 từ ~98s (trống ~45s) còn ~30–50s (trống ~7–10s); đêm 2 từ 108s còn 75s; đêm 3 từ 127s còn 83s.
- **Thợ xây** (`NightTeam.pickPrey/chase`): 1 gỗ = 120 độ bền (trước 80); hết gỗ dùng 3 đinh = 45; rảnh hoặc hết vật liệu thì đi đánh quái (không vượt rào còn đứng, không lao vào Mẹ Cây).
- **Y tá**: ném băng tới tận hàng rào, ngoài hiên hồi 60%.
- Chưa chơi thử trọn ván 10 ngày với số liệu mới. Bản trước vòng 8: `.backup-before-pixelfx/src-before-vong8`.

## Vòng 9 — Dọn màn chạng vạng, popup, chỗ tiêu vàng (18/12/2026)
- **Màn Chuẩn bị đêm**: kho và chi phí hiện bằng biểu tượng + số; mỗi thẻ chỉ còn máu, một lựa chọn, hai nút chữa; mô tả chi tiết chuyển vào chú thích khi rê chuột (`hoverTip`, `costButton` ở `ui/Popup.js`).
- **Popup** (`openNotice`): tin buổi tối (boss, trăng rằm, tiến hóa, đồ mang về, đoàn xe ngày mai) tự hiện khi vào màn, mở lại bằng nút "Thông báo".
- **Trạm tiếp tế**: popup buổi sáng ngày có đoàn xe; băng rôn khi ra phố và khi vào Đại lộ (sự kiện `banner` của HUD, `convoyNotice` ở `Schedule.js`); bỏ dòng chữ trong khung bản đồ, thay bằng viền xanh quanh ô Tiếp tế.
- **Radio** (`systems/Radio.js`, `ui/RadioPanel.js`, `systems/NightGuards.js`; lưu ở `s.guards`, `s.house.wall`). Thu nhập ước tính cả ván ~3.100 vàng (đêm 8 ~440); mua hết mọi thứ hằng ngày ở ngày 8 tốn ~520, chưa kể tường 120/220/350. Trước đây độ bền nhà không có cách nào hồi lại.
- Chưa chơi trọn ván để kiểm tra giá. Bản trước vòng 9: `.backup-before-pixelfx/src-before-vong9`.
- Sửa sau góp ý: lính gác đứng ngoài mặt tiền, có máu (80 + 10×ngày), gục thì rút vào nhà; bảng radio ghi rõ mỗi loại thả dù 1 lần/ngày.
- Còi báo động xe giờ có tiếng (`Sfx.carAlarm`, gọi trong `CityScene.loot`); bảng chi tiết vợ/con/chó ở màn Nhà xếp dòng theo chiều cao thật nên không còn đè chữ (`HomeScene.showFamTip`).
- Con cấp 5: bỏ "Can đảm" (đỡ mẹ dậy), thay bằng **Pháo tự chế** (`CRACKER` ở `Family.js`, `NightFamily.updateCracker`): mỗi 20s ném vào cụm quái đông nhất trong tầm 230px, 35 ST vùng 40px, choáng 0.8s (trừ boss); không ném khi trốn hoặc khi chỉ có một quái nhỏ. Chưa cân bằng qua ván thật.
- **Balo**: ban đầu 20 (trước 15), Balo lớn +4 (trước +6), tối đa 34; tính bằng `bagCapOf` ở `GameState.js`, save cũ tự cập nhật khi tải. Mô phỏng 12 chỗ lục/ngày: balo 20 vẫn đầy ~86% số ngày.
- **Súng nước** thay Ném bóng nước (`WATER`, `waterPush` ở `Family.js`; `NightFamily.squirt`): tia 210px xuyên hàng quái, mỗi 2.2s, 3–7 ST, đẩy lùi 25–37px (quái nặng một nửa, boss miễn nhiễm), ngắt quất roi/đập đất/ném gỗ (`interruptCast` ở `Skills.js`), quái ướt 3s không bắt lửa. Không còn làm chậm. Chưa cân bằng qua ván thật.
- Mẹo test: Phaser tween chạy theo giờ thật, nên gọi `game.step()` dồn dập thì timer chạy mà tween đứng yên.
- **Trốn kỹ** (`NightFamily.standFirm/canStand`, `gritHeal` ở `Family.js`): bạn và vợ mỗi người 1 lần/đêm gượng dậy khi hết máu (30% máu, +5%/cấp con), đẩy bật quái trong 45px, bạn miễn thương 2s; con cấp 5 thì tính cả Bác Tư, Cô Lan. Xảy ra trước lượt cứu của y tá nên không tốn thuốc. Hồi máu gồm cả đồng đội, gấp đôi khi dưới 40% máu; KN con 0.3/nhịp hồi (trước 0.4), +5 mỗi lần gượng dậy. Giữ nguyên -15% sát thương. Chưa cân bằng qua ván thật.
- **Bỏ mức giảm 15% sát thương của "Trốn kỹ"** (theo ý người chơi): gỡ khỏi mọi nhân vật và dòng mô tả. Giữ gượng dậy, hồi máu, con không bị thương. Các ghi chú cũ nói "-15% sát thương" không còn đúng.

## Vòng 10 — Chơi thử trọn ván, sửa lỗi trải nghiệm (19/12/2026)
- **HUD** chỉ vẽ lại chữ khi nội dung đổi (`setTxt` ở `ui/Panel.js`). Trước đây vẽ lại 14–21 ô chữ mỗi khung: 1.7–5.9 ms/khung trên Intel UHD.
- **Lưu lúc chạng vạng** (`s.phase`, `GS.resumeScene`): về tới nhà là lưu, tải lại thì vào màn Chuẩn bị đêm. Trước đây tải lại thì về buổi sáng và đi lục đồ thêm cả ngày. Không còn lưu giữa ngày khi mời đồng đội (làm mất đồ trong balo).
- **Tạm dừng** (`scenes/PauseScene.js`): Esc/P; `freezeClock` giữ đồng hồ của màn chơi đứng yên khi tạm dừng, mở cửa hàng hay balo.
- **Bỏ bớt đồ** (`scenes/BagScene.js`): phím X ở thành phố.
- Menu hỏi lại trước khi xóa ván cũ; Esc bỏ qua cốt truyện; bảng kỹ năng tự mở mỗi sáng (trước chỉ mở một lần mỗi phiên); vũ khí vừa có thì cầm luôn, vợ đang dùng chảo thì tự lấy súng cao su.
- **Đo bằng bot** (8 ván trọn vẹn, số liệu cân bằng không đổi; bot không mua đinh, không cứu Bác Tư, không dùng trốn kỹ/súng nước): 0 thắng, thua ở ngày 5 (2), 7 (5), 8 (1). Balo đầy sau trung bình 24s (ngày 1) tới ~70s (ngày 5+) trên 180s. Đồ trung bình trước đêm 7: gỗ 52, sắt 31, đinh 0.2, linh kiện 0.6.
- Cân bằng chỉnh ở vòng 11. Bản trước vòng 10: `.backup-before-pixelfx/src-before-vong10`.

## Vòng 11 — Chỉnh cân bằng (19/12/2026)
- **Máu quái** +14%/đêm (trước +20%, `dayScale` ở `data/enemies.js`); áp dụng cả cho quái ban ngày. Sát thương +10%/đêm giữ nguyên.
- **Đinh** rơi ra gấp khoảng 2 lần (`LOOT_TABLES` ở `data/items.js`: trash, cabinet, hardware, pallet).
- **Mẹ Cây đêm 5**: máu 800 (trước 1000), chùm bào tử mỗi 4.5s (trước 3.5s). Đêm 10 giữ nguyên 1800 máu, 3.5s.
- **Không** giới hạn độ bền nhà mất mỗi đêm: làm việc thủ nhà mất ý nghĩa; đã có tường gia cố (-15%/cấp) và thợ sửa (+25%).
- **Đo bằng bot** (24 ván trước, 24 ván sau, cùng bot): thắng 0 → 4; tới được đêm 10: 2 → 13; thua ở đêm 5: 12 → 5; thua ở đêm 10: 2 → 9. Bot ngắm lệch, không né đòn nên chỉ dùng để so sánh hai bản.
- Còn lại: gỗ vẫn dư nhiều (trung bình hơn 50 từ ngày 7); sắt thành thứ thiếu ở các ngày đầu.
- Bản trước vòng 11: `.backup-before-pixelfx/src-before-vong11`.

## Vòng 12 — Sửa theo góp ý sau khi người chơi thắng ván (19/12/2026)
- **Bào tử** (`NightEnemies.sporeHits`): một luật chung, vỡ ở vật đầu tiên chạm phải: đoạn rào còn đứng → người/Mực/Bác Tư/lính gác → mặt tiền nhà. Lỗ thủ còn rào thì rào đỡ, rào vỡ thì lọt vào trong trúng vợ hoặc nhà; trúng tường thì không hại gì. Trước đây hai tia bên của chùm ba không có đích nên bay xuyên, và va chạm chỉ tính ở bàn chân (`sporeTouches` nay tính cả người, dùng cả ở thành phố).
- **Tường gia cố**: giảm hư hại cho cả rào ở 3 lỗ thủ (trước chỉ giảm khi rào đã vỡ), thấy được trên mặt tiền (`wall_1..3`), ghi cấp ở màn chuẩn bị, sáng ra báo đã đỡ bao nhiêu.
- **Thả dù**: gọi buổi sáng thì thùng rơi ở Phố nhà mình (`s.drops`, `CityScene.setupDrop/takeDrop`), hàng về thẳng kho; gọi lúc chạng vạng thì vào kho ngay, có cảnh thùng rơi.
- **HUD ban ngày**: đủ 13 vật phẩm, số trong balo (trắng) / ở nhà (vàng). Bảng balo ghi thêm số ở nhà và nhu cầu ăn uống mỗi sáng.
- **Cất đồ** (`CityScene.stash`): phím F ở cổng nhà, tốn 30 phút, đi tiếp được.
- **Vợ**: +14 KN mỗi đêm (trước 5), nửa KN khi bắn trúng mà người khác hạ; tầm súng cao su 205, súng lục 270. Hết đạn thì tự đổi sang súng cao su, không có thì ném chảo (trước luôn ném chảo mà hình vẫn cầm súng).
- **Lính gác**: súng trường bắn loạt 3 viên, chớp nòng, vệt đạn, giật súng; DPS cao hơn ~4%.
- **Độ khó** (`dayScale`): máu 1+0.16n+0.012n², sát thương 1+0.1n+0.005n² (n = ngày-1); Mẹ Cây đêm 10: 2400 máu.
- **Bot** (21 ván xong, không dùng cất đồ): 0 thắng, 6 ván thua ở đêm 10, 6 ván thua ở đêm 5. Chưa có người chơi thử bản này.
- Bản trước vòng 12: `.backup-before-pixelfx/src-before-vong12`.

## Vòng 13 — Bật/tắt bảng vật phẩm, thời gian chờ hồi máu và sửa (19/12/2026)
- Người chơi đã thắng ván Vòng 12, vẫn thấy dễ: đứng chịu đòn rồi bấm hồi máu liên tục là đủ.
- **Thời gian chờ** (`src/systems/Cooldown.js`, chỉ nhân vật chính): băng gạc 8s, thuốc 15s (chung đồng hồ `heal`), sửa rào 3s (trước 0,5s). Giữ nguyên khi sang khu khác, đứng yên khi tạm dừng, xóa khi bắt đầu ngày/đêm. HUD hiện số giây, bấm sớm thì báo "Chờ Ns" và không mất đồ.
- **Phím V** ban ngày: bật/tắt bảng 13 vật phẩm (registry `itemsHidden`).
- Mô tả gia cố tường đổi sang con số cụ thể (quái đánh 100 vào cửa thì mất 85/70/55).
- **Chưa làm, chờ bàn**: 3 mức Dễ/Thường/Khó. Ý người chơi: bản hiện tại là Dễ; mức cao hơn thì cất đồ tốn hơn 30 phút, ít tài nguyên hơn, giá mua cao hơn.
- Bản trước vòng 13: `.backup-before-pixelfx/src-before-vong13`.

## Vòng 14 — Ba mức độ khó (đợt 1) (19/12/2026)
- **Mức độ** (`src/data/difficulty.js`, lưu ở `s.diff`, save cũ là Dễ), chọn ở menu khi bắt đầu ván mới, hiện ở nhà, màn tạm dừng, màn kết thúc. Dễ/Thường/Khó: máu quái 100/120/140%, sát thương 100/120/145%, đồ lục được 100/90/80% (không tính vàng), chỗ đã lục có đồ lại 30/25/20%, giá mua và Radio 100/110/125%, cất đồ 30/45/60 phút.
- **Vũ khí** tối đa 3/5/7 cấp. Từ cấp 4 mỗi cấp +12% sát thương gốc, không tăng tốc độ đánh (công thức cũ cho tốc độ âm ở cấp 10). Giá cấp 4–7 ở `UPGRADE_COST`.
- **Vợ** hưởng 50% phần sát thương nâng cấp súng của chồng ở Thường/Khó; mức Dễ giữ như cũ.
- **Hồi máu**: băng gạc 3s, thuốc 6s, đồng hồ riêng (người chơi chọn), giống nhau ở mọi mức. Sơ cứu cộng +10 cho băng gạc (trước +20), thuốc vẫn +20.
- **Bot** (không né đòn, không cất đồ giữa ngày, rải nâng cấp cho mọi vũ khí), ngày thua trung bình: Dễ 6,6 (5 ván), Thường 5,1 (9 ván), Khó 5,1 (9 ván). 0 thắng. Chưa phân biệt được Thường với Khó. Linh kiện gần như luôn cạn trong khi sắt còn dư, nên linh kiện là thứ giới hạn cấp vũ khí.
- **Đợt 2, chưa làm**: chế độ sinh tồn không giới hạn ngày, mốc chỉ số đặc biệt cho từng vũ khí (đề xuất 5/10/15/20/30), công thức quái riêng, đoàn tiếp tế/trăng rằm/boss lặp theo chu kỳ.
- Bản trước vòng 14: `.backup-before-pixelfx/src-before-vong14`.

## Vòng 15 — Tỉ lệ vật phẩm theo mức độ (20/12/2026)
- Người chơi báo thiếu linh kiện từ trước khi có 3 mức. Nâng 1 vũ khí tối đa cần 4/11/22 linh kiện (Dễ/Thường/Khó).
- **Bảng rơi gốc** (`LOOT_TABLES`): thêm linh kiện ở tủ công an và thùng hàng, tăng ở xe và thùng phòng thí nghiệm, kệ vật liệu; tăng đạn shotgun; tủ lạnh và kệ hàng nghiêng về đồ hộp hơn nước.
- **`odds`** trong `difficulty.js`: hệ số trọng số từng món theo mức. Khó/Thường nhiều linh kiện, sắt, đạn, đồ hộp, xăng hơn; ít thuốc hơn. Linh kiện không bị trừ theo tỉ lệ "đồ lục được" 90/80%.
- **Bot đo trong game** (giữ bất tử để đi hết 10 ngày, không mua linh kiện), linh kiện lục được: Dễ 26–37 (4 ván, dư 10–17), Thường 30 và 52 (dư 1), Khó 35 và 37 (dư 0). Trước khi sửa: Dễ 18, Thường 11 (1 ván mỗi mức, mới tới đêm 9). Vũ khí cuối ván: Dễ 4–5 món cấp 3; Thường 4–5 món, hầu hết cấp 5; Khó 1 món cấp 7 + 1 món cấp 5–6.
- Muốn chỉnh linh kiện: sửa `odds.parts` (1.5 / 2.1 / 2.6).
- Bản trước vòng 15: `.backup-before-pixelfx/src-before-vong15`.

## Vòng 16 — Gọn màn chọn mức độ (20/12/2026)
- Thẻ mức độ chỉ còn tên, một câu mô tả và nút chơi. Các con số chuyển vào nút "i" ở góc thẻ, rê chuột mới hiện (`MenuScene.diffInfo`).
- Bản trước vòng 16: `.backup-before-pixelfx/src-before-vong16`.

## Vòng 17 — Đổi tên thành The Last Hedge (20/12/2026)
- Người chơi chốt tên tiếng Anh **The Last Hedge**; "10 Đêm Xanh" còn là dòng phụ ở màn hình chính. Tìm trên web (20/12/2026) chưa thấy game nào trùng tên, chưa tra nhãn hiệu.
- Đổi ở màn hình chính, tiêu đề tab, README, `package.json`. Giữ `SAVE_KEY` cũ để không mất ván lưu, giữ tên thư mục `GameForFun`.

## Vòng 18 — Chế độ Sinh tồn (19/12/2026)
- **Tham khảo** (chỉ học ý tưởng, không chép code):
  - Đợt quái vô hạn: [Mindustry](https://github.com/Anuken/Mindustry) `SpawnGroup`/`Waves` (số quái tăng tuyến tính có trần, độ trâu tăng riêng, boss theo chu kỳ; GPL-3), [chokepoint](https://github.com/vectorviolet/chokepoint) `wave_manager.py` (giữ đợt cuối rồi cộng dần; MIT), [poke-survivors](https://github.com/giovanneluna/poke-survivors) `SpawnSystem.ts` (trần quái cùng lúc; MIT).
  - Hiệu ứng vũ khí: [Shattered Pixel Dungeon](https://github.com/00-Evan/shattered-pixel-dungeon) (móc `proc` khi trúng đòn; GPL-3), poke-survivors (tiến hóa thành vũ khí khác), [VampireSurvivorsClone](https://github.com/matthiasbroske/VampireSurvivorsClone) (chỉ cộng chỉ số; MIT). Chọn: bảng chỉ số + móc khi vung/trúng/chết.
- **Chế độ** là mục `survival` trong `DIFFS` với `endless: true`; hỏi bằng `isEndless()`. Kỷ lục ở `systems/Records.js`, khóa lưu riêng. Thua vẫn được "Thử lại đêm nay", số lần thử lại hiện ở màn kết thúc.
- **Mốc vũ khí** 5/10/15/25/40 theo số người chơi đưa. Dễ/Thường/Khó luôn tier 0, kể cả khi vũ khí cấp 5–7.
- Sau đêm 10, bẫy và đồng đội (trừ vợ, vốn theo cấp súng) mạnh lên theo máu quái (`lateMul`). Giá Radio sau ngày 10 chỉ tăng 3%/ngày.
- **Đã thử trong game**: hầu hết mốc của 7 vũ khí (chưa đo riêng mức đẩy lùi của ống thép, gậy, shotgun và choáng của gậy), đêm 40 (tối đa 45 quái), lịch 40 ngày, bình minh sau đêm 10, thua, thử lại, mức Thường vẫn thắng ở đêm 10. **Chưa thử**: chơi trọn một ván dài, nên độ cân bằng sau đêm 10 mới là tính trên công thức.

## Vòng 19 — Sinh tồn, Đợt 1: nâng cấp dài hạn (20/12/2026)
- **Nhánh**: làm ở `feature/sinh-ton`, xong mới merge vào `develop`.
- **Định hướng**: giữ vô hạn; 30/60/90 là chặng trong cùng một ván, không phải chế độ riêng.
- **Bản lĩnh** thay cho 60 vàng khi hết kỹ năng, tăng theo căn bậc hai. Kinh nghiệm mỗi cấp ngừng tăng từ cấp 26 (chỉ Sinh tồn). **Chuyên môn** ở cấp 8/16/24, lưu ở `s.specs`.
- **Lõi cây** lưu ở `s.cores` và `weapons[id].core = { id, r }`. Hút Máu có trần hồi theo giây để vũ khí bắn nhanh không bất tử; sét không kích hoạt lõi lần nữa.
- **Chặng**: `STAGE_DAYS = 30`, thưởng 2 lõi, 200 + 100 × số chặng vàng, đồ và hồi đầy cả nhà.
- **Đã thử**: các bảng chọn, gắn và đổi lõi, 4 lõi đo trong màn đêm, hệ số Bản lĩnh và chuyên môn, boss đêm 30, thưởng chặng sang ngày 31, Độc ở thành phố, mức Thường không đổi. **Chưa thử**: chơi trọn ván dài nên độ cân bằng chưa được kiểm chứng.
- **Lưu ý khi thử**: khung trình duyệt của app đang ẩn thì game không chạy khung hình nào; đẩy bằng `__game.step(time, delta)`.
- **Đợt sau**: 2) quái mới (Nấm nổ, Hạt dù, Hoa mẹ, tinh nhuệ); 3) boss luân phiên và boss riêng của chặng; 4) khu mới và xe đạp.

## Vòng 20 — Sinh tồn, Đợt 2: quái mới (20/12/2026)
- **Tham khảo** (chỉ học ý tưởng, không chép code; cả hai là GPL-3): [Mindustry](https://github.com/Anuken/Mindustry) `SuicideAI` (bị công trình chắn thì nổ tại chỗ), `RepairFieldAbility` (chỉ hồi khi có con bị thương, giới hạn số con), `FlyingAI` (bỏ qua vật cản mặt đất); [Shattered Pixel Dungeon](https://github.com/00-Evan/shattered-pixel-dungeon) `ChampionEnemy` (giữ nguyên quái, gắn thêm bộ hệ số và hào quang).
- **Nấm nổ** (ngày 12): châm ngòi 0,75 giây, ngắt được bằng choáng hoặc súng nước. Bị hạ trước thì nổ nửa sức, vẫn làm quái bên cạnh dính. Không cắn (`noBite`).
- **Hạt dù** (ngày 16): `e.flying` bỏ qua rào, bẫy và va chạm với quái khác; qua rào 30px thì đáp xuống.
- **Hoa mẹ** (ngày 20): đứng ở x = 280, mỗi 3 giây hồi 10% máu cho tối đa 5 con trong 90px, trừ MẸ CÂY. Còn một mình thì tự tiến lên.
- **Tinh nhuệ** (ngày 25): tỉ lệ 8% tăng dần tới 25%. `e.taken` là phần sát thương phải nhận, đòn kết liễu của rìu đã tính tới nó.
- **Đã thử**: từng loài và từng loại tinh nhuệ đo trong màn đêm, trọn đêm 26 với người chơi bất tử, tỉ lệ các loài đêm 10–40 (đêm 10 không có quái mới). **Chưa thử**: người chơi thật đánh các đêm này, nên độ khó chưa được kiểm chứng.

## Vòng 21 — Sinh tồn, Đợt 3: boss (20/12/2026)
- **Tham khảo** (chỉ học ý tưởng, không chép code): [overdue](https://github.com/Leonhart999/overdue) `docs/BOSS_API.md` (bảng khai báo, ngưỡng máu, giai đoạn sau phải có chiêu mới, vùng báo không nhỏ hơn vùng trúng; MIT), [Shattered Pixel Dungeon](https://github.com/00-Evan/shattered-pixel-dungeon) `Tengu`, `DwarfKing` (đổi chỗ và đổi giai đoạn theo máu; GPL-3), [poke-survivors](https://github.com/giovanneluna/poke-survivors) (danh sách chiêu có hồi chiêu riêng; MIT).
- **Bosses.js**: mỗi boss là một mục trong `BRAINS` gồm `phases`, `move`, `moves`. Thêm boss: một dòng trong `ENEMIES` (boss: true, tip), một mục trong `BRAINS`, một ảnh trong `src/art/bosses`, một chỗ trong `bossFor`. MẸ CÂY cũng chạy qua đây, số liệu giữ nguyên.
- **Đã cân lại khi đo**: Rễ Chúa gặm nhà chậm hơn; cầu nấm chỉ nhắm rào và lỗ thủ còn đứng, vỡ hết thì rơi ra sân. Bỏ mặc hoàn toàn (ván gỗ, rào gỗ) thì Cổ Thụ phá sập nhà sau khoảng 72 giây kể từ lúc xuất hiện, Rễ Chúa khoảng 51 giây.
- **Sát thương về sau** (người chơi yêu cầu): trước đây đòn mạnh của boss ở đêm 90 mất khoảng 209 máu, trong khi máu tối đa thường chỉ 205. Nay sau đêm 30 sát thương quái tăng chậm còn 1/4 (đêm 60: 108, đêm 90: 123) và mỗi đòn không quá 60% máu tối đa của bạn. Chỉ ở Sinh tồn; áp dụng cả lên nhà, rào và đồng đội (riêng trần 60% chỉ cho bạn). Áo giáp cho bạn: để sau. Luật chọn Bản lĩnh và chuyên môn giữ nguyên.
- **Đã thử**: sáu boss trong màn đêm (di chuyển, chiêu, đổi giai đoạn), thưởng khi hạ, thông báo, mức Thường đêm 10. **Chưa thử**: người chơi thật đánh boss.
- **Còn lại**: Đợt 4) khu mới và xe đạp.

## Vòng 22 — Cân bằng lõi, Bản lĩnh, chuyên môn (20/12/2026)
- **Cách đo**: người chơi tự động, đêm 40, vũ khí cấp 15; bù nhìn đứng yên (sát thương, máu hút) và đợt 30–45 quái (12 lượt mỗi loại). Người chơi tự động không biết né, số đo cả đợt dao động nhiều.
- **Đã chỉnh, chỉ ở Sinh tồn**: Lõi Hút Máu tối đa 1–3 máu/giây (trước 2–6); Lõi Băng chậm 21–41% (trước 26–50%), cận chiến thì lan 45px và làm quái đánh yếu đi 5% mỗi bậc; Nhanh tay 8% (4%); Tay thợ 20% (12%); Xạ thủ +25% (20%); Sói đơn độc +35% (20%); Kỹ sư bẫy +100%, chờ sửa 1,5 giây (+50%, 2 giây); Shotgun +30% từ cấp 5; Súng cao su cấp 40 còn 15% đá nổ (30%).
- **Plant.dmgMul** nay là getter, vì Lõi Băng giảm sức đánh tạm thời. Quái đã bị xóa vẫn có thể còn khúc gỗ đang bay nên phải chịu được `scene` rỗng.
- **Kỹ sư và Tay thợ** (lần chỉnh hai, vì nhân đôi sát thương bẫy gần như không có tác dụng): Kỹ sư đặt được gấp đôi số bẫy (12 gai, 6 gas), mỗi lần sửa hồi thêm 50%; Tay thợ giảm hư hại rào, cửa và nhà (`sturdyMul`: cấp 1 7%, cấp 9 19%). Đo với đợt 60 quái có sửa rào: bẫy của Kỹ sư gây khoảng 52 nghìn sát thương, so với 34-38 nghìn khi không chọn.

## Vòng 23 — Hình mới cho sáu boss (20/12/2026)
- **Hình**: PNG trong `src/art/bosses`, tên file là tên texture, `BootScene` tự nạp. Thu nhỏ từ ảnh mẫu người chơi chọn (Mẹ Cây 1, Cổ Thụ 1, Rễ Chúa 2, Nấm Chúa 3, Bão Hoa 2, Cội Nguồn đủ 3 giai đoạn), ít màu và có viền đen. Hình nhìn sang phải, code tự lật.
- **Người chơi đã chốt bản này**. Đã thử và bị loại: bản nhiều chi tiết (lệch với quái nhỏ) và bản vẽ lại cả boss lẫn quái nhỏ bằng mảng khối (xấu hơn). Quái nhỏ giữ hình cũ.
- **Cội Nguồn phase 3** (`e_origin3`): bản thu nhỏ từ ảnh mẫu bị rối quanh mắt, nên người chơi chọn bản ghép: cánh hoa của phase 2, mắt to hơn, nền tím phẳng và xúc tu bao quanh.
- **Đổi giai đoạn**: `updateBoss` tự đổi sang `<tex>2`, `<tex>3` nếu có. Các hình của cùng một boss phải cùng cỡ khung để vùng trúng đòn không lệch.
- **Bão Hoa**: dải gió và hạt bồ công anh bay vòng (`wind` trong Bosses.js), lúc hút người chơi thì gió rộng và nhanh hơn.
- **Không đổi**: bán kính trúng đòn (`r`), máu và chiêu.

## Vòng 24 — Hạ nhiệt đêm 10 và đêm trăng rằm ở mức Thường, Khó (21/12/2026)
- **Nhánh**: `feature/can-bang-thuong-kho`, tách từ `feature/can-bang-kho`.
- **Đêm 10** (`finale` trong `difficulty.js`): Thường và Khó còn 64 quái (trước 74); máu Mẹ Cây giảm 10% ở Thường, 20% ở Khó. Dễ giữ 74 quái, Sinh tồn giữ 82.
- **Trăng rằm** (`moon` trong `difficulty.js`, `moonMul` trong `Plant.js`): phần máu, sát thương và tốc độ cộng thêm chỉ còn 50% ở Thường, 35% ở Khó. Vàng thưởng và cú lao vồ giữ nguyên. Dễ và Sinh tồn không đổi.
- **Cách đo**: người chơi tự động, đêm chạy bằng code thật, ban ngày là mô hình. Bản cũ khoảng 60 ván mỗi ô, bản mới 40 ván. Tỉ lệ thắng ngay lần đầu, cũ → mới:

  | Mức, tay chơi | Đêm 8 | Đêm 10 |
  |---|---|---|
  | Thường, giỏi | 82% → 98% | 93% → 100% |
  | Thường, trung bình | 73% → 93% | 25% → 78% |
  | Khó, giỏi | 78% → 83% | 38% → 70% |
  | Khó, trung bình | 30% → 73% | 0% → 5% |

- **Đã thử trong game**: số quái và máu boss đêm 10, hệ số trăng rằm ở cả bốn mức. **Chưa thử**: người chơi thật. Người chơi tự động thường dư gỗ và thuốc hơn, nên người thật có thể thấy khó hơn.
- **Còn lại**: người trung bình ở mức Khó vẫn gần như thua đêm 10 ở lần đầu.

## Vòng 25 — Sinh tồn: khó dần về sau, có chỗ dùng đồ dư (21/12/2026)
- **Nhánh**: `feature/sinh-ton`. Trước đó súng cao su đạt cấp 40 ở đêm 15–20, 16/16 ván của người chơi tự động trung bình tới đêm 60, dư hơn 42 nghìn vàng và 2 nghìn nhựa.
- **Máu quái và boss** (`HARDEN` trong `enemies.js`): từ đêm 16 nhân thêm 2% mỗi đêm (đêm 30: ×1,3; đêm 60: ×1,9). Bẫy, đồng đội và lính gác tự mạnh theo qua `lateMul`. Sát thương quái giữ nguyên.
- **Giá nâng vũ khí** (`endlessCost`): nhựa là cấp² / 30 (cấp 20: 13, cấp 40: 53), trước là cấp / 4. Cấp 40 nay tới khoảng đêm 35–37.
- **Ép lõi** (`forgePrice`, `forgeCore` trong `Cores.js`; nút trong bảng Lõi cây): lần đầu 2000 vàng + 30 nhựa, mỗi lần sau thêm 1000 vàng và 10 nhựa. Số lần đã ép lưu ở `s.coresMade`.
- **Tham khảo**: [Mindustry](https://github.com/Anuken/Mindustry) `SpawnGroup.getShield` (từ một đợt mốc, giáp quái cộng đều theo số đợt; chỉ học ý tưởng, GPL-3).
- **Đo bằng người chơi tự động** (đêm chạy bằng code thật, ban ngày là mô hình): trung bình 7 ván, thua lần đầu ở đêm 13–44 (giữa: 27), phần lớn kẹt hẳn quanh đêm 48–50; giỏi 3 ván, tới đêm 60, thua lần đầu ở đêm 53 và 58. Đã thử 3% (người trung bình kẹt sớm hơn, có ván từ đêm 25), 5% và 8% (quá gắt).
- **Đã thử trong game**: ép và gắn lõi, giá tăng dần, máu quái các đêm 10, 15, 16, 30 (lúc thử là 3%). **Chưa thử**: người chơi thật. Sau khi vũ khí đạt cấp 40 vàng vẫn còn dư.

## Vòng 26 — Sinh tồn: gia đình, đồng đội trụ được về sau (21/12/2026)
- **Nhánh**: `feature/dong-doi-sinh-ton`, tách từ `feature/can-bang-thuong-kho`.
- **Vì sao**: sau đêm 10 sát thương của họ tăng theo quái, nhưng máu, lượng sửa và lượng hồi đứng yên từ cấp 5.
- **Luật mới** (`CARE`, `careMul` trong `enemies.js`): máu tối đa của vợ, con, Mực, bác Tư, cô Lan; lượng sửa của con và bác Tư; lượng hồi của cô Lan, của con khi trốn kỹ và lúc bác Tư nghỉ đều tăng bằng 60% mức tăng sát thương quái (đêm 30: ×1,42; đêm 60: ×1,57). Tới đêm 10 luôn là 1 nên Dễ, Thường, Khó không đổi. Băng gạc, thuốc và lính gác giữ nguyên.
- **Đồng đội**: máu tối đa nay tính lại từ cấp và ngày (`refreshMates`), save cũ tự đúng khi vào màn Nhà. Người đang gục không được cộng máu khi máu tối đa tăng.
- **Tham khảo**: [Shattered Pixel Dungeon](https://github.com/00-Evan/shattered-pixel-dungeon) `DriedRose.updateRose` (tính lại máu đồng minh từ cấp mỗi lần, không cộng dồn; chỉ học ý tưởng, GPL-3).
- **Đo bằng người chơi tự động trung bình, 50 đêm** (trước 7 ván, sau 6 ván), số người gục mỗi đêm: đêm 21–30 0,53 → 0,42; đêm 31–40 0,79 → 0,77; đêm 41–50 0,70 → 0,82 (thắng lần đầu 70% → 80%). Chênh lệch nhỏ, ít ván nên **chưa chứng minh được là họ ít gục hơn**; chắc chắn là game không dễ đi hẳn. Thử 100% (4 ván) cũng không khác rõ.
- **Đã thử trong game**: máu, sửa, hồi ở đêm 10, 11, 30, 60 và một đoạn đêm 30. **Chưa thử**: người chơi thật.

## Vòng 27 — Sinh tồn: có người buôn dạo và vũ khí ngẫu nhiên (21/12/2026)
- **Nhánh**: `feature/buon-dao-sinh-ton`, tách từ `develop`. Người chơi yêu cầu cho giống các mức khác.
- **Người buôn dạo** (`Trader.js`): lịch lặp mỗi 10 ngày theo `CYCLE`, `cycleOf` của `Schedule.js`, mỗi chu kỳ 3 chuyến, luôn tránh ngày đoàn tiếp tế. Mỗi chu kỳ gieo riêng nên ngày, khu và hàng khác nhau. 10 ngày đầu giữ nguyên lịch cũ. Ván Sinh tồn đang chơi dở cũng có.
- **Vũ khí nhặt được**: `randomFinds` nay bật cho mọi ván mới; ván đã lưu từ trước giữ chỗ cố định.
- **Đã thử**: 400 hạt giống × 100 ngày (đủ 3 chuyến mỗi chu kỳ, không trùng đoàn tiếp tế, đủ 3 món); vũ khí đặt đúng khu; trong game ở ngày 22: thông báo, người buôn đứng ở khu, đổi đồ. **Chưa đo**: ảnh hưởng tới độ khó của Sinh tồn.
