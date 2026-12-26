# The Last Hedge

_Tên tiếng Việt: 10 Đêm Xanh_

Game sinh tồn 2D pixel (Phaser 3). Thành phố bị thực vật đột biến xâm chiếm sau thí nghiệm phi pháp. Ban ngày ra phố tìm đồ, ban đêm trang bị cho gia đình và giữ nhà. Sống sót 10 ngày để được trực thăng giải cứu.

## Chạy game
```
npm install
npm run dev
```
Mở http://localhost:5173. Thêm `?debug=1` để bật phím thử nghiệm.

## Điều khiển
- **WASD / mũi tên**: di chuyển · **Chuột**: ngắm, giữ để đánh/bắn
- **E**: lục soát, mua bán, về nhà · **F** (ban đêm): sửa rào chắn, hàng rào (1 gỗ)
- **R**: nạp đạn · **Q**: băng gạc · **Z**: thuốc · **1–7 / lăn chuột**: đổi vũ khí · **M**: tắt tiếng
- **Thời gian chờ** (chỉ nhân vật chính): băng gạc 3 giây, thuốc 6 giây, sửa rào 3 giây, mỗi thứ một đồng hồ riêng; chỉnh ở `src/systems/Cooldown.js`
- **Esc / P**: tạm dừng · **X** (thành phố): mở balo, bỏ bớt đồ · **V**: bật/tắt bảng số lượng vật phẩm · **Tab**: bật/tắt bản đồ · **F** (cổng nhà, ban ngày): cất đồ vào kho rồi đi tiếp, mất 30/45/60 phút tùy mức độ

Debug (`?debug=1`): N kết thúc ngày/đêm · G +100 vàng · H hồi máu · K nhảy tới ngày 10 (Sinh tồn: thêm 10 ngày) · L +5 mọi vật phẩm · T tua giờ (thành phố) · B gọi cây săn mồi (thành phố) / boss (ban đêm) · Y đổi thời tiết đêm (mưa → sương → giông → quang) · U bật/tắt trăng rằm (chơi lại đêm) · J đủ đồng đội + rào thép · O lên 1 cấp và +5 Lõi cây (màn Nhà, Sinh tồn) · X thả 3 loài quái mới (ban đêm) · B ở Sinh tồn: mỗi lần bấm ra boss kế tiếp theo lịch

## Lối chơi
- **Mức độ** Dễ / Thường / Khó, chọn khi bắt đầu ván mới: khác nhau ở máu và sát thương quái, đồ lục được, giá mua, thời gian cất đồ và cấp vũ khí tối đa (3/5/7). Tỉ lệ gặp từng loại vật phẩm cũng khác theo mức (`odds`). Số quái và máu Mẹ Cây của đêm 10 chỉnh riêng cho từng mức (`finale`). Chỉnh ở `src/data/difficulty.js`.
- **Chế độ Sinh tồn** (thẻ riêng ở màn chọn mức độ): không có ngày kết thúc, chơi tới khi thua và lưu kỷ lục số đêm. Ngày 1–10 giống ván thường. Sau đó mỗi đêm thêm 2 quái (tối đa 120, cùng lúc trên sân 45) và máu, sát thương tăng đều; sau đêm 30 sát thương tăng chậm còn 1/4 (`dayScale` trong `src/data/enemies.js`). Từ đêm 16, máu quái và boss nhân thêm 2% mỗi đêm (`HARDEN`, cùng file). Máu tối đa, lượng sửa và lượng hồi của gia đình, đồng đội tăng bằng 60% mức tăng sát thương quái sau đêm 10 (`careMul`, cùng file). Một đòn không lấy quá 60% máu tối đa của bạn (`HIT_CAP` trong `src/systems/Player.js`). Boss tới mỗi 5 đêm, đoàn tiếp tế và trăng rằm lặp mỗi 10 ngày. Vũ khí lên tới cấp 40, từ cấp 6 tốn thêm nhựa cây, mở hiệu ứng đặc biệt ở cấp 5/10/15/25/40 (`TRAITS`, `TRAIT_LEVELS`, `endlessCost` trong `src/data/weapons.js`; cách hoạt động ở `src/systems/WeaponTraits.js`).
- **Ban ngày**: thành phố chia thành 8 khu. Ra khỏi nhà là *Phố nhà mình* (đi trái = về nhà). Đi tới mép đường để sang khu bên cạnh; ngã tư và đầu đường có biển mũi tên ghi tên khu. Khu càng xa càng nguy hiểm (★). Cây săn mồi đi lang thang, đông dần sau 14:00; lục soát, nổ súng, còi xe gây **tiếng động** — đầy thanh là cả bầy kéo tới.
- **Ban đêm**: nhà áp mép trái, lũ cây tràn tới từ bên phải và dàn ra 3 lỗ thủ (cửa sổ trên, cửa chính, cửa sổ dưới). Bạn ra vào nhà qua các lỗ thủ và bắn được từ trong ra. Hạ hết quái của đêm thì trời sáng sớm.
- **Đêm trăng rằm**: 2 đêm mỗi ván (một trong đêm 3–4, một trong đêm 7–8), báo trước ở nhà. Cây quái phát hào quang tím, mắt đỏ, khỏe/nhanh/đau hơn và biết lao tới vồ, nhưng cho nhiều vàng và nhựa hơn (hệ số `MOON` ở `src/systems/Plant.js`). Thường và Khó chỉ nhận một phần sức mạnh cộng thêm này (`moon` trong `src/data/difficulty.js`).
- **Quái tiến hóa**: mỗi loài mở kỹ năng theo ngày — dây leo quất roi (2) rồi quất đôi (6), rễ ngầm đâm gai (3) rồi đâm hai lần (8), gốc cây đập đất phá rào (4) rồi ném khúc gỗ (7), hoa độc bắn chùm ba (5). Chỉnh ở `SKILLS` và `SIEGE` trong `src/data/enemies.js`.
- **Đồng đội**: cứu *Bác Tư* (thợ xây, Khu xưởng: hạ bầy cây vây quanh) và giúp *Cô Lan* (y tá, Khu chợ: 2 nước + 1 thuốc) rồi mời về đội. Thợ xây giữ **hàng rào** 3 đoạn ngoài sân, y tá chữa thương trong nhà. Dựng rào ở nút *ĐỒNG ĐỘI & RÀO* lúc chuẩn bị đêm. Hết gỗ thợ xây dùng đinh, hết cả hai thì đi đánh quái; ngoài Sinh tồn, cửa sắp vỡ được sửa trước rào. Con giữ nhiệm vụ *Giữ & sửa rào* cũng ra sân sửa rào khi không có quái lọt vào (trừ Sinh tồn). Mỗi người ăn thêm 1 đồ hộp mỗi sáng (chỉnh ở `src/systems/Team.js`).
- **Đói, khát, ốm** (chỉnh ở `src/systems/Condition.js`): đói giảm 20% hiệu quả công việc, khát giảm 20% tốc độ (từ ngày nhịn thứ hai là 35%), y tá chữa chỉ còn một nửa. Ốm: -25% sát thương và tốc độ, ho mất máu, gây ồn. Mang đồ ăn về kịp thì bấm *Cho cả nhà ăn bù* ở màn chuẩn bị đêm.
- **Đèn pha ngoài sân**: tối đa 2 đèn, mỗi đèn tốn 2 pin/đêm, tự quét; quái bị rọi chậm 25% và nhận +15% sát thương, cộng dồn với đèn pin của con (chỉnh ở `src/systems/NightLamps.js`).
- **Đạn** chỉ rơi và chỉ bán khi đã có súng tương ứng.
- **Radio** (màn Nhà và Chuẩn bị đêm): chỗ tiêu vàng hằng ngày — thả dù lương thực / vật liệu / y tế (mỗi loại 1 lần/ngày, Sinh tồn từ đêm 15 chỉ còn 1 chuyến/ngày; gọi buổi sáng thì ra Phố nhà mình nhặt thùng), thuê tối đa 2 lính gác đứng trước nhà mỗi đêm (bị quái đánh được, hết máu thì rút vào nhà), sửa độ bền nhà, gia cố tường vĩnh viễn (rào ở 3 lỗ thủ và nhà bớt 15% hư hại mỗi cấp). Giá tăng 15%/ngày (chỉnh ở `src/systems/Radio.js`).
- **Trang bị của Mực**: vòng cổ gai (cắn x2, quái cắn Mực bị đâm), áo giáp (+50 máu), đều hiện trên người Mực.
- **Bàn chế tạo** dùng được cả buổi sáng lẫn lúc chuẩn bị đêm.
- **Trạm tiếp tế** (Đại lộ): chỉ mở 4 ngày mỗi ván khi có đoàn xe (lịch báo trước ở nhà và trên bản đồ, chỉnh ở `src/systems/Schedule.js`); hàng có số lượng mỗi ngày, siêu thị cũng vậy. quầy hậu cần (đạn, vũ khí), lều quân y (chữa tại chỗ, thuốc), nhà khoa học (mua nhựa cây, bán linh kiện); lính gác và người tị nạn cho gợi ý.
- **Người buôn dạo**: ghé 3 ngày mỗi ván (Sinh tồn: 3 ngày trong mỗi 10 ngày), đứng ở một khu ngẫu nhiên, Radio báo buổi sáng. Đổi bất kỳ món nào lấy món khác (cả nhựa cây), anh ta lấy lời một phần tư và mỗi chuyến mang có hạn; trả được bằng đồ trong kho, hàng chở thẳng về (chỉnh ở `src/systems/Trader.js`).
- **Vũ khí nhặt được** (gậy, rìu, súng lục, shotgun) đổi khu mỗi ván, người ở trạm tiếp tế cho manh mối; ván lưu cũ giữ chỗ cố định (chỉnh ở `src/systems/Finds.js`).
- **Nâng cấp dài hạn ở Sinh tồn**: học gần hết kỹ năng thì lên cấp chọn **Bản lĩnh** (không giới hạn cấp, tăng chậm dần); cấp 8/16/24 chọn **chuyên môn** 1 trong 2 (`src/systems/Growth.js`). Hạ boss được 1 **Lõi cây**, gắn vào vũ khí ở bàn chế tạo: Băng, Độc, Hút Máu, Sét, mỗi loại 5 bậc. Có thể ép thêm lõi bằng vàng và nhựa, mỗi lần một đắt hơn (`forgePrice` trong `src/systems/Cores.js`). Mỗi 30 đêm là một **chặng**: đêm cuối gặp boss riêng, qua được thì nhận thưởng rồi chơi tiếp (`src/systems/Stages.js`).
- **Quái riêng của Sinh tồn** (`DEBUTS`, `PUFF`, `MATRON`, `ELITES` trong `src/data/enemies.js`): ngày 12 **Nấm nổ** (chạm rào hoặc người thì nổ, bắn từ xa để nổ giữa bầy), ngày 16 **Hạt dù** (bay qua rào và bẫy), ngày 20 **Hoa mẹ** (hồi máu cho bầy), từ ngày 25 **quái tinh nhuệ** (giáp, nhanh hoặc tự hồi máu; rơi thêm vàng và nhựa cây).
- **Boss của Sinh tồn** (`bossFor` trong `src/data/enemies.js`, chiêu ở `src/systems/Bosses.js`): 10 đêm đầu là MẸ CÂY, sau đó luân phiên **Cổ Thụ** (phá rào và cửa, có vỏ giáp), **Rễ Chúa** (chui đất, trồi lên sau lưng) và MẸ CÂY. Cuối chặng: **Nấm Chúa** (đêm 30), **Bão Hoa** (đêm 60), **Cội Nguồn** (đêm 90), rồi lặp lại từ đêm 120.
- **Kinh nghiệm & kỹ năng**: hạ quái (KN = số vàng của quái), lục đồ (+1), sống qua đêm (+10). Lên cấp thì sáng hôm sau chọn 1 trong 3 kỹ năng thuộc 3 nhánh Chiến đấu / Sinh tồn / Kỹ thuật (chỉnh ở `src/systems/Perks.js`).
- Số sát thương hiện trên đầu quái (đỏ to: chí mạng) (trắng: bạn, cam: lửa, xanh: đồng đội, nâu: bẫy); HUD hiện ST / tốc độ đánh / DPS của vũ khí đang cầm.

## Cấu trúc
- `src/art/` sprite pixel vẽ bằng code; riêng boss là ảnh PNG trong `src/art/bosses/`
- `src/vendor/pixelfx/` hiệu ứng pixel art từ [pixelfx](https://github.com/patch-gg/pixelfx) (MIT, xem LICENSE trong thư mục); `src/systems/PixelFx.js` là cầu nối chạy chúng trong Phaser (chớp nòng, tia trúng đạn, cận chiến, cây chết, axit, nổ bẫy gas, lửa trại, lục đồ/hồi máu, mưa và sương mù ban đêm, chỉ phủ ngoài nhà; tiếng mưa/gió/sấm tổng hợp trong `src/systems/Sfx.js`)
- `src/data/` vật phẩm, vũ khí, quái, cửa hàng (chỉnh cân bằng ở đây)
- `src/systems/` trạng thái/lưu game, người chơi, quái, bản đồ thành phố, âm thanh
- `src/scenes/` Menu, Nhà (buổi sáng), Thành phố, Cửa hàng, Chuẩn bị đêm, Ban đêm, Kết thúc, HUD
