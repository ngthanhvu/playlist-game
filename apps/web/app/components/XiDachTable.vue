<script setup lang="ts">
import {
  BET_MAX, BET_MIN, DEALER_ROUNDS, STAND_MIN, canDrawXiDach, canStandXiDach, cardLabel, evaluateXiDach,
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

function describe(cards: Card[]): string {
  const { rank, total } = evaluateXiDach(cards)
  return { aces: 'Xì bàng', blackjack: 'Xì dách', five: `Ngũ linh (${total})`, points: `${total} điểm`, bust: `Quắc (${total})` }[rank]
}
const mine = computed(() => (game.value.hand.length > 0 ? describe(game.value.hand) : ''))

const hint = computed(() => {
  const { phase, turn, stood } = game.value
  if (phase === 'bet') return betting.value ? 'Đặt cược' : isDealer.value ? 'Bạn làm cái, chờ nhà con đặt' : 'Chờ mọi người đặt cược'
  if (myTurn.value) {
    if (!canDraw.value) return evaluateXiDach(game.value.hand).rank === 'bust' ? 'Quắc rồi! Cứ dằn như không' : 'Dằn thôi'
    if (!canStand.value) return `Chưa đủ ${STAND_MIN[isDealer.value ? 'dealer' : 'player']}, phải rút`
    return 'Rút thêm hay dằn?'
  }
  if (turn === null) return ''
  return stood[game.value.you] ? `Bạn đã dằn, chờ ${nameOf(turn)}` : `Chờ ${nameOf(turn)}`
})
const notes = computed(() =>
  props.room.table!.seats.map((_, seat) => {
    const { shown, stood, phase, bets, dealer } = game.value
    if (shown[seat]) return describe(shown[seat]!)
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
watch(
  () => game.value.hand.length,
  async (now, before) => {
    await nextTick()
    const cards = [...(root.value?.querySelectorAll('.own .card') ?? [])]
    if (now > before) dealIn(cards.slice(before))
  },
)

// --- Kết quả ---
const showResult = useDelayedResult(() => game.value.result !== null, 1500)
watch(() => [props.room.round, ...game.value.shown.map((cards) => cards !== null)].join(), () => {
  const natural = game.value.shown.findIndex((cards) => cards !== null)
  if (natural >= 0 && !game.value.result) stamp(describe(game.value.shown[natural]!))
})
watch(mine, (now) => {
  if (now.startsWith('Quắc')) stamp('Quắc!')
  else if (/^(Xì|Ngũ)/.test(now)) stamp(now.replace(/ \(.*/, ''))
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
      @back="emit('back')"
    >
      <template #seat="{ seat }">
        <MiniCards :count="game.cardCounts[seat] || 2" :faces="game.result?.hands[seat] ?? game.shown[seat]" />
      </template>
      <template #bet="{ seat }">
        <span v-if="seat === game.dealer" class="dealer">Nhà cái</span>
        <span v-else>{{ game.bets[seat] === null ? 'chưa cược' : `cược ${game.bets[seat]}` }}</span>
      </template>

      <template #center>
        <p>Nhà cái: {{ nameOf(game.dealer) }} (ván {{ game.streak }}/{{ DEALER_ROUNDS }})</p>
        <p v-if="!isDealer && game.bets[game.you] !== null">Bạn cược {{ game.bets[game.you] }} {{ unitOf(room) }}</p>
      </template>

      <template #actions>
        <template v-if="betting">
          <button v-for="amount in amounts" :key="amount" class="chip" :data-value="amount" :aria-label="`Cược ${amount}`" @click="emit('move', { type: 'bet', amount })">
            {{ amount }}
          </button>
        </template>
        <template v-else-if="game.phase === 'play'">
          <button class="btn plain" :disabled="!canDraw" aria-keyshortcuts="R" @click="emit('move', { type: 'draw' })">Rút <kbd>R</kbd></button>
          <button class="btn" :disabled="!canStand" aria-keyshortcuts="D" @click="emit('move', { type: 'stand' })">Dằn <kbd>D</kbd></button>
        </template>
      </template>

      <template #hand>
        <div class="own">
          <template v-if="game.hand.length">
            <div class="cards" role="img" :aria-label="`Bài của bạn: ${game.hand.map(cardLabel).join(' ')}`">
              <PlayingCard v-for="card in game.hand" :key="card" :card="card" />
            </div>
            <strong>{{ mine }}</strong>
          </template>
          <div v-else class="cards"><CardBack /><CardBack /></div>
        </div>
      </template>
    </TableFrame>

    <ResultPanel
      v-if="game.result && showResult" :room="room" :you="game.you" :title="title" :rows="rows"
      @start="emit('start')" @lobby="emit('lobby')"
    >
      <template #cards="{ seat }"><PlayingCard v-for="card in game.result.hands[seat]" :key="card" :card="card" /></template>
    </ResultPanel>
  </div>
</template>

<style scoped>
p { font-weight: 600; text-align: center; }
.dealer { justify-self: center; padding: 0 8px; border-radius: 6px; background: var(--gold); color: var(--ink); font-weight: 800; }
.own { --cw: clamp(66px, 19vw, 92px); display: grid; justify-items: center; gap: 8px; min-height: calc(var(--cw) * 1.42 + 34px); align-content: start; }
.own strong { font-size: 20px; }
.cards { display: flex; gap: 6px; }
.cards:has(> :nth-child(5)) { gap: 0; }
.cards:has(> :nth-child(5)) > * + * { margin-left: calc(var(--cw) * -0.12); }
@media (min-width: 600px) and (max-height: 500px) {
  .own { --cw: 60px; display: flex; justify-content: center; align-items: center; gap: 16px; min-height: calc(var(--cw) * 1.42); }
}
</style>
