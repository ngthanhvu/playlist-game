<script setup lang="ts">
import gsap from 'gsap'
import { coTuongSteps, pieceNames, type CoTuongMove, type CoTuongView } from '@game/core'
import type { RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView; view: CoTuongView }>()
const emit = defineEmits<{ move: [move: CoTuongMove]; back: []; start: []; lobby: [] }>()

const game = computed(() => props.view)
const mark = (seat: number) => (seat === game.value.red ? 'Đỏ' : 'Đen')
const side = computed(() => (game.value.red === game.value.you ? 1 : -1))
const cells = computed(() => Array.from({ length: 90 }, (_, i) => (side.value === 1 ? i : 89 - i)))
const picked = ref<number | null>(null)
const resigning = ref(false)
const mine = computed(() => game.value.turn === game.value.you)
const moves = computed(() => (mine.value ? coTuongSteps(game.value.board, side.value) : []))
const sources = computed(() => new Set(moves.value.map((m) => m.from)))
const targets = computed(() => new Set(moves.value.filter((m) => m.from === picked.value).map((m) => m.to)))
const piece = (cell: number) => game.value.board[cell]!
const label = (cell: number) => (piece(cell) ? pieceNames[Math.abs(piece(cell))] + (piece(cell) > 0 ? ' đỏ' : ' đen') : 'Trống')

/** Thứ tự hiển thị quân đã ăn (mạnh tới yếu) và số lượng ban đầu của mỗi phe. */
const CAPTURE_ORDER = [5, 6, 4, 3, 2, 7] as const
const INITIAL_COUNT: Record<number, number> = { 5: 2, 6: 2, 4: 2, 3: 2, 2: 2, 7: 5 }
/** Danh sách quân đối thủ mà `seat` đã ăn được. */
function capturedBy(seat: number) {
  const enemySign = seat === game.value.red ? -1 : 1
  const left = new Map<number, number>()
  for (const cell of game.value.board) {
    if (cell * enemySign > 0) left.set(Math.abs(cell), (left.get(Math.abs(cell)) ?? 0) + 1)
  }
  const eaten: { kind: number; red: boolean }[] = []
  for (const kind of CAPTURE_ORDER) {
    const missing = Math.max(0, INITIAL_COUNT[kind]! - (left.get(kind) ?? 0))
    for (let i = 0; i < missing; i++) eaten.push({ kind, red: enemySign > 0 })
  }
  return eaten
}
const capturedLabel = (list: { kind: number }[]) => `Đã ăn: ${list.map(({ kind }) => pieceNames[kind]).join(', ')}`

function reset() {
  picked.value = null
  resigning.value = false
}
watch([() => props.room.round, () => game.value.turn], reset)

function select(cell: number) {
  const move = moves.value.find((m) => m.from === picked.value && m.to === cell)
  if (move) {
    reset()
    emit('move', move)
  } else if (sources.value.has(cell)) {
    picked.value = picked.value === cell ? null : cell
  }
}

/** 14 giao điểm có dấu hoa tiêu (2 Pháo và 5 Tốt mỗi bên) trên tọa độ bàn 9×10. */
const MARKS: readonly [number, number][] = [
  [1, 2], [7, 2], [0, 3], [2, 3], [4, 3], [6, 3], [8, 3],
  [0, 6], [2, 6], [4, 6], [6, 6], [8, 6], [1, 7], [7, 7],
]
/** Vẽ 2–4 góc hoa tiêu quanh giao điểm (col, row), tránh vẽ tràn ra ngoài biên bàn. */
function markPath(col: number, row: number): string {
  const cx = col * 10 + 5
  const cy = row * 10 + 5
  const g = 1.1
  const l = 2.1
  const parts: string[] = []
  if (col > 0) {
    parts.push(`M${cx - g - l} ${cy - g}h${l}v-${l}`)
    parts.push(`M${cx - g - l} ${cy + g}h${l}v${l}`)
  }
  if (col < 8) {
    parts.push(`M${cx + g + l} ${cy - g}h-${l}v-${l}`)
    parts.push(`M${cx + g + l} ${cy + g}h-${l}v${l}`)
  }
  return parts.join('')
}

// --- Hiệu ứng trượt quân và báo chiếu ---
const root = useTemplateRef('root')
watch(
  () => (game.value.last ? `${props.room.round}:${game.value.last.from}-${game.value.last.to}` : ''),
  async (now) => {
    if (!now || !game.value.last) return
    const { from, to } = game.value.last
    await nextTick()
    const fromEl = root.value?.querySelector(`[data-cell="${from}"]`)
    const pieceEl = root.value?.querySelector(`[data-cell="${to}"] .piece`)
    if (fromEl && pieceEl && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const a = fromEl.getBoundingClientRect()
      const b = pieceEl.getBoundingClientRect()
      gsap.fromTo(
        pieceEl,
        { x: a.x + a.width / 2 - (b.x + b.width / 2), y: a.y + a.height / 2 - (b.y + b.height / 2), scale: 1.08 },
        { x: 0, y: 0, scale: 1, duration: 0.28, ease: 'power2.out', clearProps: 'transform' },
      )
    }
    if (game.value.check && !game.value.result) stamp('Chiếu!')
  },
)

// --- Đồng hồ tổng hai bên (mm:ss) ---
const now = ref(performance.now())
const receivedAt = ref(now.value)
watch(() => props.room, () => (receivedAt.value = now.value = performance.now()))
let ticker: ReturnType<typeof setInterval>
onMounted(() => (ticker = setInterval(() => (now.value = performance.now()), 200)))
onBeforeUnmount(() => clearInterval(ticker))

const hasClocks = computed(() => props.room.table?.clocks != null)
function clockMs(seat: number): number {
  const base = props.room.table?.clocks?.[seat] ?? 0
  if (props.room.status !== 'playing' || game.value.turn !== seat) return base
  return Math.max(0, base - (now.value - receivedAt.value))
}
function formatClock(ms: number): string {
  const totalSec = Math.ceil(ms / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

const hint = computed(() => {
  const { turn, result, check } = game.value
  if (result) return result.reason
  if (!mine.value) return 'Chờ ' + props.room.table!.seats[turn!]!.name + (check ? ' giải chiếu' : ' đi')
  if (resigning.value) return 'Bạn muốn chịu thua?'
  return (check ? 'Bị chiếu! ' : '') + (picked.value === null ? 'Chọn quân ' + mark(game.value.you) : 'Chọn điểm đến')
})

const showResult = useDelayedResult(() => game.value.result !== null, 1600)
const champions = computed(() => {
  const winner = game.value.result?.winner ?? null
  return winner === null ? [] : [winner]
})
const title = computed(() => {
  const winner = game.value.result?.winner ?? null
  return winner === null ? 'Hòa' : winner === game.value.you ? 'Bạn thắng' : 'Bạn thua'
})
const rows = computed(() =>
  (game.value.result?.scores ?? []).map((score, seat) => ({ seat, score, note: `Cầm ${mark(seat)}` })).sort((a, b) => b.score - a.score),
)
</script>

<template>
  <div ref="root">
    <TableFrame
      class="xiangqi" :room="room" :you="game.you" :active="game.turn === null ? [] : [game.turn]"
      :hint="hint" :champions="champions" @back="emit('back')"
    >
      <template #seat="{ seat }">
        <div class="side-info">
          <span class="side-piece" :title="`Cầm quân ${mark(seat)}`">
            <CoTuongPiece :kind="1" :red="seat === game.red" badge />
          </span>
          <div v-if="capturedBy(seat).length" class="tray" role="img" :aria-label="capturedLabel(capturedBy(seat))">
            <span v-for="(item, i) in capturedBy(seat)" :key="`${item.kind}-${i}`" class="eaten" :title="pieceNames[item.kind]">
              <CoTuongPiece :kind="item.kind" :red="item.red" badge />
            </span>
          </div>
        </div>
      </template>
      <template v-if="hasClocks" #bet="{ seat }">
        <span
          class="chess-clock"
          :class="{ running: room.status === 'playing' && game.turn === seat, low: clockMs(seat) <= 30_000 }"
          :aria-label="`Thời gian còn lại của ${room.table!.seats[seat]!.name}: ${formatClock(clockMs(seat))}`"
        >
          {{ formatClock(clockMs(seat)) }}
        </span>
      </template>

      <template #center>
        <div class="frame">
          <div class="board" role="group" aria-label="Bàn cờ tướng">
            <svg viewBox="0 0 90 100" aria-hidden="true">
              <!-- Khung viền đôi ngoài bàn -->
              <rect x="3.5" y="3.5" width="83" height="93" fill="none" stroke="#6d3518" stroke-width="0.7" rx="0.6" />
              <!-- Lưới đường kẻ bàn cờ -->
              <g stroke="#783d1e" stroke-width="0.34" fill="none">
                <path v-for="n in 10" :key="n" :d="`M5 ${n * 10 - 5}h80`" />
                <path v-for="n in 9" :key="'v' + n" :d="`M${n * 10 - 5} 5v40m0 10v40`" />
                <path d="M5 45v10M85 45v10M35 5l20 20m-20 0 20-20M35 75l20 20m-20 0 20-20" />
              </g>
              <!-- 14 dấu hoa tiêu ở vị trí Pháo và Tốt -->
              <g stroke="#783d1e" stroke-width="0.36" fill="none">
                <path v-for="([c, r], i) in MARKS" :key="i" :d="markPath(c, r)" />
              </g>
              <!-- Sông Sở Hà Hán Giới -->
              <rect x="5.2" y="45.2" width="79.6" height="9.6" fill="#d9a157" fill-opacity="0.22" />
              <g fill="#6d3518" fill-opacity="0.82" font-size="3.3" font-weight="800" text-anchor="middle" letter-spacing="1.2">
                <text x="25" y="51.2">SỞ HÀ</text>
                <text x="65" y="51.2">HÁN GIỚI</text>
              </g>
            </svg>

            <button
              v-for="cell in cells" :key="cell" :data-cell="cell"
              :disabled="resigning || (!sources.has(cell) && !targets.has(cell))"
              :aria-label="`${label(cell)}, hàng ${Math.floor(cell / 9) + 1} cột ${cell % 9 + 1}`"
              :class="{
                picked: picked === cell,
                target: targets.has(cell),
                'last-from': game.last?.from === cell,
                'last-to': game.last?.to === cell,
                danger: game.check && piece(cell) === (game.turn === game.red ? 1 : -1),
              }"
              @click="select(cell)"
            >
              <span v-if="piece(cell)" class="piece">
                <CoTuongPiece :kind="Math.abs(piece(cell))" :red="piece(cell) > 0" />
              </span>
            </button>
          </div>
        </div>
      </template>

      <template #actions>
        <span
          v-if="hasClocks"
          class="chess-clock mine-clock"
          :class="{ running: room.status === 'playing' && mine, low: clockMs(game.you) <= 30_000 }"
          :aria-label="`Thời gian còn lại của bạn: ${formatClock(clockMs(game.you))}`"
        >
          {{ formatClock(clockMs(game.you)) }}
        </span>
        <button v-if="mine && !resigning" class="btn plain" @click="resigning = true">Đầu hàng</button>
        <template v-if="resigning">
          <button class="btn plain" @click="reset">Hủy</button>
          <button class="btn hot" @click="emit('move', { type: 'resign' })">Chịu thua</button>
        </template>
      </template>

      <template #hand>
        <div v-if="capturedBy(game.you).length" class="tray mine-tray" role="img" :aria-label="capturedLabel(capturedBy(game.you))">
          <span v-for="(item, i) in capturedBy(game.you)" :key="`${item.kind}-${i}`" class="eaten" :title="pieceNames[item.kind]">
            <CoTuongPiece :kind="item.kind" :red="item.red" badge />
          </span>
        </div>
      </template>
    </TableFrame>

    <ResultPanel
      v-if="game.result && showResult" :room="room" :you="game.you" :title="title" :rows="rows" :champions="champions" again="Ván mới"
      @start="emit('start')" @lobby="emit('lobby')"
    />
  </div>
</template>

<style scoped>
.xiangqi :deep(.center) { container-type: size; align-self: stretch; }

/* Khung gỗ gụ dày dặn kiểu Hội Làng, mặt bàn gỗ sáng có vân nhẹ. */
.frame {
  display: grid;
  place-items: center;
  width: min(98cqw, 88cqh);
  aspect-ratio: 9 / 10;
  padding: clamp(5px, 1.1vmin, 10px);
  border-radius: 14px;
  background: linear-gradient(155deg, #8b4726, #5e2c15 55%, #461f0d);
  box-shadow:
    inset 0 1px 0 rgb(255 220 160 / 32%),
    0 8px 0 #341508,
    0 20px 36px rgb(6 18 34 / 55%);
}
.board {
  position: relative;
  display: grid;
  grid-template: repeat(10, minmax(0, 1fr)) / repeat(9, minmax(0, 1fr));
  width: 100%;
  height: 100%;
  container-type: inline-size;
  border-radius: 7px;
  background:
    repeating-linear-gradient(90deg, rgb(120 60 20 / 3.5%) 0 3px, transparent 3px 11px),
    radial-gradient(ellipse at 50% 45%, #fae0a8, #e8b972 78%, #dca357);
  box-shadow: inset 0 0 0 1px rgb(100 48 20 / 45%), inset 0 2px 8px rgb(80 35 10 / 22%);
}
svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }

button[data-cell] {
  position: relative;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  background: none;
  opacity: 1;
}
button[data-cell]:enabled { cursor: pointer; }
button[data-cell]:focus-visible { z-index: 2; outline: 2px solid var(--gold); outline-offset: -2px; border-radius: 50%; }

/* Vùng đặt quân cờ trên giao điểm và huy hiệu quân bên cạnh ghế. */
.piece {
  position: relative;
  display: block;
  width: 9.8cqw;
  aspect-ratio: 1;
  border-radius: 50%;
  transition: transform 0.16s ease, filter 0.16s ease;
}
.side-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  max-width: 100%;
}
.side-piece {
  flex: none;
  display: block;
  width: max(40px, var(--mini));
  aspect-ratio: 1;
  border-radius: 50%;
}

/* Khay quân đã ăn bên cạnh bàn cờ. */
.tray {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px;
  max-width: 184px;
  padding: 6px 8px;
  border-radius: 12px;
  background: rgb(10 22 36 / 48%);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 12%);
}
.mine-tray {
  margin: 10px auto 0;
}
.eaten {
  flex: none;
  display: block;
  width: 28px;
  aspect-ratio: 1;
  border-radius: 50%;
}

/* Đồng hồ đếm ngược tổng hai bên. */
.chess-clock {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 9px;
  border-radius: 8px;
  background: rgb(255 255 255 / 12%);
  color: rgb(255 255 255 / 85%);
  font-size: 14px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.03em;
}
.chess-clock.running {
  background: var(--gold);
  color: var(--ink);
}
.chess-clock.low {
  background: var(--red);
  color: #fff;
}
.chess-clock.running.low {
  animation: check-pulse 0.6s ease-in-out infinite alternate;
}
.mine-clock {
  align-self: center;
  min-height: 40px;
  padding: 0 14px;
  border-radius: 12px;
  background: var(--night);
  font-size: 18px;
}

/* Đánh dấu nước vừa đi tinh tế thay vì tô vuông cả ô. */
.last-from::before {
  content: '';
  position: absolute;
  width: 3.4cqw;
  aspect-ratio: 1;
  border-radius: 50%;
  border: 2px solid rgb(255 197 61 / 95%);
  background: rgb(255 197 61 / 35%);
  box-shadow: 0 0 8px rgb(255 197 61 / 65%);
}
.last-to .piece {
  box-shadow: 0 0 0 2.5px var(--gold), 0 0 14px rgb(255 197 61 / 80%);
}

/* Quân đang chọn: nhấc nhẹ lên khỏi bàn cùng vòng sáng vàng kim. */
.picked { z-index: 2; }
.picked .piece {
  transform: translateY(-4px) scale(1.08);
  box-shadow: 0 0 0 3px var(--gold), 0 10px 18px rgb(20 8 0 / 50%);
}

/* Tướng đang bị chiếu: vòng đỏ nhấp nháy quanh quân Tướng. */
.danger .piece {
  box-shadow: 0 0 0 3.5px var(--red), 0 0 18px rgb(221 47 74 / 92%);
  animation: check-pulse 0.7s ease-in-out infinite alternate;
}
@keyframes check-pulse {
  to { transform: scale(1.06); }
}

/* Ô có thể đi tới: chấm xanh ngọc gọn trên giao điểm; ô ăn được có vòng ngắm quanh quân địch. */
.target::after {
  content: '';
  position: absolute;
  width: 3.1cqw;
  aspect-ratio: 1;
  border-radius: 50%;
  background: #138a63;
  border: 2px solid #fffaf0;
  box-shadow: 0 2px 5px rgb(0 0 0 / 35%);
  transition: transform 0.14s ease;
}
.target:has(.piece)::after {
  width: 10.6cqw;
  background: none;
  border: 3px solid var(--red);
  box-shadow: 0 0 10px rgb(221 47 74 / 65%);
}

@media (hover: hover) {
  button[data-cell]:enabled:not(.picked):hover .piece { transform: translateY(-2px); }
  button[data-cell].target:hover::after { transform: scale(1.22); }
}
@media (prefers-reduced-motion: reduce) {
  .piece, .danger .piece { animation: none; transition: none; }
}

/* Điện thoại dọc: thanh dưới gọn lại, nhường chỗ cho bàn cờ. */
@media (max-width: 899px) and (min-height: 501px) {
  .xiangqi { row-gap: 10px; }
  .xiangqi :deep(.bar) { margin-bottom: 0; min-height: 88px; }
  .xiangqi :deep(.seat) { --avatar: 34px; flex-direction: row; justify-content: center; }
  .xiangqi :deep(.box) { flex: 0 1 160px; }
  .side-info { flex-direction: row; gap: 6px; }
  .tray { flex-wrap: nowrap; max-width: 100%; gap: 0; padding: 3px 6px; }
  .tray .eaten { width: 22px; }
  .tray .eaten + .eaten { margin-left: -5px; }
  .mine-tray { margin-top: 4px; }
}

/* Màn thấp: bàn cờ chiếm hết chiều cao, đối thủ bên trái, mình bên phải. */
@media (min-width: 600px) and (max-height: 500px) {
  .xiangqi.table { grid-template-columns: 150px minmax(0, 1fr) 170px; grid-template-rows: minmax(0, 1fr); column-gap: 10px; }
  .xiangqi.table :deep(.opponents) { grid-area: 1 / 1; align-content: center; width: auto; margin: 0; }
  .xiangqi.table :deep(.center) { grid-area: 1 / 2; }
  .xiangqi.table :deep(.mine) { grid-area: 1 / 3; align-self: center; }
  .xiangqi :deep(.bar) { grid-template-columns: minmax(0, 1fr); width: 100%; margin: 0; }
  .xiangqi :deep(.hint) { grid-area: auto; }
  .xiangqi :deep(.actions) { flex-wrap: wrap; justify-content: stretch; min-height: 44px; }
  .xiangqi :deep(.actions .btn) { flex: 1; white-space: normal; }
  .tray { max-width: 144px; gap: 2px; padding: 4px 5px; }
  .tray .eaten { width: 20px; }
  .mine-tray { margin-top: 6px; }
}

/* Máy tính: đối thủ ngồi bên trái thay vì phía trên, để bàn cờ cao hết cỡ. */
@media (min-width: 900px) and (min-height: 501px) {
  .xiangqi.table { grid-template-columns: 240px minmax(0, 1fr) 240px; grid-template-rows: minmax(0, 1fr); }
  .xiangqi.table :deep(.across) { grid-area: 1 / 1; align-self: center; }
  .xiangqi.table :deep(.across .seat) { display: flex; flex-direction: column; }
  .xiangqi.table :deep(.center) { grid-area: 1 / 2; }
  .xiangqi.table :deep(.mine) { grid-area: 1 / 3; align-self: center; }
  .xiangqi :deep(.bar) { grid-template-columns: minmax(0, 1fr); width: 100%; margin: 0; gap: 14px; }
  .xiangqi :deep(.hint) { grid-area: auto; min-height: 48px; }
  .xiangqi :deep(.me) { justify-content: center; }
  .xiangqi :deep(.actions) { justify-content: center; min-height: 52px; }
}
</style>
