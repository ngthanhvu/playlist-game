---
name: kiem-tra
description: Viết và chạy test của Hội Làng (vitest, typecheck, Playwright) mà không làm hỏng bản dev đang mở. Dùng khi viết test hoặc trước khi báo xong việc.
---

# Kiểm tra

## Chạy

Test luật, bot, phòng, ví chạy được cả khi bản dev đang mở; ví của test nằm trong bộ nhớ. Hai lần chạy cùng lúc thì đổi cổng, cách nhau hơn 10:

```bash
TEST_PORT=35671 pnpm test
```

`pnpm typecheck` ghi lại `.nuxt` mà bản dev đang dùng, còn `pnpm test:e2e` cần đúng cổng 3100 và 2567. Bản dev đang mở (`ss -ltn | grep -E ':(3100|2567)'`) thì chạy trên bản sao tạm, script tự dọn khi xong:

```bash
.agents/skills/kiem-tra/ban-sao.sh typecheck
.agents/skills/kiem-tra/ban-sao.sh e2e ca-ro --project=may-tinh
```

Tham số sau `e2e` chuyển thẳng cho Playwright. Ảnh và trace nằm ở `test-results/ban-sao-<cổng>`. Hai bản sao cùng lúc thì đặt `WEB_PORT` và `GAME_PORT` khác nhau. Đừng trỏ `E2E_URL` vào bản dev hay bản đang chạy thật: test tạo tài khoản và phòng thật ở đó.

Project của Playwright: `dien-thoai-doc` (375×667), `dien-thoai-ngang` (740×360), `may-tinh` (1280×800).

## Đổi gì thì chạy gì

| Đổi | Chạy |
| --- | --- |
| Luật hoặc bot | Test của game đó, `table-room.test.ts`, e2e của game |
| Phòng, giao thức | `apps/server/test`, e2e `online`, `cho-ngoi` |
| Xu, tài khoản | `wallet.test.ts`, `accounts.test.ts`, e2e `tai-khoan` |
| Giao diện một bàn | e2e của game ở cả ba cỡ, `cho-ngoi`, `tro-chuyen` |
| Sảnh, phòng chờ, ví, bảng kết quả, thêm game | e2e `vua-man-hinh` |
| Bất cứ gì | `typecheck`, và `pnpm test` trước khi báo xong |

## Viết

- Tên test là câu tiếng Việt nói điều được đảm bảo: "chặn hai đầu thì không thắng, trừ khi tắt luật".
- **Luật**: từng luật, từng nước bị từ chối, view không lộ bài người khác, và vài trăm ván ngẫu nhiên bằng `seeded()` luôn kết thúc, đúng tổng điểm hoặc chip, không trùng lá. Bài viết bằng `parseCards('3s 10h 2d')`.
- **Bot**: chỉ đi nước hợp lệ tới hết ván, thắng hẳn người đánh bừa, nghĩ đủ nhanh.
- **Server**: chờ bằng `until` hoặc `vi.waitFor`, không ngủ cố định. Thời gian rút ngắn bằng `vi.stubEnv` trước khi `import` app. Client gửi quá 20 tin mỗi giây sẽ bị ngắt.
- **e2e**: chơi trọn ván bằng giao diện, tìm phần tử theo vai trò và nhãn. Dùng `helpers.ts`: `createRoom`, `pickGame`, `addBots`, `start`, `playRound`. Kiểm tra `outside(page)` rỗng, không có `pageerror`, chụp ảnh lúc đang chơi và lúc có kết quả.
- Tiến lên có thể tới trắng ngay khi chia, nên test phải chịu được ván kết thúc tức thì.
- Test hỏng thì tìm nguyên nhân; không nới điều kiện hay tăng thời gian chờ chỉ để qua.
