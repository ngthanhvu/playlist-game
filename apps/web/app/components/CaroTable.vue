<script setup lang="ts">
import { CARO_CELLS, CARO_SIZE, caroBoard, type CaroMove, type CaroView } from '@game/core'
import type { RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView; view: CaroView }>()
const emit = defineEmits<{ move: [move: CaroMove]; back: []; start: []; lobby: [] }>()

const game = computed(() => props.view)
const nameOf = (seat: number) => (seat === game.value.you ? 'Bạn' : props.room.table!.seats[seat]!.name)
const isX = (seat: number) => seat === game.value.first
const mark = (seat: number) => (isX(seat) ? 'X' : 'O')
const board = computed(() => caroBoard(game.value))
const last = computed(() => game.value.moves.at(-1) ?? null)
const myTurn = computed(() => game.value.turn === game.value.you)
const active = computed(() => (game.value.turn === null ? [] : [game.value.turn]))

const hint = computed(() => {
  const { turn, result, you } = game.value
  if (result) return result.winner === null ? 'Hòa' : `${nameOf(result.winner)} thắng`
  if (!myTurn.value) return `Chờ ${nameOf(turn!)}, bạn cầm ${mark(you)}`
  return picked.value === null ? `Tới lượt bạn, cầm ${mark(you)}` : 'Chạm lại ô đó hoặc bấm Đánh'
})

// --- Đánh cờ ---

/** Ô trên điện thoại nhỏ hơn đầu ngón tay, nên chạm lần đầu chỉ để chọn, lần hai mới đánh. */
const picked = ref<number | null>(null)
watch(() => game.value.moves.length, () => (picked.value = null))

function place(cell: number) {
  if (!myTurn.value || board.value[cell] !== null) return
  picked.value = null
  emit('move', { type: 'place', cell })
}
function onCell(cell: number, event: MouseEvent) {
  if (!myTurn.value || board.value[cell] !== null) return
  // Chuột và bàn phím (pointerType rỗng) đủ chính xác để đánh luôn.
  const touch = (event as PointerEvent).pointerType === 'touch'
  if (!touch || picked.value === cell) place(cell)
  else picked.value = cell
}

/** Cả bàn chỉ chiếm một điểm dừng của phím Tab, bên trong đi bằng phím mũi tên. */
const focused = ref(Math.floor(CARO_CELLS / 2))
const cells = useTemplateRef<HTMLButtonElement[]>('cells')
function onArrow(event: KeyboardEvent) {
  const row = Math.floor(focused.value / CARO_SIZE)
  const col = focused.value % CARO_SIZE
  const next = {
    ArrowUp: row > 0 && focused.value - CARO_SIZE,
    ArrowDown: row < CARO_SIZE - 1 && focused.value + CARO_SIZE,
    ArrowLeft: col > 0 && focused.value - 1,
    ArrowRight: col < CARO_SIZE - 1 && focused.value + 1,
  }[event.key]
  if (next === undefined) return
  event.preventDefault()
  if (next === false) return
  focused.value = next
  cells.value?.find((button) => button.dataset.cell === String(next))?.focus()
}
const label = (owner: number | null, cell: number) =>
  `Hàng ${Math.floor(cell / CARO_SIZE) + 1} cột ${(cell % CARO_SIZE) + 1}, ${owner === null ? 'trống' : mark(owner)}`

// --- Kết quả ---

const showResult = useDelayedResult(() => game.value.result !== null, 1600)

/** Hai đầu của nét gạch qua hàng thắng, tính theo ô. */
const strike = computed(() => {
  const line = game.value.line
  if (!line) return null
  const at = (cell: number) => ({ x: (cell % CARO_SIZE) + 0.5, y: Math.floor(cell / CARO_SIZE) + 0.5 })
  return { from: at(line[0]!), to: at(line.at(-1)!) }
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
  <div>
    <TableFrame class="caro" :room="room" :you="game.you" :active="active" :hint="hint" @back="emit('back')">
      <template #seat="{ seat }"><span class="side-mark"><CaroMark :x="isX(seat)" /></span></template>

      <template #center>
        <div class="board" role="group" aria-label="Bàn cờ" :class="{ playable: myTurn }" @keydown="onArrow">
          <button
            v-for="(owner, cell) in board" :key="cell" ref="cells" class="cell" :data-cell="cell"
            :class="{ last: cell === last, win: game.line?.includes(cell), picked: cell === picked }"
            :tabindex="cell === focused ? 0 : -1" :aria-label="label(owner, cell)" :aria-disabled="!myTurn || owner !== null"
            @focus="focused = cell" @click="onCell(cell, $event)"
          >
            <CaroMark v-if="owner !== null" :x="isX(owner)" />
            <CaroMark v-else-if="cell === picked" class="ghost" :x="isX(game.you)" />
          </button>
          <svg v-if="strike" class="strike" viewBox="0 0 15 15" aria-hidden="true">
            <path :d="`M${strike.from.x} ${strike.from.y}L${strike.to.x} ${strike.to.y}`" pathLength="1" />
          </svg>
        </div>
      </template>

      <template #actions>
        <button v-if="game.result" class="btn" @click="showResult = true">Xem kết quả</button>
        <button v-else-if="picked !== null" class="btn" @click="place(picked)">Đánh</button>
      </template>
    </TableFrame>

    <ResultPanel
      v-if="game.result && showResult" :room="room" :you="game.you" :title="title" :rows="rows" again="Ván mới"
      @start="emit('start')" @lobby="emit('lobby')"
    >
      <button class="look" @click="showResult = false">Xem lại bàn cờ</button>
    </ResultPanel>
  </div>
</template>

<style scoped>
.side-mark { width: var(--mini); height: var(--mini); padding: 2px; border-radius: 8px; background: #fff; box-shadow: 0 3px 0 #9fb3c9; }

/* Giấy ô ly. Khung giữa là container để bàn cờ luôn vuông và vừa khít chỗ còn lại. */
.caro :deep(.center) { container-type: size; align-self: stretch; }
.board {
  display: grid;
  grid-template: repeat(15, minmax(0, 1fr)) / repeat(15, minmax(0, 1fr));
  width: min(100cqw, 100cqh);
  aspect-ratio: 1;
  position: relative;
  border-radius: 6px;
  border: 5px solid #fff;
  background: #fff;
  box-shadow: 0 0 0 1px #c9d6e6, 0 7px 0 #d5dfeb, 0 9px 0 #9fb3c9, 0 24px 34px rgb(6 20 45 / 45%);
}
.strike { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: #ffb800; stroke-width: 0.24; stroke-linecap: round; pointer-events: none; }
.strike path { stroke-dasharray: 1; animation: strike 0.5s 0.3s ease-in-out backwards; }
@keyframes strike { from { stroke-dashoffset: 1; } }
.cell { position: relative; min-width: 0; min-height: 0; padding: 0; border: 0; border-right: 1px solid #a9c4cf; border-bottom: 1px solid #a9c4cf; background: none; cursor: default; }
.cell:nth-child(15n) { border-right: 0; }
.cell:nth-child(n + 211) { border-bottom: 0; }
.cell:focus-visible { z-index: 1; outline-offset: -2px; }
.playable .cell[aria-disabled='false'] { cursor: pointer; }
.last { background: #fff0bd; }
.picked { background: #e3eefb; box-shadow: inset 0 0 0 2px var(--ink); }
.ghost { opacity: 0.55; }
.win { background: #ffe07a; animation: glow 0.5s 0.6s ease-in-out 4 alternate; }
@keyframes glow { to { background: #ffc53d; } }
@media (hover: hover) {
  .playable .cell[aria-disabled='false']:hover { background: #e3eefb; }
}
.look { min-height: 44px; padding: 0; border: 0; background: none; color: var(--green-deep); font-weight: 600; text-decoration: underline; }

/* Điện thoại dọc: thanh dưới gọn lại, nhường chỗ cho bàn cờ. */
@media (max-width: 899px) and (min-height: 501px) {
  .caro { row-gap: 10px; }
  .caro :deep(.bar) { margin-bottom: 0; min-height: 88px; }
  .caro :deep(.seat) { --avatar: 34px; flex-direction: row; justify-content: center; }
  .caro :deep(.box) { flex: 0 1 160px; }
}

/* Màn thấp: bàn cờ chiếm hết chiều cao, đối thủ bên trái, mình bên phải. */
@media (min-width: 600px) and (max-height: 500px) {
  .caro.table { grid-template-columns: 150px minmax(0, 1fr) 170px; grid-template-rows: minmax(0, 1fr); column-gap: 10px; }
  .caro.table :deep(.opponents) { grid-area: 1 / 1; align-content: center; width: auto; margin: 0; }
  .caro.table :deep(.center) { grid-area: 1 / 2; }
  .caro.table :deep(.mine) { grid-area: 1 / 3; align-self: center; }
  .caro :deep(.bar) { grid-template-columns: minmax(0, 1fr); width: 100%; margin: 0; }
  .caro :deep(.hint) { grid-area: auto; }
  .caro :deep(.actions) { flex-wrap: wrap; justify-content: stretch; min-height: 44px; }
  .caro :deep(.actions .btn) { flex: 1; white-space: normal; }
}

/* Máy tính: đối thủ ngồi bên trái thay vì phía trên, để bàn cờ cao hết cỡ. */
@media (min-width: 900px) and (min-height: 501px) {
  .caro.table { grid-template-columns: 240px minmax(0, 1fr) 240px; grid-template-rows: minmax(0, 1fr); }
  .caro.table :deep(.across) { grid-area: 1 / 1; align-self: center; }
  .caro.table :deep(.across .seat) { display: flex; flex-direction: column; }
  .caro.table :deep(.center) { grid-area: 1 / 2; }
  .caro.table :deep(.mine) { grid-area: 1 / 3; align-self: center; }
  .caro :deep(.bar) { grid-template-columns: minmax(0, 1fr); width: 100%; margin: 0; gap: 14px; }
  .caro :deep(.hint) { grid-area: auto; min-height: 48px; }
  .caro :deep(.me) { justify-content: center; }
  .caro :deep(.actions) { justify-content: center; min-height: 52px; }
}
</style>
