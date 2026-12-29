<script setup lang="ts">
import { OAQ_CELLS, OAQ_SIDE, cellPoints, isQuanCell, ownerOf, sow, sowTiming, type OAnQuanMove, type OAnQuanView } from '@game/core'
import type { RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView; view: OAnQuanView }>()
const emit = defineEmits<{ move: [move: OAnQuanMove]; back: []; start: []; lobby: [] }>()

const game = computed(() => props.view)
const nameOf = (seat: number) => (seat === game.value.you ? 'Bạn' : props.room.table!.seats[seat]!.name)

const root = useTemplateRef('root')

// --- Chiếu lại từng bước rải ---

const snapshot = () => ({ dan: [...game.value.dan], quan: [...game.value.quan], captured: [...game.value.captured] })
/** Bàn đang hiện trên màn hình, đi sau bàn thật trong lúc chiếu. */
const shown = ref(snapshot())
const hot = ref<{ cell: number; type: string } | null>(null)
const animating = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

function finish() {
  clearTimeout(timer)
  animating.value = false
  hot.value = null
  shown.value = snapshot()
}
function replay() {
  finish()
  const { last, young } = game.value
  if (!last || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const { steps } = sow(last.before, last.cell, last.dir, young)
  const timing = sowTiming(steps)
  animating.value = true
  shown.value = { dan: [...last.before.dan], quan: [...last.before.quan], captured: [...last.scoreBefore] }
  const next = (i: number) => {
    const one = steps[i]
    if (!one) return finish()
    const board = shown.value
    if (one.type === 'drop') board.dan[one.cell]!++
    else board.dan[one.cell] = 0
    if (one.type === 'capture') {
      if (board.quan[one.cell]) stamp('Ăn quan!')
      board.quan[one.cell] = false
      const seat = last.player === game.value.you ? '.eaten' : `[data-seat="${last.player}"]`
      toss('stone', root.value?.querySelector(`[data-cell="${one.cell}"]`), root.value?.querySelector(seat), one.points)
      board.captured[last.player]! += one.points
    }
    hot.value = { cell: one.cell, type: one.type }
    timer = setTimeout(() => next(i + 1), timing.of(one))
  }
  next(0)
}
watch(() => `${props.room.round}/${game.value.count}`, () => {
  picked.value = null
  replay()
})
onBeforeUnmount(() => clearTimeout(timer))

// --- Bàn cờ, xoay sao cho hàng của mình ở dưới ---

const seen = (i: number) => (i + 6 * game.value.you) % OAQ_CELLS
const mineRow = computed(() => Array.from({ length: OAQ_SIDE }, (_, i) => seen(i)))
const theirRow = computed(() => Array.from({ length: OAQ_SIDE }, (_, i) => seen(10 - i)))
const layout = computed(() => [
  { cell: seen(11), area: 'left' },
  ...theirRow.value.map((cell, i) => ({ cell, area: `1 / ${i + 2}` })),
  ...mineRow.value.map((cell, i) => ({ cell, area: `2 / ${i + 2}` })),
  { cell: seen(5), area: 'right' },
])
const place = (area: string) =>
  area === 'left' ? { gridArea: '1 / 1 / 3 / 2' } : area === 'right' ? { gridArea: '1 / 7 / 3 / 8' } : { gridArea: area }

const myTurn = computed(() => game.value.turn === game.value.you && !animating.value)
const active = computed(() => (game.value.turn === null || animating.value ? [] : [game.value.turn]))
const canPick = (cell: number) => myTurn.value && ownerOf(cell) === game.value.you && shown.value.dan[cell]! > 0
const label = (cell: number) => {
  const dan = shown.value.dan[cell]!
  if (isQuanCell(cell)) return `Ô quan ${cell === seen(11) ? 'trái' : 'phải'}, ${shown.value.quan[cell] ? 'còn quan, ' : ''}${dan} dân`
  const own = ownerOf(cell) === game.value.you
  const at = (own ? mineRow : theirRow).value.indexOf(cell) + 1
  return `Ô ${at} của ${own ? 'bạn' : nameOf(1 - game.value.you)}, ${dan} dân`
}

const picked = ref<number | null>(null)
const pick = (cell: number) => {
  if (canPick(cell)) picked.value = picked.value === cell ? null : cell
}
function spread(dir: 1 | -1) {
  if (picked.value === null || !myTurn.value) return
  emit('move', { type: 'sow', cell: picked.value, dir })
  picked.value = null
}
function onKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || picked.value === null) return
  if (event.key === 'ArrowLeft') spread(-1)
  if (event.key === 'ArrowRight') spread(1)
}
onMounted(() => addEventListener('keydown', onKey))
onBeforeUnmount(() => removeEventListener('keydown', onKey))

const hint = computed(() => {
  const { turn, result, last } = game.value
  if (animating.value) return `${nameOf(last!.player)} đang rải…`
  if (result) return 'Hết quan, tàn dân, thu quân, kéo về'
  if (turn !== game.value.you) return `Chờ ${nameOf(turn!)}`
  if (picked.value !== null) return 'Rải sang bên nào?'
  return last?.refilled === game.value.you ? 'Bạn hết dân nên bỏ ra 5 dân. Chọn ô để rải' : 'Chọn một ô của bạn'
})
const eaten = (seat: number) => {
  const points = shown.value.captured[seat]!
  return points < 0 ? `nợ ${-points} điểm` : `ăn ${points} điểm`
}

// --- Kết quả ---
const showResult = useDelayedResult(() => game.value.result !== null && !animating.value, 1200)
const champions = computed(() => {
  const winner = animating.value ? null : (game.value.result?.winner ?? null)
  return winner === null ? [] : [winner]
})
const title = computed(() => {
  const winner = game.value.result?.winner ?? null
  return winner === null ? 'Hòa' : winner === game.value.you ? 'Bạn thắng' : 'Bạn thua'
})
const rows = computed(() =>
  (game.value.result?.scores ?? [])
    .map((score, seat) => ({ seat, score, note: `${game.value.captured[seat]} điểm` }))
    .sort((a, b) => game.value.captured[b.seat]! - game.value.captured[a.seat]!),
)
</script>

<template>
  <div ref="root">
    <TableFrame class="oaq" :room="room" :you="game.you" :active="active" :hint="hint" :champions="champions" @back="emit('back')">
      <template #bet="{ seat }"><span>{{ eaten(seat) }}</span></template>

      <template #center>
        <div class="board" role="group" aria-label="Bàn ô ăn quan">
          <component
            :is="ownerOf(cell) === game.you ? 'button' : 'div'" v-for="{ cell, area } in layout" :key="cell"
            class="cell" :class="[area, hot?.cell === cell && hot.type, { own: ownerOf(cell) === game.you, quan: isQuanCell(cell), ready: canPick(cell), picked: picked === cell }]"
            :style="place(area)" :data-cell="cell" :aria-label="label(cell)"
            :role="ownerOf(cell) === game.you ? undefined : 'img'"
            :aria-pressed="ownerOf(cell) === game.you ? picked === cell : undefined"
            :disabled="ownerOf(cell) === game.you ? !canPick(cell) : undefined"
            @click="pick(cell)"
          >
            <OAnQuanCell :dan="shown.dan[cell]!" :quan="shown.quan[cell]!" />
            <span class="count">{{ cellPoints(shown, cell) }}</span>
          </component>
        </div>
      </template>

      <template #actions>
        <template v-if="myTurn">
          <button class="btn way" :disabled="picked === null" aria-label="Rải sang trái" aria-keyshortcuts="ArrowLeft" @click="spread(-1)">← Trái</button>
          <button class="btn way" :disabled="picked === null" aria-label="Rải sang phải" aria-keyshortcuts="ArrowRight" @click="spread(1)">Phải →</button>
        </template>
      </template>

      <template #hand><p class="eaten">Bạn {{ eaten(game.you) }}</p></template>
    </TableFrame>

    <ResultPanel
      v-if="game.result && showResult" :room="room" :you="game.you" :title="title" :rows="rows" :champions="champions" again="Ván mới"
      @start="emit('start')" @lobby="emit('lobby')"
    />
  </div>
</template>

<style scoped>
/* Giữa bàn cao hết chỗ còn lại, để chiều cao 100% của bàn cờ có nghĩa. */
.oaq :deep(.center) { align-content: stretch; }

/* Bàn vẽ phấn trên sân gạch tàu. */
.board {
  --chalk: rgb(255 253 245 / 85%);
  display: grid;
  grid-template: repeat(2, minmax(0, 1fr)) / 1.15fr repeat(5, minmax(0, 1fr)) 1.15fr;
  width: min(100%, 860px);
  height: 100%;
  min-height: 0;
  max-height: min(340px, 44vw + 60px);
  align-self: center;
  border: 3px solid var(--chalk);
  border-radius: 90px;
  overflow: hidden;
  background:
    linear-gradient(rgb(255 220 180 / 9%), rgb(0 0 0 / 14%)),
    repeating-linear-gradient(0deg, rgb(60 15 10 / 28%) 0 2px, transparent 2px 34px),
    repeating-linear-gradient(90deg, rgb(60 15 10 / 28%) 0 2px, transparent 2px 34px),
    #a5472c;
  box-shadow: 0 9px 0 #5d2114, 0 26px 38px rgb(40 8 30 / 45%);
  color: #fff;
}
.cell { position: relative; display: grid; grid-template-rows: minmax(0, 1fr) auto; justify-items: center; min-width: 0; min-height: 0; padding: 4px 2px 3px; border: 0; background: none; color: inherit; transition: background-color 0.15s; }
.cell:not(.left) { border-left: 2px solid var(--chalk); }
.cell:not(.quan):not(.own) { border-bottom: 2px solid var(--chalk); }
/* Dồn vào giữa để góc bo không cắt mất số. */
.cell.quan { grid-template-rows: 1fr minmax(0, 3fr) auto 1fr; }
.cell.quan > :first-child { grid-row: 2; }
.cell.quan > .count { grid-row: 3; }
.count { min-width: 26px; padding: 0 5px; border-radius: 7px; background: rgb(35 8 20 / 72%); font-weight: 800; font-size: 15px; line-height: 22px; text-align: center; font-variant-numeric: tabular-nums; }
.own:disabled { cursor: default; }
.ready { background: rgb(255 197 61 / 26%); }
.picked { background: var(--green); }
.take { background: rgb(40 10 5 / 50%); }
.drop { background: rgb(255 235 200 / 30%); }
.capture { background: var(--gold); animation: flash 0.3s ease-out; }
@keyframes flash { from { background: #fff; } }
.own:focus-visible { outline: 3px solid var(--paper); outline-offset: -5px; }
@media (hover: hover) {
  .ready:not(.picked):hover { background: rgb(255 197 61 / 48%); }
}
.way { padding: 0 16px; white-space: nowrap; }
.eaten { font-size: 18px; font-weight: 800; text-align: center; }
@media (min-width: 600px) and (max-height: 500px) {
  .board { border-radius: 60px; }
  .eaten { margin-top: -8px; font-size: 16px; }
}
</style>
