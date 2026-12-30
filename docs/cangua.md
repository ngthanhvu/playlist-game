# Cờ cá ngựa cho giao diện

Game ID `cangua`. Dùng `CaNguaView`, `CaNguaMove`, `CaNguaChoice`, `caNguaCell` và các hằng số từ `@game/core`. Xem [luật và kiểu dữ liệu](../packages/game-core/src/cangua/game.ts). Phòng dùng `RoomView` từ `@game/shared` như các bàn khác.

## Dữ liệu bàn

- Khi `room.table?.game === 'cangua'`, lấy `view = room.table.view`. `view.you`, `first`, `turn`, `last.seat`, `kick.seat` và `result.winner` đều là **chỉ số ghế** trong `room.table.seats`. Không dùng mã thành viên `room.you` để so lượt.
- `view.horses[seat][horse]` là vị trí tương đối của ngựa số 0–3. Chỉ số ngựa giữ nguyên cả khi bị đá. `view.starts[seat]` là ô xuất phát tuyệt đối. Hai người ngồi đối diện (0, 28), ba người (0, 14, 28), bốn người (0, 14, 28, 42).
- Vẽ vòng 56 ô đánh số tăng theo chiều đi. Dùng `caNguaCell(view.starts[seat], position)` để lấy ô 0–55, trả về `null` nếu ở sân hoặc trong chuồng. Nếu xoay bàn theo người chơi, xoay cả vòng, sân và chuồng cùng góc.
- `position === -1` ở sân. Vị trí 0 là điểm xuất phát, 55 là cửa chuồng trên vòng. Vị trí 56–61 là bậc 1–6 trong chuồng riêng của ghế, lấy `position - CANGUA_GATE`. Các bậc số giống nhau của hai ghế không đụng nhau.

## Thao tác

Chỉ bật điều khiển khi `view.turn === view.you`. Gửi qua `emit('move', payload)` rồi để trang phòng gọi `send('move', payload)`.

| view.phase | Hiển thị và thao tác |
| --- | --- |
| `roll` | Bật nút gieo, gửi `{ type: 'roll' }`. |
| `move` | Hiện `view.die`. Tô sáng ngựa và đích theo `view.choices`. Chọn một ngựa, ví dụ `{ type: 'move', horse: 2 }`. |
| `over` | `turn` là null. Hiện `result.winner`, `result.scores` và bảng kết quả chung. |

Mỗi lựa chọn có `horse`, `from`, `to` theo tọa độ tương đối và `kick` bằng null hoặc `{ seat, horse, from }` của ngựa bị đá. Chỉ có lựa chọn cho ghế đến lượt. Server tự gieo, tính đường, đá và chuyển lượt. Không gửi số xúc xắc, đích hay lệnh bỏ lượt. Không tự gửi khi chỉ còn một lựa chọn.

## Hiệu ứng và đồng bộ

- `view.last` là null đầu ván. Sau đó có `seat`, `die`, `type` là `roll` (đợi chọn ngựa), `skip` (không có nước, đã xử lý lượt) hoặc `move` (kèm các trường như một lựa chọn). Dùng `last.die` để giữ mặt xúc xắc khi `view.die` đã về null. Ra 6 vẫn được gieo tiếp dù không có nước đi.
- Theo dõi bộ `room.round`, `view.rolls`, `view.last?.type` để không diễn lại hiệu ứng khi chỉ cập nhật đồng hồ. Lần đầu vào hoặc F5, dựng ngay từ `horses`. Nếu lỡ một thông điệp, ưu tiên trạng thái mới nhất. Không dựa vào đổi ghế để nhận biết lần gieo mới.
- Dùng `TableFrame` với `active = view.turn === null ? [] : [view.turn]` và đồng hồ chung. Dùng `ResultPanel` với `:you="view.you"` cho ván mới và về phòng chờ. Bàn xu lấy số xu thực từ `room.table.xu`.
- Bàn dùng `CaNguaTable.vue` và nhánh `cangua` trong trang phòng. Danh sách trò chơi lấy từ `GAME_IDS`.
