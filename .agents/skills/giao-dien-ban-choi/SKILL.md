---
name: giao-dien-ban-choi
description: Sửa hoặc viết giao diện Hội Làng, gồm bàn chơi, sảnh, phòng chờ, ví xu, chat, hiệu ứng. Ghi phong cách hình ảnh, các component dùng chung và yêu cầu về cỡ màn hình.
---

# Giao diện

## Phong cách

Đêm hội làng: trời chàm, đèn lồng vàng cam, đình làng, trống đồng, giấy trắng ngà.

- Màu và font lấy từ biến trong `assets/main.css`: `--ink`, `--paper`, `--gold`, `--red`, `--green`, `--night`, `--panel`; `--display` (Dela Gothic One) cho tiêu đề, `--body` (Be Vietnam Pro) cho chữ thường. Mỗi game đổi `--sky-a/b`, `--felt-a/b`, `--rail` bằng lớp `.scene-<id>`.
- Nút dùng `.btn` (thêm `plain`, `hot`), dày như quân cờ gỗ, bấm thì lún. Tờ giấy là `.sheet`, ô nhập là `.field`, phỉnh cược là `.chip`.
- Hình vẽ bằng SVG ngay trong component. Hình trang trí có `aria-hidden="true"`.
- CSS viết tay trong `<style scoped>`; chỉ để ở `main.css` những gì nhiều nơi dùng.

## Khung bàn chơi

Component bàn nhận `room: RoomView`, `view`, và phát `move`, `back`, `start`, `lobby`. Đọc `CaroTable.vue` (cờ) hoặc `BaiCaoTable.vue` (bài) làm mẫu.

- `TableFrame`: ghế, đồng hồ, câu nhắc, phỉnh bay. Slot `seat`, `bet`, `center`, `actions`, `hand`, `tools`. Prop `active`, `hint`, `notes`, `dim`, `bets`, `gains`. Đừng tự dựng lại các phần này.
- `ResultPanel` khi hết ván, hiện sau một nhịp bằng `useDelayedResult`: thẻ gọn trên bài của mình, không phủ tối bàn, đếm giờ sang ván mới. Slot chỉ hiện khi bấm "Chi tiết". Slot `cards`, `board` và slot mặc định.
- Bài: `HandCards` (bài trên tay), `PlayingCard`, `CardBack`, `MiniCards` và `CardCount` (bài đối thủ).
- Game tố: `useBetting`, `betNotes`, `BetActions`.
- Hiệu ứng trong `composables/fx.ts`: `dealIn`, `flyFrom`, `toss`, `stamp`, `floatScore`, `confetti`, `hurl`. Chúng tự tắt khi người dùng chọn giảm chuyển động; hiệu ứng viết thêm cũng phải vậy.
- Số tiền: `formatXu`, `showScore`, `unitOf`. Bàn ăn xu hiện "xu", không phải "chip".

## Quy tắc

- Câu nhắc (`hint`) luôn nói đang chờ ai hoặc mình phải làm gì. Nút không bấm được thì `disabled`, không bấm rồi mới báo lỗi.
- Mỗi trạng thái từ server là object mới: `watch` giá trị cụ thể (`round`, số lá, số nước) thay vì cả `view`, để hiệu ứng không chạy lại.
- Sang ván mới (`room.round` đổi) thì xóa lựa chọn đang có của người chơi.
- Phím tắt: bỏ qua khi `event.repeat` hoặc có Ctrl, Meta, Alt; gỡ listener ở `onBeforeUnmount`; gợi ý bằng `<kbd>` và `aria-keyshortcuts`.
- Cảm ứng: chỗ chạm nhỏ hơn đầu ngón tay thì chạm lần đầu để chọn, lần hai mới đánh. Hiệu ứng rê chuột đặt trong `@media (hover: hover)`.
- Trang có thể chạy qua HTTP thường, nên API chỉ có ở HTTPS (clipboard, `randomUUID`) phải có đường dự phòng.
- Có `role`, `aria-label` tiếng Việt cho thứ người chơi đọc hoặc bấm; e2e cũng tìm phần tử qua đó, nên đổi chữ thì sửa test.

## Cỡ màn hình

Mỗi trang và bàn chơi vừa đúng một màn hình, không cuộn trang; chỉ danh sách dài cuộn trong khung của nó. Không gì được đè lên nhau hay tràn ra ngoài.

| Cỡ | Media query đang dùng |
| --- | --- |
| Điện thoại dọc, nhỏ nhất 320×568 | `(max-width: 599px)`, màn thấp thêm `(max-height: 740px)` |
| Điện thoại ngang | `(min-width: 600px) and (max-height: 500px)` |
| Máy tính bảng đứng | `(min-width: 600px) and (max-width: 899px) and (min-height: 501px)` |
| Máy tính | `(min-width: 900px) and (min-height: 501px)` |

- Dùng `dvh` và `env(safe-area-inset-*)`. Ô lưới dùng `minmax(0, 1fr)` để chữ dài không đẩy vỡ khung.
- Thử với số người ít nhất và nhiều nhất của game, tên dài 16 ký tự, bàn ăn xu có số lớn.
- CSS của các component có thể nạp theo thứ tự khác nhau (mở thẳng link phòng so với đi từ sảnh). Khi ghi đè component con bằng `:deep()`, làm selector mạnh hơn hẳn, đừng dựa vào thứ tự.

Sửa xong thì chụp màn hình cả ba cỡ rồi **mở ảnh ra xem**, sau đó chạy e2e liên quan theo skill `kiem-tra`.
