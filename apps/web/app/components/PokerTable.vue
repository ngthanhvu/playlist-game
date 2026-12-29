<script setup lang="ts">
import {
  BIG_BLIND, SMALL_BLIND, cardLabel, evaluatePoker,
  type PokerHandName, type PokerMove, type PokerView,
} from '@game/core'
import type { RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView; view: PokerView }>()
const emit = defineEmits<{ move: [move: PokerMove]; back: []; start: []; lobby: [] }>()

const HAND_NAMES: Record<PokerHandName, string> = {
  high: 'Mậu thầu', pair: 'Đôi', 'two-pair': 'Hai đôi', trips: 'Sám cô', straight: 'Sảnh',
  flush: 'Thùng', 'full-house': 'Cù lũ', quads: 'Tứ quý', 'straight-flush': 'Thùng phá sảnh',
}
const game = computed(() => props.view)
const { nameOf, myTurn, isAllIn, room, change } = useBetting(props)

const notes = computed(() => betNotes(game.value, { fold: 'Bỏ bài', check: 'Xem' }))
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

const root = useTemplateRef('root')
watch(
  () => game.value.board.length,
  async (now, before) => {
    await nextTick()
    if (now > before) dealIn([...(root.value?.querySelectorAll('.center .board .card') ?? [])].slice(before))
  },
)
const showResult = useDelayedResult(() => game.value.result !== null, 1900)
/** Người ăn phần chính; chia đều mà không ai lời thì không có ai về nhất. */
const champions = computed(() => (game.value.result?.pots[0]?.winners ?? []).filter((seat) => change(seat) > 0))
const deal = () => dealIn(root.value?.querySelectorAll('.own .card'))
watch(() => props.room.round, () => nextTick(deal))
onMounted(deal)

// --- Kết quả ---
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
      :champions="champions"
      @back="emit('back')"
    >
      <template #seat="{ seat }">
        <div class="seat-table">
          <MiniCards v-if="!game.folded[seat]" :count="2" :faces="game.result?.shown[seat]" />
          <ChipStack v-if="game.stacks[seat]! > 0" :amount="game.stacks[seat]!" mode="stack" class="seat-stack" />
        </div>
      </template>
      <template #bet="{ seat }">
        <span v-if="seat === game.button || game.bets[seat]" class="bet" :class="{ 'has-bet': game.bets[seat] && !isAllIn(seat) }">
          <span v-if="seat === game.button" class="button" title="Dealer">D</span>
          <template v-if="game.bets[seat]">cược {{ game.bets[seat] }}</template>
        </span>
      </template>

      <template #center>
        <div class="pot-area">
          <ChipStack v-if="game.pot > 0" :amount="game.pot" mode="pot" />
          <p :key="game.pot" class="total-pot">Pot {{ game.pot }} <span class="blinds">blind {{ SMALL_BLIND }}/{{ BIG_BLIND }}</span></p>
        </div>
        <div class="board" role="img" :aria-label="`Bài chung: ${game.board.map(cardLabel).join(' ') || 'chưa mở'}`">
          <PlayingCard v-for="card in game.board" :key="card" :card="card" />
          <span v-for="i in 5 - game.board.length" :key="`slot-${i}`" class="slot" />
        </div>
      </template>

      <template #actions>
        <BetActions :view="game" :names="{ fold: 'Bỏ bài', check: 'Xem' }" :step="1" @move="emit('move', $event)" />
      </template>

      <template #hand>
        <div class="own" :class="{ out: game.folded[game.you] }">
          <div class="info">
            <ChipStack v-if="game.stacks[game.you]! > 0" :amount="game.stacks[game.you]!" mode="stack" />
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
      v-if="game.result && showResult" :room="props.room" :you="game.you" :title="title" :rows="rows" :champions="champions"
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
.pot-area { display: grid; justify-items: center; gap: 4px; }
.total-pot { animation: bump 0.35s ease-out; }
@keyframes bump { 40% { transform: scale(1.12); } }
.blinds { font-size: 14px; font-weight: 400; }
.bet { display: flex; align-items: center; justify-content: center; gap: 5px; font-weight: 800; }
.seat-table { display: flex; align-items: center; justify-content: center; gap: 6px; max-width: 100%; }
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

@media (max-width: 899px), (max-height: 500px) {
  .seat-table :deep(.chips.chip-stack) { --w: 12px; --step: 1.5px; }
  /* Bàn đông trên màn nhỏ rất hẹp: giữ chip ở giữa bàn và cạnh bài mình, cất chip cạnh đối thủ để không đè ghế. */
  :deep(.crowd .seat-table .chips.chip-stack) { display: none; }
}
@media (max-width: 599px) and (max-height: 740px) {
  p { font-size: 17px; }
  .board { --cw: 46px; }
  /* Bảng tố cao thêm hai hàng: tạm cất cọc chip giữa bàn để bài chung không chạm câu nhắc. */
  :deep(.table:has(.raise)) .pot-area .chips.chip-pot { display: none; }
}
@media (max-width: 599px) {
  /* Hai bên có người ngồi nên bài chung xếp 3 lá trên, 2 lá dưới. */
  :deep(.crowd .center) .board { --cw: clamp(42px, 13vw, 56px); flex-wrap: wrap; justify-content: center; width: calc(var(--cw) * 3 + 12px); }
  .pot-area :deep(.chips.chip-pot) { --w: 18px; --step: 2px; gap: 4px; }
  :deep(.crowd .pot-area .chips.chip-pot) { --w: 15px; --step: 1.5px; gap: 3px; }
  .own .info :deep(.chips.chip-stack) { --w: 14px; --step: 1.5px; }
}
@media (min-width: 900px) and (min-height: 501px) {
  .pot-area :deep(.chips.chip-pot) { --w: 28px; --step: 3px; gap: 7px; }
  :deep(.crowd .seat-table .chips.chip-stack) { --w: 15px; --step: 1.8px; }
}
@media (min-width: 600px) and (max-height: 500px) {
  p { font-size: 16px; }
  .pot-area { gap: 2px; }
  .pot-area :deep(.chips.chip-pot) { --w: 16px; --step: 1.8px; gap: 3px; }
  :deep(.center) { grid-auto-flow: column; align-items: center; justify-content: center; gap: 14px; }
  .blinds { display: block; }
  .board { --cw: 42px; }
  .own { --cw: 56px; }
  .own .info :deep(.chips.chip-stack) { --w: 14px; --step: 1.5px; }
}
</style>
