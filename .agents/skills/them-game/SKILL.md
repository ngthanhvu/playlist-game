---
name: them-game
description: Thêm một game mới vào Hội Làng, hoặc đổi luật và bot của game đang có. Liệt kê đủ các file phải sửa, từ luật, bot, server tới giao diện, test và README.
---

# Thêm hoặc sửa một game

Chốt luật trước khi viết: số người, thứ tự lượt, cách tính điểm, ai đi trước ván sau, luật tùy chọn. Chỗ dân gian mỗi nơi chơi một kiểu mà yêu cầu chưa nói thì chọn cách phổ biến và ghi vào README, mục "Chỗ luật đã chọn thêm".

Đọc một game gần giống làm mẫu:

| Kiểu | Mẫu |
| --- | --- |
| Cờ 2 người, mọi thứ công khai | `caro` |
| Cả bàn chung một đồng hồ, tự chạy từ ván này sang ván khác | `baucua` (`tickMs`, `nextMs`) |
| Nước đi cần chiếu lại từng bước | `oanquan` (`pauseMs`) |
| Đánh bài trên tay | `tienlen`, `uno` |
| Nhiều người quyết định cùng lúc, có nhà cái | `xidach` |
| Tố, theo, chia hũ | `baicao`, `poker` (dùng lại `betting.ts`) |

## Các bước

1. **Luật**: `packages/game-core/src/<id>/game.ts`, kết thúc bằng `satisfies Game<State, Move, View>`, rồi export ở `src/index.ts`.
   - `Move` là union có `type`. View có `you`, `turn` (`null` khi hết ván) và `result` (`null` khi chưa hết).
   - `setup` ném `RangeError` khi sai số người. `lead` là `null` ở ván đầu.
   - `activePlayers` phải rỗng khi `isOver`, và khác rỗng khi chưa hết, trừ lúc `tickMs` đang đếm; sai chỗ này là phòng treo.
   - `legalMoves` luôn có ít nhất một nước cho ghế đang phải đi.
   - `viewFor` chỉ có thứ ghế đó được thấy. Bài lật ngửa khi hết ván nằm trong `result`.
   - Có hàm dựng ván từ bài đã chia (như `dealt`, `dealBaiCao`) để test đặt tình huống.
2. **Bot**: `packages/bots/src/<id>.ts`, chữ ký `(view, random) => move`, export ở `src/index.ts`. Bot chạy ngay trên luồng của server: trung bình dưới nửa giây mỗi nước.
3. **Khai báo**: `packages/shared/src/games.ts`, ba chỗ: `GAMES`, `GameMoves`, `GameViews`. Hai trường này quyết định cách tính xu:
   - `startingBank > 0`: game tự đặt cược; điểm của ván là chip, ở bàn ăn xu là xu trong ví, tổng phải bằng 0. Cược không được quá `bank`.
   - `startingBank: 0`, `unit: 'ván'`: người thắng 1, còn lại 0; mỗi người thua trả một mức cược.
   - `startingBank: 0`, đơn vị khác: điểm nhân mức cược, phần lệch dồn cho người thắng.
   - Nhiệm vụ "Thắng 1 ván ..." tự có thêm cho game mới. Điểm dương được tính là thắng.
4. **Server**: `apps/server/src/games.ts` khai báo `rules`, `move` (zod, giới hạn mọi số và độ dài mảng), `bot`, `timeout` (nước an toàn khi hết giờ, luôn phải hợp lệ). Không sửa `table-room.ts`.
5. **Giao diện**, theo skill `giao-dien-ban-choi`:
   - `components/<Ten>Table.vue`, và thêm nhánh trong `pages/phong/[code].vue`.
   - Hình trong `components/GameIcon.vue`, khung 80×64.
   - Màu `.scene-<id>` trong `assets/main.css`.
   - `TableFrame.vue`: game cờ thì bỏ `TableFelt`; game tố thì thêm vào lớp `bets`.
   - Sảnh và phòng chờ tự có thêm ô theo `GAME_IDS`.
6. **Test**, theo skill `kiem-tra`: luật, bot và một file e2e. `table-room.test.ts` tự chạy game mới qua `GAME_IDS`.
7. **README**: câu giới thiệu đầu trang, mục luật đã chọn thêm, và phần ăn xu nếu có.

Dò lại chỗ sót bằng cách tìm một game có sẵn:

```bash
grep -rnE "oanquan|OAnQuan" apps packages e2e --include=*.ts --include=*.vue --include=*.css --exclude-dir=node_modules --exclude-dir=.nuxt
```

## Khi chỉ đổi luật

Sửa test cùng lúc với luật, rồi xem lại: bot có dựa vào luật cũ không, câu nhắc trong component bàn còn đúng không, `timeout` còn hợp lệ không, README đã khớp chưa.
