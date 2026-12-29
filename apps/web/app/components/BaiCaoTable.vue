<script setup lang="ts">
import { ANTE, cardLabel, evaluateBaiCao, type BaiCaoMove, type BaiCaoView, type Card } from '@game/core'
import type { RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView; view: BaiCaoView }>()
const emit = defineEmits<{ move: [move: BaiCaoMove]; back: []; start: []; lobby: [] }>()

/** Liêng dùng chung bàn này, chỉ khác cách gọi. */
const WORDS = {
  baicao: { faces: 'Ba tây', point: 'nút', zero: 'Bù', check: 'Nhường', pot: 'Hũ', share: 'Hũ', ante: `góc ${ANTE} mỗi người`, ask: 'Tố hay nhường?' },
  lieng: { faces: 'Ảnh', point: 'điểm', zero: '0 điểm', check: 'Xem', pot: 'Tiền giữa bàn:', share: 'Phần', ante: `mỗi người góp ${ANTE}`, ask: 'Tố hay xem?' },
}
const words = computed(() => WORDS[props.room.table!.game === 'lieng' ? 'lieng' : 'baicao'])

const game = computed(() => props.view)
const { nameOf, myTurn, isAllIn, room, change } = useBetting(props)

function describe(cards: Card[]): string {
  const { rank, points } = evaluateBaiCao(cards)
  return { triple: 'Sáp', straight: 'Liêng', faces: words.value.faces, points: points === 0 ? words.value.zero : `${points} ${words.value.point}` }[rank]
}

/** Những lá mình đã lật xem. Chỉ có trên máy mình, cả bàn chưa thấy. */
const peeked = ref<number[]>([])
watch(() => props.room.round, () => (peeked.value = []))
const faceUp = (i: number) => game.value.result !== null || peeked.value.includes(i)
const allUp = computed(() => game.value.hand.every((_, i) => faceUp(i)))
const mine = computed(() => (allUp.value ? describe(game.value.hand) : ''))
const peek = (i: number) => {
  if (!faceUp(i)) peeked.value.push(i)
}
const peekAll = () => game.value.hand.forEach((_, i) => peek(i))
watch(mine, (now) => {
  if (['Sáp', 'Liêng', words.value.faces, `9 ${words.value.point}`].includes(now) && !game.value.folded[game.value.you]) stamp(`${now}!`)
})

const hint = computed(() => {
  const { you, turn, folded, toCall } = game.value
  if (turn === null) return ''
  if (folded[you]) return 'Bạn đã úp bài'
  if (myTurn.value) return toCall > 0 ? `Theo ${toCall}, tố thêm hay úp?` : words.value.ask
  return isAllIn(you) ? 'Bạn đã tất tay' : `Chờ ${nameOf(turn)}`
})
const notes = computed(() => {
  const { result } = game.value
  const now = betNotes(game.value, { fold: 'Úp', check: words.value.check })
  return now.map((note, seat) => (result?.shown[seat] ? describe(result.shown[seat]!) : note))
})

function onKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key.toLowerCase() === 'n') peekAll()
}
onMounted(() => addEventListener('keydown', onKey))
onBeforeUnmount(() => removeEventListener('keydown', onKey))

const root = useTemplateRef('root')
const deal = () => dealIn(root.value?.querySelectorAll('.own .lift'))
watch(() => props.room.round, () => nextTick(deal))
onMounted(deal)

// --- Kết quả ---
const showResult = useDelayedResult(() => game.value.result !== null, 2400)
/** Người ăn phần chính; chia đều mà không ai lời thì không có ai về nhất. */
const champions = computed(() => (game.value.result?.pots[0]?.winners ?? []).filter((seat) => change(seat) > 0))
const title = computed(() => {
  const { result, you } = game.value
  if (result?.pots.some((pot) => pot.winners.includes(you))) return change(you) > 0 ? 'Bạn thắng' : 'Hòa'
  return `${nameOf(result?.pots[0]?.winners[0] ?? 0)} thắng`
})
/** Chỉ kể từng hũ khi có người tất tay làm hũ bị tách. */
const potLines = computed(() => {
  const pots = game.value.result?.pots ?? []
  return pots.length < 2 ? [] : pots.map((pot, i) => `${words.value.share} ${i === 0 ? 'chính' : `phụ ${i}`} ${pot.amount}: ${pot.winners.map(nameOf).join(', ')}`)
})
const rows = computed(() => {
  const { result, stacks, folded } = game.value
  if (!result) return []
  return stacks
    .map((_, seat) => ({
      seat,
      score: change(seat),
      note: result.shown[seat] ? describe(result.shown[seat]!) : folded[seat] ? 'Úp bài' : 'Không ai theo',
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
          <MiniCards v-if="!game.folded[seat]" :count="3" :faces="game.result?.shown[seat]" />
          <ChipStack v-if="game.stacks[seat]! > 0" :amount="game.stacks[seat]!" mode="stack" class="seat-stack" />
        </div>
      </template>
      <template #bet="{ seat }">
        <span :class="{ 'has-bet': !game.result && !game.folded[seat] && !isAllIn(seat) }">cược {{ game.bets[seat] }}</span>
      </template>

      <template #center>
        <div class="pot-area">
          <ChipStack v-if="game.pot > 0" :amount="game.pot" mode="pot" />
          <p :key="game.pot" class="pot">{{ words.pot }} {{ game.pot }}</p>
        </div>
        <p class="ante">{{ words.ante }}</p>
      </template>

      <template #actions>
        <BetActions :view="game" :names="{ fold: 'Úp', check: words.check }" :step="ANTE" @move="emit('move', $event)" />
      </template>

      <template #hand>
        <div class="own" :class="{ out: game.folded[game.you] }">
          <div class="own-row">
            <ChipStack v-if="game.stacks[game.you]! > 0" :amount="game.stacks[game.you]!" mode="stack" class="mine-stack" />
            <div class="cards">
              <button
                v-for="(card, i) in game.hand" :key="card" class="lift" :disabled="faceUp(i)"
                :aria-label="faceUp(i) ? cardLabel(card) : `Lật lá ${i + 1}`" @click="peek(i)"
              >
                <PlayingCard v-if="faceUp(i)" class="flip" :card="card" />
                <CardBack v-else />
              </button>
            </div>
          </div>
          <p class="info" aria-live="polite">
            <strong v-if="mine">{{ mine }}</strong>
            <button v-else class="all" aria-keyshortcuts="N" @click="peekAll">Lật cả ba lá <kbd>N</kbd></button>
            <span>Bạn cược {{ game.bets[game.you] }}</span>
          </p>
        </div>
      </template>
    </TableFrame>

    <ResultPanel
      v-if="game.result && showResult" :room="props.room" :you="game.you" :title="title" :rows="rows" :champions="champions"
      @start="emit('start')" @lobby="emit('lobby')"
    >
      <p v-for="line in potLines" :key="line" class="line">{{ line }}</p>
      <template #cards="{ seat }"><PlayingCard v-for="card in game.result.shown[seat] ?? []" :key="card" :card="card" /></template>
    </ResultPanel>
  </div>
</template>

<style scoped>
.pot-area { display: grid; justify-items: center; gap: 4px; }
.pot { font-size: 24px; font-weight: 800; animation: bump 0.35s ease-out; }
@keyframes bump { 40% { transform: scale(1.18); } }
.ante { font-size: 14px; }
.line { margin-top: 6px; font-size: 15px; font-weight: 600; }
.seat-table { display: flex; align-items: center; justify-content: center; gap: 6px; max-width: 100%; }
.own { --cw: clamp(66px, 19vw, 92px); display: grid; justify-items: center; align-content: start; gap: 8px; }
.own-row { display: flex; align-items: center; justify-content: center; gap: 12px; }
.own.out .cards { opacity: 0.45; }
.info { display: flex; align-items: center; gap: 14px; min-height: 32px; font-weight: 600; }
.info strong { font-size: 20px; }
.all { min-height: 32px; padding: 0 12px; border: 0; border-radius: 99px; background: rgb(255 255 255 / 16%); color: #fff; font-weight: 600; }
.cards { display: flex; gap: 8px; }
.lift { padding: 0; border: 0; border-radius: calc(var(--cw) * 0.12); background: none; transition: transform 0.15s; }
.lift:disabled { cursor: default; }
.flip { animation: flip 0.25s ease-out; }
@keyframes flip { from { transform: scaleX(0); } }
@media (hover: hover) {
  .lift:hover:not(:disabled) { transform: translateY(-6px); }
}
@media (max-width: 899px), (max-height: 500px) {
  .seat-table :deep(.chips.chip-stack) { --w: 12px; --step: 1.5px; }
  :deep(.crowd .seat-table .chips.chip-stack) { display: none; }
}
@media (max-width: 599px) and (max-height: 740px) {
  :deep(.table:has(.raise)) .pot-area .chips.chip-pot { display: none; }
}
@media (max-width: 599px) {
  /* Dưới bài còn một dòng chữ, bảng tố phải nằm trên cả hai. */
  :deep(.table) { --own-extra: 40px; }
  /* Bàn đông: giữa bàn hẹp, dòng này vẫn phải vừa một hàng. */
  :deep(.crowd .pot) { font-size: 17px; white-space: nowrap; }
  .pot-area :deep(.chips.chip-pot) { --w: 18px; --step: 2px; gap: 4px; }
  :deep(.crowd .pot-area .chips.chip-pot) { --w: 15px; --step: 1.5px; gap: 3px; }
  .own-row :deep(.chips.chip-stack) { --w: 14px; --step: 1.5px; }
}
@media (min-width: 900px) and (min-height: 501px) {
  .pot-area :deep(.chips.chip-pot) { --w: 28px; --step: 3px; gap: 7px; }
  :deep(.crowd .seat-table .chips.chip-stack) { --w: 15px; --step: 1.8px; }
}
@media (min-width: 600px) and (max-height: 500px) {
  /* Chữ nằm bên trái bài, bên phải để dành cho bảng tố. */
  .own { --cw: 56px; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 16px; }
  .own-row { grid-area: 1 / 2; gap: 10px; }
  .info { grid-area: 1 / 1; justify-self: end; flex-direction: column; align-items: end; gap: 4px; }
  .pot { font-size: 20px; }
  .pot-area :deep(.chips.chip-pot) { --w: 16px; --step: 1.8px; gap: 3px; }
  .own-row :deep(.chips.chip-stack) { --w: 14px; --step: 1.5px; }
  :deep(.table:has(.raise)) .own-row .chips.chip-stack { display: none; }
}
</style>
