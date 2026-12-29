# Hội Làng: hướng dẫn cho agent

Web game bài và cờ chơi với bạn bè, không phát hành công khai. File này ghi quy ước, quyết định và cách làm việc; đọc hết trước khi sửa.
Cách chạy, Docker và **luật từng game** nằm ở [README.md](README.md), không chép lại ở đây. Code khác với file này thì tin code, rồi sửa file này.

## Làm việc với chủ dự án

- Trả lời bằng tiếng Việt, ngắn gọn.
- **Không tự deploy**: không dựng lại hay khởi động lại bản Docker đang chạy (cổng 8095), không đụng tới VPS, trừ khi được yêu cầu. Chủ dự án tự deploy.
- Làm xong thì để bản dev chạy ở `0.0.0.0` (`pnpm dev:public`, web 3100, game server 2567) cho chủ dự án thử. Đang chạy sẵn thì dùng tiếp, đừng tắt.
- Chỉ commit hoặc push khi được yêu cầu. Nhánh chính là `main`; push vào `main` thì CI chạy.
- Có thể có agent khác đang sửa cùng thư mục. Xem `git status` trước; không hoàn tác, ghi đè hay commit thay đổi mình không làm.
- Không xóa hay sửa tay `apps/server/data/`: đó là ví thật của bản dev. Không chạy `docker compose down -v`.
- Báo đúng những gì đã thử và chưa thử.

## Lệnh

| Lệnh | Việc |
| --- | --- |
| `pnpm install` | Cần Node 24 trở lên, pnpm 9 |
| `pnpm dev:public` | Chạy bản dev, máy khác vào được |
| `pnpm test` | Vitest: luật, bot, phòng, ví. Khoảng hơn một phút |
| `pnpm vitest run packages/game-core/test/caro.test.ts` | Chạy một file |
| `pnpm typecheck`, `pnpm test:e2e` | **Không chạy khi bản dev đang mở**, xem skill `kiem-tra` |

## Bản đồ code

pnpm monorepo, TypeScript ESM. Phụ thuộc một chiều: `game-core` ← `bots`, `shared` ← `server`; `web` chỉ dùng `core` và `shared`.

| Chỗ | Nội dung |
| --- | --- |
| `packages/game-core` (`@game/core`) | Luật thuần, không phụ thuộc gì. Interface chung ở `src/game.ts`; `src/betting.ts` là phần cược dùng chung của các game tố; `src/cards.ts` là bài 52 lá |
| `packages/bots` (`@game/bots`) | Mỗi game một bot, nhận `view` và trả về nước đi. `betting.ts` là cách quyết định cược chung |
| `packages/shared` (`@game/shared`) | `games.ts` danh sách game, `protocol.ts` thông điệp, `xu.ts` mức thưởng và chia xu, `chat.ts`, `avatars.ts` |
| `apps/server` (`@game/server`) | Colyseus + Express, chạy bằng `tsx`, không build. `table-room.ts` là phòng chung cho mọi game, `games.ts` nối luật với bot và zod, `wallet.ts` SQLite, `account-api.ts` API tài khoản |
| `apps/web` (`@game/web`) | Nuxt 4, `ssr: false`, CSS viết tay, hiệu ứng bằng GSAP. `pages/` có sảnh, phòng, ví xu; mỗi game một `components/<Game>Table.vue` |
| `e2e` | Playwright, 3 cỡ màn hình |

Đường đi của một nước: component bàn `emit('move')` → `useRoom.send` → `TableRoom.humanMove` → zod kiểm tra dạng → `rules.applyMove` kiểm tra luật → `viewFor` từng ghế → mỗi người nhận một `RoomView` riêng.

## Điều không được phá

**Luật và bí mật**

- Luật là hàm thuần: `applyMove` trả về state mới, không sửa state cũ. Hàm phụ có sửa tại chỗ thì phải nhận bản sao và ghi rõ trong comment.
- Ngẫu nhiên luôn đi qua tham số `random`. Server truyền `crypto.randomInt`, test truyền `seeded()`. Không dùng `Math.random` trong luật hay bot.
- `viewFor` là thứ duy nhất rời server. Bài người khác, bộ bài và thông tin kín (như `bluff` của UNO) không được nằm trong view. Không dùng state đồng bộ của Colyseus.
- Bot chỉ nhận `viewFor`, không được nhìn state.
- Nước sai thì ném `IllegalMoveError` với câu tiếng Việt hiện được cho người chơi. Lỗi khác là lỗi lập trình, đừng dùng lớp này để giấu.
- Mọi tin từ client đều qua zod. Mã ghế (`key`) và mật khẩu phòng không bao giờ gửi cho người khác.
- Client không tự quyết kết quả. Đồng hồ gửi số mili giây còn lại, không gửi giờ máy.

**Phòng**

- `TableRoom` không chứa luật của game nào. Ngoại lệ hiện có là trận và bảng xếp hạng của Tiến lên.
- Ghế gắn với `key` hoặc tài khoản, nên tải lại trang hay đổi máy vẫn đúng ghế. Rớt mạng thì bot đánh thay, ván không bao giờ treo.
- Hết ván thì phòng tự mở ván mới (`NEXT_ROUND_MS`). Bàn ăn xu tự chạy thì người bỏ máy phải ngồi ngoài, không để mất xu dần.
- Ván nằm trong bộ nhớ, mất khi server khởi động lại. Ví thì không.
- Mã lỗi vào phòng trong khoảng 520–530 bị đổi thành 400, vì Cloudflare thay mất nội dung lỗi (`app.ts`).

**Xu**, đã được chủ dự án duyệt, đừng tự đổi:

- Xu là tiền ảo: không nạp, không rút, không đổi quà, không chuyển cho nhau.
- Thưởng 50 xu mỗi ván thắng bot và cứu trợ khi dưới 500 xu đều **không giới hạn số lần**. Đừng thêm giới hạn.
- Khách vẫn chơi được, chỉ không có ví. Đăng ký không cần email.
- Bàn ăn xu: chỉ tài khoản, không bot, mỗi tài khoản một bàn. Tổng xu của một ván luôn bằng 0, ví không bao giờ âm.
- Tiến lên ăn xu: tiền thối về tay người nhất. Người thắng là người về nhất, kể cả khi ít điểm hơn.
- Ngày mới bắt đầu lúc 0 giờ Việt Nam (`dayOf`).
- Mọi thay đổi xu đi qua `Wallet.add`, trong `atomic`, kèm khóa `once` chống cộng hai lần. Sổ phải luôn khớp số dư.
- Bảng SQLite tạo bằng `CREATE TABLE IF NOT EXISTS`, chưa có cơ chế nâng cấp. Đổi cột là phải tự viết bước chuyển dữ liệu cũ, vì ví thật đang dùng.

## Cách viết code

- Không dấu chấm phẩy, nháy đơn, thụt 2 cách, có dấu phẩy cuối khi xuống dòng. Repo không có linter hay formatter: viết giống file bên cạnh, không định dạng lại chỗ không liên quan.
- Tên biến và hàm bằng tiếng Anh. Comment, câu hiện cho người chơi, tên test bằng tiếng Việt.
- Comment ngắn, giải thích **vì sao** hoặc ý nghĩa trong luật chơi, không kể lại code. Kiểu và hàm công khai có `/** ... */`.
- Lời trong game thân mật, ngắn, nói rõ phải làm gì: "Từ từ thôi, nghỉ tay vài giây đã". Số âm hiện cho người chơi dùng dấu `−`.
- TypeScript `strict` và `noUncheckedIndexedAccess`; dùng `!` khi chỉ số chắc chắn đúng. State và view là dữ liệu JSON thuần, dùng `null` cho "không có".
- Ưu tiên hàm nhỏ và dữ liệu; lớp chỉ dùng khi thật sự giữ trạng thái (`TableRoom`, `Wallet`).
- Hằng số dùng chung giữa client và server đặt ở `packages/shared`, của riêng luật thì đặt cạnh luật.
- Không thêm thư viện nếu vài dòng là đủ. Icon, lá bài, nhân vật, sticker đều vẽ SVG trong component; không tải ảnh hay font từ ngoài.
- Đổi luật, mức thưởng, cấu hình hay cách chạy thì sửa `README.md` cùng lúc.

## Skill

Hướng dẫn từng việc, nằm ở `.agents/skills/` (`.claude/skills` là symlink tới đó). Agent không tự nạp skill thì mở file ra đọc trước khi làm việc tương ứng.

| Khi | Đọc |
| --- | --- |
| Thêm game mới, hoặc đổi luật, bot của game có sẵn | [them-game](.agents/skills/them-game/SKILL.md) |
| Sửa giao diện: bàn chơi, sảnh, phòng chờ, ví, hiệu ứng | [giao-dien-ban-choi](.agents/skills/giao-dien-ban-choi/SKILL.md) |
| Viết hoặc chạy test, trước khi báo xong việc | [kiem-tra](.agents/skills/kiem-tra/SKILL.md) |
