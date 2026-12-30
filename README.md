# Hội Làng

![Hội Làng: bài, cờ và đèn lồng đêm hội](docs/thumbnail.png)

Web game bài, cờ và trò hội chơi cá nhân và với bạn bè, không phát hành công khai. Có Tiến lên miền Nam, UNO, Xì dách, Bài cào, Liêng, Poker Texas Hold’em, Bầu cua, Lô tô, Ca rô, Cờ tướng, Cờ cá ngựa và Ô ăn quan, chơi online qua mã phòng hoặc link mời, thêm bot vào ghế trống. Có tài khoản thì có thêm ví xu dùng chung cho mọi game.

## Chạy để phát triển

Cần Node 24 trở lên và pnpm 9.

```bash
pnpm install
pnpm dev            # web: http://localhost:3100, game server: cổng 2567
pnpm dev:public     # như trên nhưng máy khác vào được, chỉ cần mở cổng 3100
```

Máy có tường lửa (1Panel, ufw...) thì phải cho qua cổng 3100, không thì máy ngoài sẽ thấy trang quay mãi. Chạy sau tên miền thì thêm tên miền vào `allowedHosts` trong `apps/web/nuxt.config.ts`; game server đi chung địa chỉ qua `/game`.

## Chạy bằng Docker

Cần Docker có Compose bản 2.24.4 trở lên. Không cần cài Node hay pnpm trên máy. Chạy các lệnh dưới ở thư mục gốc của dự án.

```bash
docker compose up -d --build
```

Mở http://127.0.0.1:8095. Lần đầu dựng mất vài phút. Có ba container:

| Container | Việc | Cổng trong mạng Docker |
| --- | --- | --- |
| `caddy` | Cửa vào duy nhất: `/game/*` sang `server`, còn lại sang `web` | 80, mở ra máy ở `HTTP_BIND` |
| `server` | Game server, tài khoản và ví xu, ghi vào ổ lưu `data` | 2567 |
| `web` | Giao diện Nuxt | 3000 |

### Địa chỉ và cổng

Mặc định chỉ máy đang chạy Docker mở được. Muốn đổi thì tạo file `.env` cạnh `docker-compose.yml`:

```ini
# Chỉ máy này, đổi cổng:      127.0.0.1:9000
# Máy khác vào thẳng được:    0.0.0.0:8095
HTTP_BIND=0.0.0.0:8095
```

Rồi chạy lại `docker compose up -d`. Cổng Docker mở ở `0.0.0.0` thường đi vòng qua ufw, nên chỉ mở khi thật sự cần;
đã có tên miền thì để `127.0.0.1`.

### Tên miền và HTTPS

**Đã có nginx, OpenResty hoặc 1Panel trên máy:** trỏ reverse proxy về `http://127.0.0.1:8095`. Phải cho qua WebSocket,
không thì trang mở được mà không vào được phòng:

```nginx
location / {
    proxy_pass http://127.0.0.1:8095;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 1h;
}
```

**Cloudflare Tunnel** chạy ngay trên máy: đặt service là `http://127.0.0.1:8095`, WebSocket có sẵn.

**Máy còn trống cổng 80 và 443:** để Caddy tự xin chứng chỉ. Trỏ tên miền về máy, sửa dòng đầu của `Caddyfile` từ `:80`
thành tên miền (ví dụ `game.example.com`), rồi tạo `docker-compose.override.yml`:

```yaml
services:
  caddy:
    ports: !override
      - "80:80"
      - "443:443"
    volumes:
      - caddy_data:/data   # giữ chứng chỉ khi dựng lại

volumes:
  caddy_data:
```

Mỗi lần sửa `Caddyfile` thì chạy `docker compose up -d --force-recreate caddy`.

Bản Docker không cần khai báo tên miền trong `allowedHosts`; chỗ đó chỉ dành cho bản dev.

### Chỉnh game server

Các biến này đặt trong `docker-compose.override.yml` (đặt trong `.env` không có tác dụng), rồi `docker compose up -d`:

```yaml
services:
  server:
    environment:
      MAX_REGISTERS: "100"
      EMPTY_ROOM_MS: "600000"
```

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `MAX_REGISTERS` | `30` | Số tài khoản mới tối đa trong 15 phút, tính chung cả server |
| `EMPTY_ROOM_MS` | `300000` | Phòng không còn ai kết nối thì giữ bao lâu |
| `DISCONNECT_GRACE_MS` | `6000` | Rớt mạng đúng lượt thì chờ bao lâu rồi bot đánh thay |
| `BOT_DELAY_MS` | `1100` | Bot nghĩ bao lâu trước khi đánh |
| `NEXT_ROUND_MS` | `10000` | Hết ván bao lâu thì tự mở ván mới (Bầu cua có nhịp riêng) |

Giữ nguyên `PORT` và `DATA_FILE`: Caddy, healthcheck và ổ lưu đang trỏ theo giá trị có sẵn. Dùng cả HTTPS bằng Caddy lẫn các
biến này thì gộp vào chung một file override.

### Xem và cập nhật

```bash
docker compose ps                  # server phải là healthy
docker compose logs -f server      # log game server, Ctrl+C để thoát
docker compose up -d --build       # dựng lại sau khi đổi code
docker compose down                # dừng, vẫn giữ tài khoản và ví xu
```

Dựng lại hoặc khởi động lại `server` thì các ván đang chơi bị mất, còn tài khoản và ví xu thì giữ nguyên.
**Đừng chạy `docker compose down -v`**: `-v` xóa luôn ổ lưu `data`.

### Sao lưu và khôi phục

Dừng `server` rồi chép cả thư mục, vì phần dữ liệu mới nhất có thể còn nằm trong file `-wal`, không phải file `.db`:

```bash
mkdir -p ~/hoi-lang-backup
docker compose stop server
docker compose cp server:/data/. ~/hoi-lang-backup/
docker compose start server
```

Khôi phục, thay hết dữ liệu đang có bằng bản sao lưu:

```bash
docker compose stop server
docker compose run --rm --no-deps -T --user root -v ~/hoi-lang-backup:/backup:ro --entrypoint sh server \
  -c 'test -f /backup/hoi-lang.db && rm -f /data/hoi-lang.db* && cp /backup/hoi-lang.db* /data/ && chown node:node /data/*'
docker compose start server
```

### Khi gặp lỗi

| Dấu hiệu | Cách xử lý |
| --- | --- |
| `port is already allocated` | Cổng 8095 đang có chương trình khác dùng, đổi `HTTP_BIND` |
| Trang trả 502 | `web` hoặc `server` chưa lên, xem `docker compose ps` và log |
| Trang mở được nhưng không vào được phòng | Proxy phía trước chưa cho qua WebSocket, xem mục Tên miền |
| Máy khác không mở được | `HTTP_BIND` vẫn là `127.0.0.1`, hoặc tường lửa chưa mở cổng |

## Kiểm tra

```bash
pnpm test           # luật, bot, phòng chơi
pnpm typecheck
pnpm test:e2e       # chơi trọn ván trên trình duyệt, 3 cỡ màn hình
```

Đừng chạy `pnpm typecheck` cùng lúc với `pnpm dev` hoặc `pnpm test:e2e`: nó ghi lại `.nuxt` mà server dev đang dùng.

## Cấu trúc

| Thư mục | Nội dung |
| --- | --- |
| `packages/game-core` | Luật chơi, TypeScript thuần. Mỗi game theo interface `Game` trong `src/game.ts` |
| `packages/bots` | Bot, chỉ nhận `viewFor(player)` như người chơi thật |
| `packages/shared` | Thông điệp giữa client và server |
| `apps/server` | `wallet.ts` giữ tài khoản và ví xu (SQLite), `account-api.ts` là API của nó. Colyseus: một loại phòng cho mọi game (`table-room.ts`), giữ ván, đồng hồ lượt, bot, gửi cho mỗi người phần họ được thấy |
| `apps/web` | Nuxt: giao diện |

Thêm game mới: viết luật theo interface `Game`, viết bot, rồi khai báo ở `packages/shared/src/games.ts` và
`apps/server/src/games.ts`, thêm một component bàn chơi. Không phải sửa phần phòng. Game tự chạy theo nhịp mà không chờ ai
đi (như kêu số lô tô) thì thêm `tickMs` và `tick` vào luật; muốn nhịp sang ván mới khác giờ chung của phòng thì thêm `nextMs`.

## Cách phòng hoạt động

- Gửi link qua Messenger, Zalo thì hiện ảnh bìa, tên người rủ và game (`apps/web/server/plugins/link-preview.ts`, ảnh ở
  `apps/web/public/moi-choi.jpg`). Các app này nhớ bản đầu tiên của mỗi link, nên đổi game sau khi gửi thì thẻ cũ không đổi theo.
- Ghế gắn với một khóa bí mật lưu trong trình duyệt. Rớt mạng hoặc tải lại trang thì vào lại đúng ghế; hai tab trong
  cùng trình duyệt là cùng một người. Muốn thử nhiều người trên một máy thì dùng cửa sổ ẩn danh hoặc trình duyệt khác.
- Rớt mạng đúng lượt thì sau 6 giây bot đánh thay. Hết giờ 2 lần liền thì bot đánh thay tới khi người chơi bấm quay lại.
- Hết ván thì kết quả hiện trên bàn rồi 10 giây sau tự sang ván mới; chủ phòng bấm được để chia ngay hoặc về phòng chờ.
  Hết trận Tiến lên thì dừng lại cho cả bàn xem hạng, chờ chủ phòng mở trận mới. Ba ván liền không người thật nào đi
  nước nào thì bàn nghỉ, về phòng chờ.
- Bàn ăn xu tự sang ván mới thì ai không đủ xu, đang mất kết nối hoặc bỏ máy (bot đang đánh thay, hay 2 ván liền chỉ để
  hết giờ) sẽ ngồi ngoài, có nút để vào lại từ ván sau.
- Người về nhất đội cúp trên nhân vật, có pháo hoa lúc vừa thắng. Tiến lên thì có ngay khi hết bài, hết trận thì cúp về người vô địch.
- Mỗi máy tự đo ping 3 giây một lần rồi báo cho cả phòng: số ms của mình ở góc bàn, cột sóng của người khác ở góc nhân vật.
  Dưới 100 ms đủ 4 cột, dưới 200 là 3, dưới 400 là 2, chậm hơn còn 1. Bot không có cột sóng.
- Chủ phòng là người đang kết nối vào sớm nhất. Không còn ai kết nối thì phòng tự đóng sau 5 phút.
- Ván và điểm chỉ nằm trong bộ nhớ: khởi động lại game server là mất. Tài khoản và ví xu thì không.

## Trò chuyện trong phòng

- Nút bong bóng ở góc mở khung chat: gõ chữ (tối đa 100 ký tự), câu có sẵn và sticker. Lời nói hiện ngay trên ghế người nói.
- Chạm vào khung của người khác để ném đồ: hoa, bia, cà chua, trứng, dép, xô nước.
- Mỗi người tối đa 8 lần trong 8 giây. Phòng nhớ 50 câu gần nhất trong bộ nhớ, không ghi ra đĩa, phòng đóng là mất.
- Thêm sticker hoặc món đồ: khai báo ở `packages/shared/src/chat.ts`, vẽ ở `StickerArt.vue` hoặc `ThrowArt.vue`.

## Tài khoản và ví xu

Xu là tiền ảo: không nạp, không rút, không đổi quà, không có nút chuyển cho nhau. Các mức thưởng nằm trong
`packages/shared/src/xu.ts`.

- Đăng ký bằng tên và mật khẩu, không cần email. Khách vẫn chơi được, chỉ không có ví và không vào được bàn ăn xu.
- Mở tài khoản được 10.000 xu. Mỗi ngày (0 giờ Việt Nam) có điểm danh, 3 nhiệm vụ và một lượt quay.
- Thắng ở bàn chơi vui có bot được 50 xu mỗi ván. Còn dưới 500 xu thì nhận cứu trợ cho đủ 1.000. Cả hai không giới hạn.
- Bàn ăn xu: Xì dách, Bài cào, Liêng, Poker, Bầu cua cược thẳng xu trong ví; các game còn lại chủ phòng chọn mức 50, 100 hoặc 500.
  Không có bot, mỗi tài khoản ngồi một bàn. Bỏ bàn giữa ván thì bot đánh nốt và vẫn tính xu.
- Tiến lên ăn xu: tiền thối bài về tay người nhất. UNO, Lô tô, Ca rô, Cờ tướng, Cờ cá ngựa, Ô ăn quan: mỗi người thua trả một mức cho người thắng.
- Không ai mất quá số xu đang có; thiếu thì những người thắng chia nhau phần thu được.
- Xu chỉ cộng trừ khi ván xong. Server dừng giữa ván thì ván đó không tính.

Dữ liệu ở `apps/server/data/hoi-lang.db` (đổi bằng biến `DATA_FILE`), bản Docker nằm trong ổ lưu `data`. Đặt lại mật khẩu
cho người quên, không ghi mật khẩu mới thì tự sinh:

```bash
pnpm --filter @game/server reset-password <tên đăng nhập> [mật khẩu mới]
docker compose exec server node_modules/.bin/tsx src/reset-password.ts <tên đăng nhập>
```

## Chỗ luật đã chọn thêm

Các điểm này kế hoạch chưa nói rõ.

Trong Poker, Bài cào và Liêng, bấm Tố để nhập tổng cược trong vòng, kéo thanh hoặc chọn mức nhanh. Nhập số nguyên trong giới hạn bàn cho phép. Nút xác nhận ghi cả số phải bỏ thêm.

Tiến lên (`tienlen/scoring.ts`):

- Bàn 3 người: +1, 0, −1. Bàn 2 người: +1, −1.
- Tới trắng: mỗi người còn lại −2, người thắng nhận tổng số đó.
- Điểm thối chỉ trừ người thối, không cộng cho ai: heo đen 1, heo đỏ 2, mỗi hàng 2.
- Cháy bài: có người về nhất mà ai chưa đánh lá nào thì nghỉ luôn, xếp cuối và cùng chịu điểm bét (vẫn tính thối như thường).
- Bị chặt mất điểm theo đúng mức đó, người chặt được cộng. Đôi heo tính từng lá. Chặt chồng thì người chặt sau cùng ăn hết, người bị chặt sau cùng trả hết.
- Thắng ván là về nhất, kể cả khi bị chặt nên ít điểm hơn người khác.
- Phòng chờ chọn được điểm dừng (5–50, mặc định không dừng). Hết ván mà có người đủ điểm thì hết trận, ai nhiều điểm nhất vô địch, bằng nhau thì xét số lần về nhất. Ván kế mở trận mới, điểm về 0.
- Bảng xếp hạng tính theo trận trong phòng, không ghi ra đĩa. Bàn ăn xu vẫn cộng trừ xu từng ván như cũ.
- Bàn 2–3 người, nếu 3 bích không được chia thì ai giữ lá nhỏ nhất đi trước.

UNO (`uno/game.ts`):

- Điểm là số ván thắng. Lá mở màn luôn là lá số.
- +4 đánh lúc nào cũng được. Bật tùy chọn thách thì người bị +4 có thể thách: đúng thì người đánh bốc, sai thì bốc thêm 2.
- Bắt lỗi quên hô UNO được tới khi có người đi nước tiếp theo.

Xì dách (`xidach/game.ts`):

- Chọn phỉnh hoặc bấm Nhập để cược 10–100 theo bước 10. Mặc định thắng thua một ăn một; có tùy chọn xì bàng ăn ba, xì dách và ngũ linh ăn đôi.
- Nhà cái có xì bàng hoặc xì dách thì xét bài ngay. Cùng ngũ linh là hòa.
- Tới lượt nhà cái, từ 15 điểm được chọn bất kỳ nhà con nào chưa xét hoặc xét hết. Vẫn được xét riêng khi đạt 21 điểm, ngũ linh hoặc quắc. Kết quả từng nhà chốt ngay, không đổi nếu nhà cái còn được rút và rút thêm.
- Nhà cái bốc ngẫu nhiên mỗi ván, không ai làm cái hai ván liền.

Bài cào (`baicao/game.ts`), chơi kiểu cào tố:

- Mỗi người góp 10 tiền góc rồi được chia 3 lá. Một vòng cược: nhường, tố, theo hoặc úp, tố lại không giới hạn số lần. Mọi người theo bằng nhau thì lật bài, bài lớn nhất ăn cả hũ; mọi người úp hết thì người còn lại ăn mà không phải lật.
- Sáp (ba lá cùng số) > liêng (ba lá liên tiếp, Q K A lớn nhất, A 2 3 nhỏ nhất) > ba tây > số nút. Bằng nhau thì chia đều, không so chất.
- Hết chip thì tất tay, chỉ ăn phần hũ mình theo được. Phần cược dùng chung với Poker (`betting.ts`).
- Lật từng lá để nặn chỉ mình thấy.
- Người nói trước xoay vòng mỗi ván.

Liêng (`lieng/game.ts`), dùng chung bàn và phần cược với Bài cào:

- Mỗi người vào gà 10, chia 3 lá, một vòng tố. Sáp > liêng > ảnh > điểm (hàng đơn vị của tổng, cao nhất 9).
- Khác Bài cào: người thắng ván trước được nói trước, và có tùy chọn so chất khi bằng nhau (lá lớn nhất trước, rồi rô > cơ > chuồn > bích). Tắt thì chia đều gà.

Bầu cua (`baucua/game.ts`):

- Mỗi ván một người làm cái, bốc ngẫu nhiên và không ai làm cái hai ván liền. Nhà con đặt theo bội số 10 vào sáu ô, tối đa bằng số dư đầu ván. Cả bàn thấy phỉnh ngay khi đặt.
- Chọn phỉnh có sẵn hoặc bấm Nhập để chọn mệnh giá theo bước 10, rồi chạm ô để đặt thêm. Chọn Tất tay rồi chạm một ô để đặt toàn bộ phần còn lại, giữ lại số lẻ dưới 10. Xóa để đặt lại trước khi hết giờ.
- Bàn tự chạy liên tục, không ai phải bấm: hết giờ đặt (15, 30 hoặc 60 giây, chọn ở phòng chờ) thì xóc 2,6 giây, mở bát, phát chip, 6 giây sau sang ván mới. Không có bảng thắng thua.
- Đặt tới đâu tính tới đó, không đặt thì nghỉ ván đó. Ba ván liền không người thật nào đặt thì bàn tự nghỉ, về phòng chờ.
- Bàn ăn xu: ai không đủ xu thì ngồi ngoài, những người còn lại chơi tiếp. Chủ phòng về phòng chờ được lúc đang phát chip.
- Ba viên xúc xắc chỉ gieo lúc mở bát. Ô ra một, hai, ba con thì ăn một, hai, ba lần tiền đặt; không ra thì mất.

Lô tô (`loto/game.ts`):

- Tờ dò 9 hàng, 9 cột, mỗi hàng 5 số, từ 1 đến 90. Cứ 6 giây kêu một số, tùy chọn kêu nhanh là 3 giây; quanh quả bóng có đồng hồ đếm ngược tới số kế tiếp.
- Người chơi tự dò. Kín một hàng thì hô "Kinh", ai hô trước thắng. Còn thiếu một số thì cả bàn thấy chữ "Đợi".
- Tùy chọn máy dò giúp thì chỉ còn phải hô.

Poker (`poker/game.ts`): hết chip thì ván sau được cấp lại 1.000.

- Màn hình từ 1600 × 760 hiện dự đoán và lịch sử nổi ở hai góc dưới bàn. Trên màn hình nhỏ hơn, bấm biểu tượng biểu đồ để xem xác suất hạng bài cuối cùng từ bài riêng và bài chung đã mở. Trước flop dùng 10.000 mẫu, từ flop tính đủ các tổ hợp. Xác suất này không cho biết cơ hội thắng đối thủ.
- Lịch sử lưu tối đa 30 ván đã nhận kết quả trong phòng trên tab hiện tại. Tải lại trang vẫn xem được, đóng tab sẽ mất.

Cờ cá ngựa (`cangua/game.ts`, [giao thức bàn chơi](docs/cangua.md)):

- 2–4 người, mỗi người 4 ngựa. Hai người ngồi đối diện. Bốc người đi đầu ván đầu, sau đó luân phiên theo thứ tự ghế.
- Server gieo một xúc xắc. Ra 1 hoặc 6 có thể xuất một ngựa ra ô xuất phát. Ra 6 được gieo thêm kể cả khi không có nước đi. Nếu có nước phải chọn ngựa, nếu không server tự bỏ lượt.
- Vòng chung 56 ô. Đi đúng số nút, không vượt bất kỳ ngựa nào hoặc đứng cùng ngựa nhà. Đến đúng ô có ngựa đối thủ thì đá về sân, kể cả lúc xuất. Đá không được thêm lượt.
- Phải dừng đúng cửa chuồng sau 55 bước từ ô xuất phát. Lần gieo sau được vào bậc bằng số nút nếu đường trống. Đã vào chuồng thì lên từng bậc, phải gieo đúng số của bậc kế tiếp. Không vượt ngựa trong chuồng.
- Ai xếp đủ 4 ngựa ở bậc 3, 4, 5, 6 trước thắng 1 ván. Hết giờ từng thao tác thì bot gieo hoặc chọn ngựa thay.

Độ khó của bot ở Cờ tướng, Ca rô và Ô ăn quan:

- Trong phòng chờ chơi vui, chủ phòng chọn **Dễ**, **Vừa** (mặc định) hoặc **Khó**. Mức này dùng chung cho Cờ tướng, Ca rô và Ô ăn quan, kể cả khi bot đi thay. Bàn ăn xu không thêm được bot và khi cần đi thay sẽ dùng mức Vừa.
- Cờ tướng chọn hướng khai cuộc từ Pháo đầu, lên mã, tiến tốt hoặc Phi tượng. Bot thay đổi ưu tiên giữa tấn công, phát triển quân và giữ thế theo ván. Mức Dễ chủ yếu xem nước đáp của đối thủ, mức Vừa tính sâu thêm cho nhóm nước dẫn đầu, mức Khó xem xét nhiều phương án hơn.
- Ca rô mở quanh tâm bàn và tìm cơ hội tạo hai đường thắng. Ô ăn quan cân nhắc cả điểm đã ăn, số dân còn lại và số ô có thể rải. Bot có thể chọn khác nhau giữa những nước gần điểm.

Cờ tướng (`cotuong/game.ts`):

- Hai người, Đỏ đi trước, đổi màu sau mỗi ván. Chọn quân rồi chọn điểm đến.
- Phòng chờ chọn được đồng hồ tổng mỗi bên (5, 10, 15 hoặc 30 phút, mặc định 10 phút; chọn "Không giới hạn" thì tính theo thời gian mỗi lượt như các game khác và hết lượt bot đi thay). Bật đồng hồ tổng thì tới lượt ai đồng hồ người đó đếm ngược, hết giờ là thua.
- Tướng và sĩ ở trong cung, tượng không qua sông, mã và tượng có thể bị cản. Pháo ăn qua đúng một quân. Tốt qua sông được đi ngang. Không được tự chiếu hay để hai tướng nhìn mặt nhau.
- Chiếu bí, bí nước, hết giờ hoặc đầu hàng đều thua. Thắng được 1 ván. Hòa khi cùng thế cờ và lượt xuất hiện lần thứ ba (kể cả chiếu lặp), hoặc sau 120 lượt liên tiếp không ăn quân. Hòa không chuyển xu.

Ca rô (`caro/game.ts`):

- Bàn 15×15, 2 người, 5 quân liền là thắng, 6 quân trở lên cũng thắng. Điểm là số ván thắng, đầy bàn là hòa.
- Mặc định bị chặn cả hai đầu thì không thắng, tắt được ở phòng chờ. Mép bàn không tính là chặn.
- Người đi trước cầm X. Hai người thay phiên nhau đi trước. Hết giờ thì bot đánh thay nước đó.

Ô ăn quan (`oanquan/game.ts`):

- 2 người, mỗi ô 5 dân, quan tính 10 điểm. Điểm phòng là số ván thắng; hai người thay phiên nhau đi trước.
- Rải hết mà ô kế có dân thì bốc rải tiếp, gặp ô quan thì dừng; cách một ô trống thì ăn, ăn liền được nhiều ô.
- Mặc định không được ăn quan non (ô quan còn quan mà dưới 5 dân). Tắt đi thì người đi trước gần như luôn thắng.
- Hết dân bên mình thì bỏ 5 dân đã ăn ra rải lại, thiếu thì nợ (điểm âm).
- Quá 60 nước thì dừng, mỗi người thu dân bên mình; ô quan còn lại không tính cho ai.
- Đồng hồ và bot chờ client chiếu xong nước rải (`pauseMs`), tối đa 7 giây.
