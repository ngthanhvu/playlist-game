<script setup lang="ts">
import {
  BIG_BLIND, SMALL_BLIND, cardLabel, evaluatePoker,
  type PokerAction, type PokerHandName, type PokerMove, type PokerView,
} from '@game/core'
import type { RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView; view: PokerView }>()
const emit = defineEmits<{ move: [move: PokerMove]; back: []; start: []; lobby: [] }>()

const HAND_NAMES: Record<PokerHandName, string> = {
  high: 'Mậu thầu', pair: 'Đôi', 'two-pair': 'Hai đôi', trips: 'Sám cô', straight: 'Sảnh',
  flush: 'Thùng', 'full-house': 'Cù lũ', quads: 'Tứ quý', 'straight-flush': 'Thùng phá sảnh',
}
const ACTION_NAMES: Record<PokerAction, string> = {
  fold: 'Bỏ bài', check: 'Xem', call: 'Theo', raise: 'Tố', blind: 'Blind',
}

const game = computed(() => props.view)
const nameOf = (seat: number) => (seat === game.value.you ? 'Bạn' : props.room.table!.seats[seat]!.name)
const myTurn = computed(() => game.value.turn === game.value.you)
const isAllIn = (seat: number) => !game.value.folded[seat] && game.value.stacks[seat] === 0

/** Trên bàn hiện chip còn lại; điểm của phòng chỉ cập nhật khi hết ván. */
const room = computed<RoomView>(() => {
  if (game.value.result) return props.room
  const table = props.room.table!
  const seats = table.seats.map((seat, i) => ({ ...seat, score: game.value.stacks[i]! }))
  return { ...props.room, table: { ...table, seats } }
})

const notes = computed(() =>
  game.value.stacks.map((_, seat) => {
    if (isAllIn(seat)) return 'Tất tay'
    const action = game.value.actions[seat]
    return action ? ACTION_NAMES[action] : undefined
  }),
)
const strength = computed(() =>
  game.value.board.length >= 3 ? HAND_NAMES[evaluatePoker([...game.value.hand, ...game.value.board]).name] : '',
)
const hint = computed(() => {
  const { you, turn, folded, toCall } = game.value
  if (folded[you]) return 'Bạn đã bỏ bài'
  if (myTurn.value) return toCall > 0 ? `Tới lượt bạn, theo ${toCall}?` : 'Tới lượt bạn'
  if (turn === null) return ''
  return isAllIn(you) ? 'Bạn đã tất tay' : `Chờ ${nameOf(turn)}`
})

// --- Tố ---
const raising = ref(false)
const amount = ref(0)
watch(myTurn, () => (raising.value = false))
const clamp = (value: number) => {
  const { min, max } = game.value.raise!
  return Math.min(max, Math.max(min, Math.round(value) || min))
}
const presets = computed(() => {
  const { raise, currentBet, pot, toCall } = game.value
  if (!raise) return []
  // Cỡ pot tính sau khi đã theo.
  const after = pot + toCall
  return [
    { label: '½ pot', to: clamp(currentBet + after / 2) },
    { label: 'Pot', to: clamp(currentBet + after) },
    { label: 'Tất tay', to: raise.max },
  ]
})
function openRaise() {
  amount.value = game.value.raise!.min
  raising.value = true
}
function confirmRaise() {
  if (!game.value.raise) return
  emit('move', { type: 'raise', to: clamp(amount.value) })
  raising.value = false
}
const fold = () => emit('move', { type: 'fold' })
const callOrCheck = () => emit('move', { type: game.value.toCall > 0 ? 'call' : 'check' })

function onKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || !myTurn.value) return
  const key = event.key.toLowerCase()
  if (key === 'escape') raising.value = false
  if (raising.value || (event.target as HTMLElement).closest('input')) return
  if (key === 'c') callOrCheck()
  else if (key === 'f') fold()
  else if (key === 'r' && game.value.raise) openRaise()
}
onMounted(() => addEventListener('keydown', onKey))
onBeforeUnmount(() => removeEventListener('keydown', onKey))

const root = useTemplateRef('root')
watch(
  () => game.value.board.length,
  async (now, before) => {
    await nextTick()
    if (now > before) dealIn([...(root.value?.querySelectorAll('.center .board .card') ?? [])].slice(before))
  },
)
const allIn = computed(() => game.value.stacks.filter((_, seat) => isAllIn(seat)).length)
watch(allIn, (now, before) => {
  if (now > before && !game.value.result) stamp('Tất tay!')
})
const showResult = useDelayedResult(() => game.value.result !== null, 1900)
const deal = () => dealIn(root.value?.querySelectorAll('.own .card'))
watch(() => props.room.round, () => nextTick(deal))
onMounted(deal)

// --- Kết quả ---
const change = (seat: number) => game.value.stacks[seat]! - startOf(seat)
/** Chip đầu ván = chip hiện có trừ phần thắng thua; server cộng điểm đúng bằng chênh lệch này. */
const startStacks = ref<number[]>([])
watch(
  () => props.room.round,
  () => (startStacks.value = []),
  { flush: 'sync' },
)
watch(
  game,
  (now) => {
    // Lúc chưa hết ván, điểm của phòng vẫn là chip đầu ván.
    if (!now.result) startStacks.value = props.room.table!.seats.map((seat) => seat.score)
  },
  { immediate: true, flush: 'sync' },
)
const startOf = (seat: number) => startStacks.value[seat] ?? game.value.stacks[seat]!

const title = computed(() => {
  const mine = change(game.value.you)
  if (game.value.result?.pots.some((pot) => pot.winners.includes(game.value.you))) return mine > 0 ? 'Bạn thắng' : 'Chia pot'
  return `${nameOf(game.value.result?.pots[0]?.winners[0] ?? 0)} thắng`
})
const potLines = computed(() =>
  (game.value.result?.pots ?? []).map((pot, i) => {
    const label = i === 0 ? 'Pot chính' : `Pot phụ ${i}`
    const hand = pot.hand ? ` (${HAND_NAMES[pot.hand]})` : ''
    return `${label} ${pot.amount}: ${pot.winners.map(nameOf).join(', ')}${hand}`
  }),
)
const rows = computed(() => {
  const { result, stacks, folded } = game.value
  if (!result) return []
  return stacks
    .map((_, seat) => ({
      seat,
      score: change(seat),
      note: result.names[seat] ? HAND_NAMES[result.names[seat]!] : folded[seat] ? 'Bỏ bài' : '',
    }))
    .sort((a, b) => b.score - a.score)
})
</script>

<template>
  <div ref="root">
    <TableFrame
      :room="room" :you="game.you" :active="game.turn === null ? [] : [game.turn]" :hint="hint"
      :notes="notes" :dim="game.folded" :bets="game.bets" :gains="game.stacks.map((_, seat) => change(seat))"
      @back="emit('back')"
    >
      <template #seat="{ seat }">
        <MiniCards v-if="!game.folded[seat]" :count="2" :faces="game.result?.shown[seat]" />
      </template>
      <template #bet="{ seat }">
        <span v-if="seat === game.button || game.bets[seat]" class="bet" :class="{ 'has-bet': game.bets[seat] && !isAllIn(seat) }">
          <span v-if="seat === game.button" class="button" title="Dealer">D</span>
          <template v-if="game.bets[seat]">cược {{ game.bets[seat] }}</template>
        </span>
      </template>

      <template #center>
        <p :key="game.pot" class="total-pot">Pot {{ game.pot }} <span class="blinds">blind {{ SMALL_BLIND }}/{{ BIG_BLIND }}</span></p>
        <div class="board" role="img" :aria-label="`Bài chung: ${game.board.map(cardLabel).join(' ') || 'chưa mở'}`">
          <PlayingCard v-for="card in game.board" :key="card" :card="card" />
          <span v-for="i in 5 - game.board.length" :key="`slot-${i}`" class="slot" />
        </div>
      </template>

      <template #actions>
        <div v-if="raising && game.raise" class="raise">
          <input v-model.number="amount" type="range" :min="game.raise.min" :max="game.raise.max" step="1" aria-label="Mức tố" />
          <div class="presets">
            <button v-for="preset in presets" :key="preset.label" class="btn plain" @click="amount = preset.to">{{ preset.label }}</button>
          </div>
          <div class="presets">
            <button class="btn plain" @click="raising = false">Thôi</button>
            <button class="btn wide" @click="confirmRaise">
              {{ clamp(amount) === game.raise.max ? 'Tất tay' : 'Tố lên' }} {{ clamp(amount) }}
            </button>
          </div>
        </div>
        <template v-else>
          <button class="btn plain" :disabled="!myTurn" aria-keyshortcuts="F" @click="fold">Bỏ bài <kbd>F</kbd></button>
          <button class="btn plain" :disabled="!myTurn" aria-keyshortcuts="C" @click="callOrCheck">
            {{ game.toCall > 0 ? `Theo ${game.toCall}` : 'Xem' }} <kbd>C</kbd>
          </button>
          <button class="btn" :disabled="!game.raise" aria-keyshortcuts="R" @click="openRaise">Tố <kbd>R</kbd></button>
        </template>
      </template>

      <template #hand>
        <div class="own" :class="{ out: game.folded[game.you] }">
          <div class="info">
            <span v-if="game.you === game.button" class="button dark" title="Dealer">D</span>
            <span v-if="game.bets[game.you]">Cược {{ game.bets[game.you] }}</span>
          </div>
          <div class="cards" role="img" :aria-label="`Bài của bạn: ${game.hand.map(cardLabel).join(' ')}`">
            <PlayingCard v-for="card in game.hand" :key="card" :card="card" />
          </div>
          <strong class="info">{{ strength }}</strong>
        </div>
      </template>
    </TableFrame>

    <ResultPanel
      v-if="game.result && showResult" :room="props.room" :you="game.you" :title="title" :rows="rows"
      @start="emit('start')" @lobby="emit('lobby')"
    >
      <div v-if="game.board.length" class="board small">
        <PlayingCard v-for="card in game.board" :key="card" :card="card" />
      </div>
      <p v-for="line in potLines" :key="line" class="pot">{{ line }}</p>
      <template #cards="{ seat }">
        <PlayingCard v-for="card in game.result.shown[seat] ?? []" :key="card" :card="card" />
      </template>
    </ResultPanel>
  </div>
</template>

<style scoped>
p { font-weight: 800; font-size: 20px; text-align: center; }
.total-pot { animation: bump 0.35s ease-out; }
@keyframes bump { 40% { transform: scale(1.18); } }
.blinds { font-size: 14px; font-weight: 400; }
.bet { display: flex; align-items: center; justify-content: center; gap: 5px; font-weight: 800; }
.button { display: inline-grid; place-items: center; flex: none; width: 18px; height: 18px; border-radius: 50%; background: var(--gold); color: var(--ink); font-size: 12px; font-weight: 800; }
.board { --cw: clamp(50px, 15vw, 70px); display: flex; gap: 6px; }
.board.small { --cw: 42px; gap: 4px; }
.pot { margin-top: 6px; font-size: 15px; font-weight: 600; text-align: left; }
.slot { width: var(--cw); height: calc(var(--cw) * 1.42); border: 2px dashed rgb(255 255 255 / 42%); border-radius: calc(var(--cw) * 0.1); }

.own { --cw: clamp(66px, 19vw, 92px); display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 14px; }
.own.out .cards { opacity: 0.45; }
.cards { display: flex; gap: 6px; }
.info { display: flex; align-items: center; gap: 8px; font-weight: 600; }
.info:first-child { justify-content: end; }

.raise { display: grid; gap: 8px; width: min(100vw - 24px, 330px); }
.raise input { width: 100%; height: 36px; margin: 0; accent-color: var(--gold); }
.presets { display: flex; gap: 8px; }
.presets .btn { flex: 1; padding: 0 8px; white-space: nowrap; }
.presets .wide { flex: 2; }

@media (max-width: 599px) {
  .btn { padding: 0 16px; }
  /* Ba nút cần cả hàng, tên mình đã có ở trên bảng điểm. */
  :deep(.bar) { grid-template-columns: minmax(0, 1fr); justify-items: center; margin-bottom: 14px; }
  :deep(.bar .me) { grid-row: 2; }
  :deep(.actions) { justify-content: center; }
}
@media (max-width: 599px) and (max-height: 740px) {
  p { font-size: 17px; }
  .board { --cw: 46px; }
  :deep(.bar .me) { --avatar: 28px; }
  /* Bảng tố cao thêm hai hàng: tạm cất tên mình. */
  :deep(.few .bar:has(.raise) .me) { display: none; }
}
@media (min-width: 600px) and (max-width: 1000px) {
  :deep(.actions) { flex-wrap: nowrap; }
  .btn { padding: 0 13px; white-space: nowrap; }
}
/* Bàn đông trên màn nhỏ: đã có tiền cược thì khỏi ghi thêm Theo, Blind. */
@media (max-width: 899px), (max-height: 500px) {
  :deep(.crowd .box:has(.has-bet) .state) { display: none; }
}
@media (max-width: 599px) {
  /* Hai bên có người ngồi nên bài chung xếp 3 lá trên, 2 lá dưới. */
  :deep(.crowd .center) .board { --cw: clamp(42px, 13vw, 56px); flex-wrap: wrap; justify-content: center; width: calc(var(--cw) * 3 + 12px); }
  /* Bảng tố nổi ngay trên hai lá bài, để không đẩy bàn chơi lên. */
  :deep(.crowd .actions) { min-height: 52px; }
  :deep(.crowd) .raise { position: absolute; left: 50%; bottom: calc(clamp(66px, 19vw, 92px) * 1.42 + 28px); translate: -50% 0; z-index: 2; gap: 6px; padding: 8px; border-radius: 12px; background: var(--panel); }
  :deep(.crowd) .raise input { height: 28px; }
  :deep(.crowd) .raise .btn { min-height: 44px; }
}
@media (min-width: 600px) and (max-height: 500px) {
  p { font-size: 16px; }
  :deep(.center) { grid-auto-flow: column; align-items: center; justify-content: center; gap: 14px; }
  .blinds { display: block; }
  .board { --cw: 42px; }
  .own { --cw: 56px; }
  :deep(.actions) { flex-wrap: nowrap; }
  .btn { padding: 0 13px !important; white-space: nowrap; }
  /* Bảng tố nổi ở góc phải, cạnh hai lá bài, để không đẩy bàn chơi lên. */
  .raise { position: absolute; right: max(12px, env(safe-area-inset-right)); bottom: 18px; z-index: 2; width: 250px; gap: 5px; padding: 8px; border-radius: 12px; background: var(--panel); }
  .raise input { height: 24px; }
  .presets .btn { min-height: 40px !important; padding: 0 4px !important; font-size: 14px; }
}
</style>
