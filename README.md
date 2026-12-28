# Hội Làng

![Hội Làng: bài, cờ và đèn lồng đêm hội](docs/thumbnail.png)

Web game bài và cờ chơi cá nhân và với bạn bè, không phát hành công khai. Có Tiến lên miền Nam, UNO, Xì dách, Bài cào, Poker Texas Hold’em, Ca rô và Ô ăn quan, chơi online qua mã phòng hoặc link mời, thêm bot vào ghế trống. Có tài khoản thì có thêm ví xu dùng chung cho mọi game.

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
`apps/server/src/games.ts`, thêm một component bàn chơi. Không phải sửa phần phòng.

## Cách phòng hoạt động

- Ghế gắn với một khóa bí mật lưu trong trình duyệt. Rớt mạng hoặc tải lại trang thì vào lại đúng ghế; hai tab trong
  cùng trình duyệt là cùng một người. Muốn thử nhiều người trên một máy thì dùng cửa sổ ẩn danh hoặc trình duyệt khác.
- Rớt mạng đúng lượt thì sau 6 giây bot đánh thay. Hết giờ 2 lần liền thì bot đánh thay tới khi người chơi bấm quay lại.
- Chủ phòng là người đang kết nối vào sớm nhất. Không còn ai kết nối thì phòng tự đóng sau 5 phút.
- Ván và điểm chỉ nằm trong bộ nhớ: khởi động lại game server là mất. Tài khoản và ví xu thì không.

## Tài khoản và ví xu

Xu là tiền ảo: không nạp, không rút, không đổi quà, không có nút chuyển cho nhau. Các mức thưởng nằm trong
`packages/shared/src/xu.ts`.

- Đăng ký bằng tên và mật khẩu, không cần email. Khách vẫn chơi được, chỉ không có ví và không vào được bàn ăn xu.
- Mở tài khoản được 10.000 xu. Mỗi ngày (0 giờ Việt Nam) có điểm danh, 3 nhiệm vụ và một lượt quay.
- Thắng ở bàn chơi vui có bot được 50 xu mỗi ván. Còn dưới 500 xu thì nhận cứu trợ cho đủ 1.000. Cả hai không giới hạn.
- Bàn ăn xu: Xì dách, Bài cào, Poker cược thẳng xu trong ví; các game còn lại chủ phòng chọn mức 50, 100 hoặc 500.
  Không có bot, mỗi tài khoản ngồi một bàn. Bỏ bàn giữa ván thì bot đánh nốt và vẫn tính xu.
- Tiến lên ăn xu: tiền thối bài về tay người nhất. UNO, Ca rô, Ô ăn quan: mỗi người thua trả một mức cho người thắng.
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

Tiến lên (`tienlen/scoring.ts`):

- Bàn 3 người: +1, 0, −1. Bàn 2 người: +1, −1.
- Tới trắng: mỗi người còn lại −2, người thắng nhận tổng số đó.
- Điểm thối chỉ trừ người thối, không cộng cho ai. Chặt heo chưa tính điểm.
- Bàn 2–3 người, nếu 3 bích không được chia thì ai giữ lá nhỏ nhất đi trước.

UNO (`uno/game.ts`):

- Điểm là số ván thắng. Lá mở màn luôn là lá số.
- +4 đánh lúc nào cũng được. Bật tùy chọn thách thì người bị +4 có thể thách: đúng thì người đánh bốc, sai thì bốc thêm 2.
- Bắt lỗi quên hô UNO được tới khi có người đi nước tiếp theo.

Xì dách (`xidach/game.ts`):

- Cược 10–100 chip. Mặc định thắng thua một ăn một; có tùy chọn xì bàng ăn ba, xì dách và ngũ linh ăn đôi.
- Nhà cái có xì bàng hoặc xì dách thì xét bài ngay. Cùng ngũ linh là hòa. Nhà cái không xét lẻ từng người.
- Ván đầu chủ phòng làm cái.

Bài cào (`baicao/game.ts`):

- Cược và đổi nhà cái như Xì dách. Mỗi nhà con so riêng với nhà cái, bằng nút là hòa.
- Ba lá J, Q, K bất kỳ (ba tây) lớn nhất, không phân hơn thua giữa các bộ ba tây. Ba lá cùng số không được tính riêng.
- Mặc định một ăn một; có tùy chọn ba tây ăn ba, chín nút ăn đôi, nhà cái thắng cũng ăn theo mức đó.
- Lật từng lá để nặn chỉ mình thấy; cả bàn thấy khi bấm Ngửa bài.

Poker (`poker/game.ts`): hết chip thì ván sau được cấp lại 1.000.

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
