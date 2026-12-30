<script setup lang="ts">
import {
  UNO_COLORS, UNO_COLOR_NAMES, canPlayUno, unoFace, unoLabel,
  type UnoCard, type UnoColor, type UnoMove, type UnoView,
} from '@game/core'
import type { RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView; view: UnoView }>()
const emit = defineEmits<{ move: [move: UnoMove]; back: []; start: []; lobby: [] }>()

const game = computed(() => props.view)
const myTurn = computed(() => game.value.turn === game.value.you)
const nameOf = (seat: number) => (seat === game.value.you ? 'Bạn' : props.room.table!.seats[seat]!.name)

/** Xếp theo màu rồi theo loại cho dễ nhìn; id của lá đã theo thứ tự đó. */
const hand = computed(() => [...game.value.hand].sort((a, b) => a - b))
const playable = (card: UnoCard) => myTurn.value && canPlayUno(game.value, card)

// --- Đánh: chạm để chọn, chạm lần nữa hoặc bấm Đánh ---
const selected = ref<UnoCard | null>(null)
const choosingColor = ref(false)
const callUno = ref(false)
watch(game, (now) => {
  if (now.drawn !== null) selected.value = now.drawn
  else if (selected.value !== null && !now.hand.includes(selected.value)) selected.value = null
  if (now.turn !== now.you) choosingColor.value = false
  if (now.hand.length !== 2) callUno.value = false
})
function pick(card: UnoCard) {
  if (selected.value === card && playable(card)) submit()
  else {
    selected.value = card
    choosingColor.value = false
  }
}
const canSubmit = computed(() => selected.value !== null && playable(selected.value))
function submit(color?: UnoColor) {
  if (!canSubmit.value) return
  const card = selected.value!
  if (unoFace(card).color === null && color === undefined) {
    choosingColor.value = true
    return
  }
  choosingColor.value = false
  emit('move', { type: 'play', card, uno: callUno.value, ...(color !== undefined && { color }) })
}
const draw = () => emit('move', { type: game.value.drawn === null ? 'draw' : 'pass' })
const drawLabel = computed(() =>
  game.value.drawn !== null ? 'Giữ lại' : game.value.penalty && myTurn.value ? `Bốc ${game.value.penalty.count} lá` : 'Bốc 1 lá',
)
const canChallenge = computed(
  () => myTurn.value && game.value.options.challenge && game.value.penalty?.kind === 'wild4',
)
const canCatch = computed(() => game.value.forgot !== null && game.value.forgot !== game.value.you)

const hint = computed(() => {
  const { penalty, drawn, turn } = game.value
  if (game.value.forgot === game.value.you) return 'Quên hô UNO! Bấm UNO mau'
  if (!myTurn.value) return turn === null ? '' : `Chờ ${nameOf(turn)}`
  if (choosingColor.value) return 'Chọn màu tiếp theo'
  if (drawn !== null) return 'Lá vừa bốc đánh được'
  if (penalty) return game.value.hand.some(playable) ? `Chồng thêm hoặc bốc ${penalty.count} lá` : `Bạn phải bốc ${penalty.count} lá`
  if (!game.value.hand.some(playable)) return 'Không có lá hợp, bốc nhé'
  return 'Tới lượt bạn'
})
const lastText = computed(() => {
  const { last } = game.value
  if (!last) return 'Lá mở màn'
  const who = nameOf(last.player)
  switch (last.type) {
    case 'play': return `${who} đánh`
    case 'draw': return `${who} bốc ${last.count} lá`
    case 'pass': return `${who} giữ lá vừa bốc`
    case 'uno': return `${who} hô UNO`
    case 'catch': return `${nameOf(last.by)} bắt ${who} quên hô, bốc 2 lá`
    case 'challenge':
      return last.won
        ? `${who} thách đúng, ${nameOf(last.target)} bốc ${last.count} lá`
        : `${who} thách sai, bốc ${last.count} lá`
  }
})

function onKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || game.value.result) return
  const key = event.key.toLowerCase()
  if (key === 'enter') {
    if ((event.target as HTMLElement).closest('.btn, a')) return
    event.preventDefault()
    submit()
  } else if (key === 'b' && myTurn.value) draw()
  else if (key === 'escape') choosingColor.value = false
}
onMounted(() => addEventListener('keydown', onKey))
onBeforeUnmount(() => removeEventListener('keydown', onKey))

const root = useTemplateRef('root')
watch(
  () => game.value.top,
  async () => {
    const { last } = game.value
    if (last?.type !== 'play') return
    const start = root.value?.querySelector(`[data-card="${last.card}"]`)?.getBoundingClientRect()
    await nextTick()
    flyFrom(root.value?.querySelector(`[data-seat="${last.player}"]`), root.value?.querySelectorAll('.top'), [start])
  },
)
// Bốc bài: lá úp bay từ chồng bài tới người bốc; bài của mình thì ngửa ra ngay trên tay.
watch(
  [() => game.value.cardCounts, () => props.room.round],
  async ([now, round], [before, previous]) => {
    if (round !== previous || now.join() === before.join()) return
    const mineBefore = new Set([...(root.value?.querySelectorAll('.hand li') ?? [])].map((li) => (li as HTMLElement).dataset.card))
    const deck = root.value?.querySelector('.deck')
    await nextTick()
    now.forEach((count, seat) => {
      const more = count - before[seat]!
      if (more <= 0 || more > 12) return
      if (seat !== game.value.you) toss('card', deck, root.value?.querySelector(`[data-seat="${seat}"]`), more)
      else dealIn([...(root.value?.querySelectorAll('.hand li') ?? [])].filter((li) => !mineBefore.has((li as HTMLElement).dataset.card)), deck)
    })
    if (now.some((count, seat) => count === 1 && before[seat] === 2)) stamp('UNO!')
  },
)
const showResult = useDelayedResult(() => game.value.result !== null, 1200)
const champions = computed(() => (game.value.result ? [game.value.result.winner] : []))
useOpeningDeal(root, () => props.room.round, '.hand li button')

const rows = computed(() => {
  const { result } = game.value
  if (!result) return []
  return result.hands
    .map((cards, seat) => ({ seat, score: seat === result.winner ? 1 : 0, count: cards.length }))
    .sort((a, b) => a.count - b.count)
})
</script>

<template>
  <div ref="root">
    <TableFrame
      :room="room" :you="game.you" :active="game.turn === null ? [] : [game.turn]" :hint="hint"
      :notes="game.cardCounts.map((n) => (n === 1 ? 'UNO!' : undefined))"
      :class="`felt${game.color}`"
      :champions="champions"
      @back="emit('back')"
    >
      <template #seat="{ seat }"><CardCount :count="game.cardCounts[seat]!" /></template>

      <template #center>
        <p v-if="!canCatch" class="center-text">{{ lastText }}</p>
        <button v-else class="btn catch center-text" @click="emit('move', { type: 'catch' })">
          Bắt {{ nameOf(game.forgot!) }} quên hô UNO
        </button>
        <div class="middle">
          <span class="deck"><CardBack /></span>
          <span class="top" role="img" :aria-label="unoLabel(game.top)">
            <svg class="direction" :class="{ back: game.direction === -1 }" viewBox="0 0 200 200" role="img" :aria-label="game.direction === 1 ? 'Chiều thuận' : 'Chiều ngược'">
              <path d="M30 60A80 80 0 0 1 164 52M170 140A80 80 0 0 1 36 148" /><path d="m172 28-5 28-28-5M28 172l5-28 28 5" />
            </svg>
            <UnoCard :key="game.top" :card="game.top" :color="game.color" />
          </span>
          <span class="color" :class="`c${game.color}`">Màu {{ UNO_COLOR_NAMES[game.color] }}</span>
        </div>
      </template>

      <template #actions>
        <template v-if="choosingColor">
          <button v-for="c in UNO_COLORS" :key="c" class="btn swatch" :class="`c${c}`" @click="submit(c)">{{ UNO_COLOR_NAMES[c] }}</button>
        </template>
        <template v-else>
          <button v-if="game.forgot === game.you" class="btn catch center-text" @click="emit('move', { type: 'uno' })">UNO!</button>
          <button v-else-if="game.hand.length === 2 && myTurn" class="btn plain" :aria-pressed="callUno" @click="callUno = !callUno">
            {{ callUno ? '✓ UNO' : 'Hô UNO' }}
          </button>
          <button v-if="canChallenge" class="btn plain" @click="emit('move', { type: 'challenge' })">Thách</button>
          <button class="btn plain" :disabled="!myTurn" aria-keyshortcuts="B" @click="draw">{{ drawLabel }} <kbd>B</kbd></button>
          <button class="btn" :disabled="!canSubmit" aria-keyshortcuts="Enter" @click="submit()">Đánh <kbd>Enter</kbd></button>
        </template>
      </template>

      <template #hand>
        <HandCards :cards="hand" :pressed="(card) => selected === card" :label="unoLabel" @pick="pick">
          <template #default="{ card }"><UnoCard :card="card" :class="{ off: myTurn && !playable(card) }" /></template>
        </HandCards>
      </template>
    </TableFrame>

    <ResultPanel
      v-if="game.result && showResult" :room="room" :you="game.you" :rows="rows" :champions="champions"
      :title="game.result.winner === game.you ? 'Bạn thắng' : `${nameOf(game.result.winner)} thắng`"
      @start="emit('start')" @lobby="emit('lobby')"
    >
      <template #cards="{ seat }"><UnoCard v-for="card in game.result.hands[seat]" :key="card" :card="card" /></template>
    </ResultPanel>
  </div>
</template>

<style scoped>
p { font-weight: 600; text-align: center; }
.middle { --cw: clamp(56px, 16vw, 78px); display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: clamp(14px, 3vw, 24px); }
.deck { justify-self: end; position: relative; z-index: 1; }
.deck::before { content: ''; position: absolute; inset: 0; border-radius: calc(var(--cw) * 0.11); background: #fff; box-shadow: 3px 3px 0 #8f86bd, 6px 6px 0 #fff, 8px 8px 14px rgb(10 8 40 / 40%); }
.deck > * { position: relative; }
.top { position: relative; display: block; }
/* Mũi tên quay quanh lá bài theo chiều chơi. */
.direction { position: absolute; top: 50%; left: 50%; width: calc(var(--cw) * 1.75); margin: calc(var(--cw) * -0.875) 0 0 calc(var(--cw) * -0.875); fill: none; stroke: rgb(255 255 255 / 55%); stroke-width: 9; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; animation: turn 9s linear infinite; }
.direction.back { animation-name: turn-back; }
.top > :deep(.card) { position: relative; z-index: 1; }
@keyframes turn { to { rotate: 360deg; } }
@keyframes turn-back { from { scale: -1 1; } to { scale: -1 1; rotate: -360deg; } }
.color { position: relative; z-index: 1; justify-self: start; box-shadow: 0 0 0 2px #fff; padding: 5px 10px; border-radius: 8px; font-weight: 800; font-size: 14px; text-align: center; }
.c0 { --side: #9c1a2c; background: #e8334a !important; color: #fff; }
.c1 { --side: #b97d00; background: #ffb800 !important; color: var(--ink) !important; }
.c2 { --side: #0f6a3d; background: #1b9e5f !important; color: #fff; }
.c3 { --side: #174fa3; background: #2673e0 !important; color: #fff; }
/* Mặt bàn đổi theo màu đang đánh. */
.felt0 { --felt-a: #d8384e; --felt-b: #86152a; }
.felt1 { --felt-a: #d99a10; --felt-b: #8a5600; }
.felt2 { --felt-a: #229a62; --felt-b: #0c5634; }
.felt3 { --felt-a: #2f77d8; --felt-b: #153f86; }
.swatch { padding: 0 12px; }
.catch { --side: var(--red-deep); background: var(--red); color: #fff; }
.catch:hover:not(:disabled) { background: #ee4460; }
.off { filter: brightness(0.62) saturate(0.7); }
@media (max-width: 599px) {
  /* Từ ba nút, như lúc chọn màu, thì cần cả hàng: tạm cất tên mình để không che nút. */
  :deep(.table .bar:has(.btn:nth-child(3)) .me) { display: none; }
  :deep(.table .bar:has(.btn:nth-child(3)) .actions) { grid-column: 1 / -1; flex-wrap: nowrap; gap: 6px; }
  :deep(.table .actions:has(.btn:nth-child(3)) .btn) { flex: 1 1 auto; padding: 0 6px; white-space: nowrap; }
  /* Hai bên có người ngồi: tên màu xuống dưới lá bài. */
  :deep(.crowd) .middle { grid-template-columns: 1fr auto 1fr; gap: 8px; }
  :deep(.crowd) .color { grid-column: 1 / -1; justify-self: center; }
}
@media (max-width: 599px) and (max-height: 740px) {
  .middle { --cw: 48px; }
  .catch { min-height: 40px; }
}
@media (min-width: 600px) {
  .color { padding: 5px 12px; white-space: nowrap; }
  /* Câu nhắc dài thì câu nhắc xuống dòng, các nút vẫn cùng một hàng. */
  :deep(.table .actions) { flex-wrap: nowrap; }
  :deep(.table .actions .btn) { white-space: nowrap; }
  :deep(.table .actions:has(.btn:nth-child(3)) .btn) { padding: 0 14px; }
}
@media (min-width: 600px) and (max-height: 500px) {
  .middle { --cw: 48px; }
  /* Bàn thấp: dòng chữ nằm cạnh lá bài thay vì ở trên. */
  :deep(.center) { grid-template-columns: minmax(0, 1fr) auto minmax(0, 0.3fr); align-items: center; gap: 14px; }
  :deep(.crowd) .middle { grid-template-columns: auto auto auto; gap: 16px; }
  :deep(.crowd) .color { font-size: 12px; padding: 4px 8px; }
  :deep(.crowd .center) { grid-template-columns: minmax(0, 1fr) auto; }
  .center-text { justify-self: end; min-width: 0; max-width: 100%; overflow-wrap: anywhere; font-size: 14px; }
}
@media (min-width: 900px) and (min-height: 501px) {
  .middle { --cw: 92px; gap: 36px; }
  /* Đẩy nhẹ lên đúng tâm mặt bàn oval trên màn hình lớn. */
  :deep(.center) { padding-bottom: clamp(12px, 4vh, 44px); }
}
</style>
