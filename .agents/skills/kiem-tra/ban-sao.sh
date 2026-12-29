#!/usr/bin/env bash
# Chạy typecheck hoặc e2e trên bản sao tạm của thư mục làm việc, không đụng tới bản dev đang mở.
#   ban-sao.sh typecheck
#   ban-sao.sh e2e [tham số của playwright]
set -euo pipefail

root=$(cd "$(dirname "$(readlink -f "$0")")/../../.." && pwd)
web=${WEB_PORT:-3299} game=${GAME_PORT:-2699}
mode=${1:-}
[[ $mode == typecheck || $mode == e2e ]] || { sed -n '2,4p' "$0"; exit 2; }
shift

copy=$(mktemp -d)
pids=()
cleanup() {
  # Mỗi server chạy trong nhóm tiến trình riêng, nên chỉ tắt đúng những gì script này mở.
  for pid in ${pids[@]+"${pids[@]}"}; do kill -- "-$pid" 2>/dev/null || true; done
  for pid in ${pids[@]+"${pids[@]}"}; do wait "$pid" 2>/dev/null || true; done
  rm -rf "$copy"
}
trap cleanup EXIT

tar -C "$root" --exclude=node_modules --exclude=.nuxt --exclude=.output --exclude=.git \
  --exclude=./apps/server/data --exclude=test-results --exclude=.dev-logs -cf - . | tar -C "$copy" -xf -
cd "$copy"
pnpm install --frozen-lockfile --prefer-offline --silent

if [[ $mode == typecheck ]]; then
  pnpm typecheck
  exit
fi

for port in "$web" "$game"; do
  if (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then echo "Cổng $port đang có người dùng, đổi WEB_PORT hoặc GAME_PORT" >&2; exit 1; fi
done
sed -i "s/127\.0\.0\.1:2567/127.0.0.1:$game/" apps/web/nuxt.config.ts
# Cùng các biến với webServer trong playwright.config.ts.
PORT=$game DATA_FILE=:memory: BOT_DELAY_MS=100 PAUSE_SCALE=0.2 NEXT_ROUND_MS=60000 TARGET_SCALE=0.4 MAX_REGISTERS=1000 \
  setsid pnpm --filter @game/server start >server.log 2>&1 &
pids+=($!)
setsid pnpm --filter @game/web exec nuxt dev --port "$web" >web.log 2>&1 &
pids+=($!)
for _ in $(seq 60); do
  curl -sf "http://localhost:$web/game/health" >/dev/null && curl -sf "http://localhost:$web/" >/dev/null && ready=1 && break
  sleep 1
done
[[ ${ready:-} ]] || { tail -20 server.log web.log >&2; exit 1; }
E2E_URL="http://localhost:$web" pnpm exec playwright test --output="$root/test-results/ban-sao-$web" "$@"
