<script setup lang="ts">
import {
  BET_MAX, BET_MIN, DEALER_ROUNDS, cardLabel, evaluateBaiCao,
  type BaiCaoMove, type BaiCaoView, type Card,
} from '@game/core'
import type { RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView; view: BaiCaoView }>()
const emit = defineEmits<{ move: [move: BaiCaoMove]; back: []; start: []; lobby: [] }>()

const game = computed(() => props.view)
const nameOf = (seat: number) => (seat === game.value.you ? 'Bạn' : props.room.table!.seats[seat]!.name)
const isDealer = computed(() => game.value.dealer === game.value.you)
const betting = computed(() => game.value.phase === 'bet' && !isDealer.value && game.value.bets[game.value.you] === null)
const amounts = computed(() => [BET_MIN, 20, 50, BET_MAX].filter((amount) => amount <= game.value.bank[game.value.you]!))
const opened = computed(() => game.value.shown[game.value.you] !== null)
const canOpen = computed(() => game.value.phase === 'open' && !opened.value)

const active = computed(() => {
  const { phase, bets, dealer, shown } = game.value
  if (phase === 'over') return []
  return phase === 'bet'
    ? bets.flatMap((bet, seat) => (bet === null && seat !== dealer ? [seat] : []))
    : shown.flatMap((cards, seat) => (cards === null ? [seat] : []))
})

function describe(cards: Card[]): string {
  const { faces, points } = evaluateBaiCao(cards)
  return faces ? 'Ba tây' : points === 0 ? 'Bù' : `${points} nút`
}

/** Những lá mình đã lật xem. Chỉ có trên máy mình, cả bàn chưa thấy. */
const peeked = ref<number[]>([])
watch(() => props.room.round, () => (peeked.value = []))
const faceUp = (i: number) => opened.value || peeked.value.includes(i)
const mine = computed(() => {
  const { hand } = game.value
  return hand.length > 0 && hand.every((_, i) => faceUp(i)) ? describe(hand) : ''
})
const peek = (i: number) => {
  if (!faceUp(i)) peeked.value.push(i)
}
const open = () => emit('move', { type: 'open' })
watch(mine, (now) => {
  if (now === 'Ba tây' || now === '9 nút') stamp(`${now}!`)
})

const hint = computed(() => {
  const { phase } = game.value
  if (phase === 'bet') return betting.value ? 'Đặt cược' : isDealer.value ? 'Bạn làm cái, chờ nhà con đặt' : 'Chờ mọi người đặt cược'
  if (canOpen.value) return mine.value ? 'Ngửa bài cho cả bàn xem' : 'Chạm từng lá để nặn bài'
  return phase === 'open' ? 'Chờ mọi người ngửa bài' : ''
})
const notes = computed(() =>
  props.room.table!.seats.map((_, seat) => {
    const { shown, phase, bets } = game.value
    if (shown[seat]) return describe(shown[seat]!)
    return phase === 'bet' && bets[seat] !== null ? 'Đã đặt' : undefined
  }),
)

function onKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key.toLowerCase() === 'n' && canOpen.value) open()
}
onMounted(() => addEventListener('keydown', onKey))
onBeforeUnmount(() => removeEventListener('keydown', onKey))

const root = useTemplateRef('root')
watch(
  () => game.value.hand.length,
  async (now) => {
    await nextTick()
    if (now > 0) dealIn(root.value?.querySelectorAll('.own .lift'))
  },
)

// --- Kết quả ---
const showResult = useDelayedResult(() => game.value.result !== null, 1400)
const myScore = computed(() => game.value.result?.scores[game.value.you] ?? 0)
const title = computed(() => (myScore.value > 0 ? 'Bạn thắng' : myScore.value < 0 ? 'Bạn thua' : 'Hòa'))
const rows = computed(() => {
  const { result, dealer, bets } = game.value
  if (!result) return []
  return result.hands.map((_, i) => {
    const seat = (dealer + i) % result.hands.length
    return {
      seat,
      score: result.scores[seat]!,
      note: `${seat === dealer ? 'Nhà cái' : `Cược ${bets[seat]}`} · ${describe(result.hands[seat]!)}`,
    }
  })
})
</script>

<template>
  <div ref="root">
    <TableFrame :room="room" :you="game.you" :active="active" :hint="hint" :notes="notes" :bets="game.bets" @back="emit('back')">
      <template #seat="{ seat }"><MiniCards :count="3" :faces="game.shown[seat]" /></template>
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
        <button v-else-if="game.phase === 'open'" class="btn" :disabled="!canOpen" aria-keyshortcuts="N" @click="open">Ngửa bài <kbd>N</kbd></button>
      </template>

      <template #hand>
        <div class="own">
          <div class="cards">
            <template v-if="game.hand.length">
              <button
                v-for="(card, i) in game.hand" :key="card" class="lift" :disabled="faceUp(i)"
                :aria-label="faceUp(i) ? cardLabel(card) : `Lật lá ${i + 1}`" @click="peek(i)"
              >
                <PlayingCard v-if="faceUp(i)" class="flip" :card="card" />
                <CardBack v-else />
              </button>
            </template>
            <template v-else><CardBack v-for="i in 3" :key="i" /></template>
          </div>
          <strong aria-live="polite">{{ mine }}</strong>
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
.own { --cw: clamp(66px, 19vw, 92px); display: grid; justify-items: center; align-content: start; gap: 8px; }
.own strong { min-height: 28px; font-size: 20px; line-height: 28px; }
.cards { display: flex; gap: 8px; }
.lift { padding: 0; border: 0; border-radius: calc(var(--cw) * 0.12); background: none; transition: transform 0.15s; }
.lift:disabled { cursor: default; }
.flip { animation: flip 0.25s ease-out; }
@keyframes flip { from { transform: scaleX(0); } }
@media (hover: hover) {
  .lift:hover:not(:disabled) { transform: translateY(-6px); }
}
@media (min-width: 600px) and (max-height: 500px) {
  .own { --cw: 60px; display: flex; justify-content: center; align-items: center; gap: 16px; }
  .own strong { min-width: 70px; }
}
</style>
