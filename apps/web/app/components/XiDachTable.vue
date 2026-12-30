<script setup lang="ts">
import {
  BET_MAX, BET_MIN, STAND_MIN, canCheckXiDach, canDrawXiDach, canStandXiDach, cardLabel, evaluateXiDach,
  type Card, type XiDachMove, type XiDachView,
} from '@game/core'
import type { RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView; view: XiDachView }>()
const emit = defineEmits<{ move: [move: XiDachMove]; back: []; start: []; lobby: [] }>()

const game = computed(() => props.view)
const nameOf = (seat: number) => (seat === game.value.you ? 'Bạn' : props.room.table!.seats[seat]!.name)
const isDealer = computed(() => game.value.dealer === game.value.you)
const myTurn = computed(() => game.value.turn === game.value.you)
const betting = computed(() => game.value.phase === 'bet' && !isDealer.value && game.value.bets[game.value.you] === null)

const active = computed(() => {
  const { phase, turn, bets, dealer } = game.value
  if (phase === 'bet') return bets.flatMap((bet, seat) => (bet === null && seat !== dealer ? [seat] : []))
  return turn === null ? [] : [turn]
})
const amounts = computed(() => [BET_MIN, 20, 50, BET_MAX].filter((amount) => amount <= game.value.bank[game.value.you]!))
const canDraw = computed(() => myTurn.value && canDrawXiDach(game.value.hand))
const canStand = computed(() => myTurn.value && canStandXiDach(game.value.hand, isDealer.value))
/** Nhà cái đủ tuổi thì chạm vào bài từng người để xét. */
const canCheck = (seat: number) =>
  myTurn.value && isDealer.value && seat !== game.value.you && game.value.settled[seat] === null && canCheckXiDach(game.value.hand)

/** Đã xét xong thì ăn hay thua bao nhiêu. */
const outcome = (score: number) => (score > 0 ? `Ăn ${score}` : score < 0 ? `Thua ${-score}` : 'Hòa')
const isNatural = (cards: Card[] | null | undefined) => !!cards && ['aces', 'blackjack'].includes(evaluateXiDach(cards).rank)

function describe(cards: Card[]): string {
  const { rank, total } = evaluateXiDach(cards)
  return { aces: 'Xì bàng', blackjack: 'Xì dách', five: `Ngũ linh (${total})`, points: `${total} điểm`, bust: `Quắc (${total})` }[rank]
}
const mine = computed(() => (game.value.hand.length > 0 ? describe(game.value.hand) : ''))
/** Tổng tiền cược các nhà con đã đặt lên bàn. */
const totalBets = computed(() => game.value.bets.reduce<number>((sum, bet) => sum + (bet ?? 0), 0))

const hint = computed(() => {
  const { phase, turn, stood, settled } = game.value
  if (phase === 'bet') return betting.value ? 'Đặt cược' : isDealer.value ? 'Bạn làm cái, chờ nhà con đặt' : 'Chờ mọi người đặt cược'
  if (myTurn.value && isDealer.value) {
    if (!canDraw.value) return 'Chạm vào bài từng nhà hoặc chọn Xét hết'
    return canStand.value ? 'Xét từng người, hay rút thêm?' : `Chưa đủ ${STAND_MIN.dealer}, phải rút`
  }
  if (myTurn.value) {
    if (!canDraw.value) return evaluateXiDach(game.value.hand).rank === 'bust' ? 'Quắc rồi! Cứ dằn như không' : 'Dằn thôi'
    if (!canStand.value) return `Chưa đủ ${STAND_MIN.player}, phải rút`
    return 'Rút thêm hay dằn?'
  }
  if (turn === null) return ''
  if (settled[game.value.you] !== null) return 'Bạn đã xong, chờ hết ván'
  return stood[game.value.you] ? `Bạn đã dằn, chờ ${nameOf(turn)}` : `Chờ ${nameOf(turn)}`
})
const notes = computed(() =>
  props.room.table!.seats.map((_, seat) => {
    const { settled, stood, phase, bets, dealer } = game.value
    if (settled[seat] !== null) return outcome(settled[seat]!)
    if (phase === 'bet') return seat !== dealer && bets[seat] !== null ? 'Đã đặt' : undefined
    return stood[seat] ? 'Dằn' : undefined
  }),
)

function onKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || game.value.result) return
  if (event.key.toLowerCase() === 'r' && canDraw.value) emit('move', { type: 'draw' })
  if (event.key.toLowerCase() === 'd' && canStand.value) emit('move', { type: 'stand' })
}
onMounted(() => addEventListener('keydown', onKey))
onBeforeUnmount(() => removeEventListener('keydown', onKey))

const root = useTemplateRef('root')
useOpeningDeal(root, () => game.value.hand.length ? props.room.round : null, '.own .card')
watch(
  () => game.value.hand.length,
  async (now, before) => {
    await nextTick()
    const cards = [...(root.value?.querySelectorAll('.own .card') ?? [])]
    if (before > 0 && now > before) dealIn(cards.slice(before))
  },
)

// --- Kết quả ---
const showResult = useDelayedResult(() => game.value.result !== null, 1500)
/** Người ăn nhiều nhất ván, có thể vài người bằng nhau. */
const champions = computed(() => {
  const scores = game.value.result?.scores ?? []
  const best = Math.max(...scores)
  return best > 0 ? scores.flatMap((score, seat) => (score === best ? [seat] : [])) : []
})
watch(() => [props.room.round, ...game.value.shown.map(isNatural)].join(), () => {
  const natural = game.value.shown.findIndex(isNatural)
  if (natural >= 0 && !game.value.result) stamp(describe(game.value.shown[natural]!))
})
watch(mine, (now) => {
  if (now.startsWith('Quắc')) stamp('Quắc!')
  else if (/^(Xì|Ngũ)/.test(now)) stamp(now.replace(/ \(.*/, ''))
})
watch(() => game.value.settled[game.value.you], (score) => {
  // Xì bàng, xì dách của mình thì đã có dấu riêng.
  if (score != null && !isNatural(game.value.hand) && !game.value.result) stamp(outcome(score))
})
const myScore = computed(() => game.value.result?.scores[game.value.you] ?? 0)
const title = computed(() => (myScore.value > 0 ? 'Bạn thắng' : myScore.value < 0 ? 'Bạn thua' : 'Hòa'))
const rows = computed(() => {
  const { result, dealer, bets } = game.value
  if (!result) return []
  const order = result.hands.map((_, i) => (dealer + i) % result.hands.length)
  return order.map((seat) => ({
    seat,
    score: result.scores[seat]!,
    note: `${seat === dealer ? 'Nhà cái' : `Cược ${bets[seat]}`} · ${describe(result.hands[seat]!)}`,
    bad: evaluateXiDach(result.hands[seat]!).rank === 'bust',
  }))
})
</script>

<template>
  <div ref="root">
    <TableFrame
      :room="room" :you="game.you" :active="active" :hint="hint" :notes="notes" :bets="game.bets" :dim="game.stood"
      :champions="champions"
      @back="emit('back')"
    >
      <template #seat="{ seat }">
        <div class="seat-table">
          <button v-if="canCheck(seat)" class="check" :aria-label="`Xét bài ${nameOf(seat)}`" @click="emit('move', { type: 'check', seat })">
            <MiniCards :count="game.cardCounts[seat]!" /><b>Xét<i>&nbsp;{{ game.cardCounts[seat] }} lá</i></b>
          </button>
          <MiniCards v-else :class="{ waiting: !game.cardCounts[seat] }" :count="game.cardCounts[seat] || 2" :faces="game.result?.hands[seat] ?? game.shown[seat]" />
          <ChipStack v-if="game.bank[seat]! > 0" :amount="game.bank[seat]!" mode="stack" class="seat-stack" />
        </div>
      </template>
      <template #bet="{ seat }">
        <span v-if="seat === game.dealer" class="dealer">Nhà cái</span>
        <span v-else>{{ game.bets[seat] === null ? 'chưa cược' : `cược ${game.bets[seat]}` }}</span>
      </template>

      <template #center>
        <div class="pot-area">
          <ChipStack v-if="totalBets > 0" :amount="totalBets" mode="pot" />
          <p>Nhà cái: {{ nameOf(game.dealer) }}</p>
        </div>
        <p v-if="!isDealer && game.bets[game.you] !== null">Bạn cược {{ game.bets[game.you] }} {{ unitOf(room) }}</p>
      </template>

      <template #actions>
        <template v-if="betting">
          <button v-for="amount in amounts" :key="amount" class="chip" :data-value="amount" :aria-label="`Cược ${amount}`" @click="emit('move', { type: 'bet', amount })">
            {{ amount }}
          </button>
          <CustomChip :limit="Math.min(BET_MAX, game.bank[game.you]!)" :unit="unitOf(room)" @choose="emit('move', { type: 'bet', amount: $event })" />
        </template>
        <template v-else-if="game.phase === 'play'">
          <button class="btn plain" :disabled="!canDraw" aria-keyshortcuts="R" @click="emit('move', { type: 'draw' })">Rút <kbd>R</kbd></button>
          <button class="btn" :disabled="!canStand" aria-keyshortcuts="D" @click="emit('move', { type: 'stand' })">{{ isDealer ? 'Xét hết' : 'Dằn' }} <kbd>D</kbd></button>
        </template>
      </template>

      <template #hand>
        <div class="own">
          <div class="own-row">
            <ChipStack v-if="game.bank[game.you]! > 0" :amount="game.bank[game.you]!" mode="stack" class="mine-stack" />
            <div v-if="game.hand.length" class="cards" role="img" :aria-label="`Bài của bạn: ${game.hand.map(cardLabel).join(' ')}`">
              <PlayingCard v-for="card in game.hand" :key="card" :card="card" />
            </div>
            <div v-else class="cards waiting"><CardBack /><CardBack /></div>
          </div>
          <strong v-if="game.hand.length">{{ mine }}</strong>
        </div>
      </template>
    </TableFrame>

    <ResultPanel
      v-if="game.result && showResult" :room="room" :you="game.you" :title="title" :rows="rows" :champions="champions"
      @start="emit('start')" @lobby="emit('lobby')"
    >
      <template #cards="{ seat }"><PlayingCard v-for="card in game.result.hands[seat]" :key="card" :card="card" /></template>
    </ResultPanel>
  </div>
</template>

<style scoped>
@media (max-width: 599px) {
  :deep(.actions:has(.custom)) { gap: 5px; flex-wrap: nowrap; }
  .chip { width: 38px; height: 38px; }
}
.waiting { visibility: hidden; }
/* Bài của người chưa xét: cả chồng bài là một nút. */
.check { position: relative; display: flex; justify-content: center; min-width: 0; max-width: 100%; padding: 0; border: 0; background: none; }
.check::after { content: ''; position: absolute; inset: -10px -6px; }
.check b { position: absolute; top: 50%; left: 50%; translate: -50% -50%; padding: 1px 9px; border-radius: 99px; background: var(--gold); color: var(--ink); font-size: 14px; line-height: 1.4; box-shadow: 0 2px 0 var(--gold-deep, rgb(0 0 0 / 35%)); }
.check i { display: none; font-style: normal; }
.check:hover b { filter: brightness(1.1); }
/* Bàn đông trên điện thoại: nút che gần hết bài nên ghi luôn số lá, và mọc về phía giữa bàn. */
@media (max-width: 899px), (max-height: 500px) {
  div :deep(.crowd .check b) { padding: 1px 6px; font-size: 13px; white-space: nowrap; }
  div :deep(.crowd .check i) { display: inline; }
}
@media (min-width: 600px) and (max-height: 500px) {
  div :deep(.crowd .left .check b) { left: 0; translate: 0 -50%; }
  div :deep(.crowd .right .check b) { left: auto; right: 0; translate: 0 -50%; }
}
p { font-weight: 600; text-align: center; }
.pot-area { display: grid; justify-items: center; gap: 6px; }
.seat-table { display: flex; align-items: center; justify-content: center; gap: 6px; max-width: 100%; }
.dealer { justify-self: center; padding: 0 8px; border-radius: 6px; background: var(--gold); color: var(--ink); font-weight: 800; }
.own { --cw: clamp(66px, 19vw, 92px); display: grid; justify-items: center; gap: 8px; min-height: calc(var(--cw) * 1.42 + 34px); align-content: start; }
.own-row { display: flex; align-items: center; justify-content: center; gap: 12px; }
.own strong { font-size: 20px; }
.cards { display: flex; gap: 6px; }
.cards:has(> :nth-child(5)) { gap: 0; }
.cards:has(> :nth-child(5)) > * + * { margin-left: calc(var(--cw) * -0.12); }
@media (max-width: 899px), (max-height: 500px) {
  .seat-table :deep(.chips.chip-stack) { --w: 12px; --step: 1.5px; }
  :deep(.crowd .seat-table .chips.chip-stack) { display: none; }
}
@media (max-width: 599px) {
  .pot-area :deep(.chips.chip-pot) { --w: 18px; --step: 2px; gap: 4px; }
  :deep(.crowd .pot-area .chips.chip-pot) { --w: 15px; --step: 1.5px; gap: 3px; }
  .own-row :deep(.chips.chip-stack) { --w: 14px; --step: 1.5px; }
}
@media (min-width: 900px) and (min-height: 501px) {
  .pot-area :deep(.chips.chip-pot) { --w: 28px; --step: 3px; gap: 7px; }
  :deep(.crowd .seat-table .chips.chip-stack) { --w: 15px; --step: 1.8px; }
}
@media (min-width: 600px) and (max-height: 500px) {
  .own { --cw: 60px; display: flex; justify-content: center; align-items: center; gap: 16px; min-height: calc(var(--cw) * 1.42); }
  .pot-area :deep(.chips.chip-pot) { --w: 16px; --step: 1.8px; gap: 3px; }
  .own-row :deep(.chips.chip-stack) { --w: 14px; --step: 1.5px; }
}
</style>
