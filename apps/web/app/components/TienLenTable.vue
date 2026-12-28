<script setup lang="ts">
import {
  beats, cardLabel, classify, legalCombos, suggestCombos, tapCard,
  type Card, type InstantWin, type LeftoverPenalty, type TienLenMove, type TienLenView,
} from '@game/core'
import type { RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView; view: TienLenView }>()
const emit = defineEmits<{ move: [move: TienLenMove]; back: []; start: []; lobby: [] }>()

const game = computed(() => props.view)
const seats = computed(() => props.room.table!.seats)
const myTurn = computed(() => game.value.turn === game.value.you)
const placeName = (seat: number) => {
  const place = game.value.finished.indexOf(seat) + 1
  return place === 1 ? 'Về nhất' : `Về thứ ${place}`
}

// --- Chọn lá ---
const selected = ref(new Set<Card>())
watch(game, (now) => {
  selected.value = new Set([...selected.value].filter((card) => now.hand.includes(card)))
})
watch(() => props.room.round, () => selected.value.clear())
/** Tới lượt mình và phải đè bài thì chạm một lá là nhấc cả bộ; còn lại thì chọn từng lá. */
function toggle(card: Card) {
  const { hand, table, mustInclude } = game.value
  selected.value = new Set(tapCard(hand, [...selected.value], card, (myTurn.value && table?.combo) || null, mustInclude))
}

const combo = computed(() => classify([...selected.value]))
const canPass = computed(() => myTurn.value && game.value.table !== null)
const canPlay = computed(() => {
  if (!myTurn.value || !combo.value) return false
  const { table, mustInclude } = game.value
  if (mustInclude !== null && !combo.value.cards.includes(mustInclude)) return false
  return !table || beats(combo.value, table.combo)
})
/** Các bộ nên đánh, tốt nhất đứng đầu. Rỗng nghĩa là không có bộ nào hợp lệ. */
const suggestions = computed(() =>
  myTurn.value ? suggestCombos(game.value.hand, game.value.table?.combo ?? null, game.value.mustInclude) : [],
)
const hasLegalPlay = computed(() => suggestions.value.length > 0)
/** Nhấc bộ gợi ý kế tiếp lên; hết thì quay lại bộ đầu. */
function suggest() {
  const now = [...selected.value].sort((a, b) => a - b).join()
  const at = suggestions.value.findIndex(({ cards }) => [...cards].sort((a, b) => a - b).join() === now)
  const next = suggestions.value[(at + 1) % suggestions.value.length]
  if (next) selected.value = new Set(next.cards)
}
/** Những lá nằm trong ít nhất một bộ đè được; null là không cần làm tối lá nào. */
const playable = computed(() => {
  const { hand, table, mustInclude } = game.value
  return myTurn.value && table ? new Set(legalCombos(hand, table.combo, mustInclude).flatMap(({ cards }) => cards)) : null
})

const hint = computed(() => {
  const { finished, you, passed, table, mustInclude } = game.value
  if (finished.includes(you)) return 'Bạn đã hết bài'
  if (!myTurn.value) return passed[you] ? 'Bạn đã bỏ lượt, chờ vòng mới' : 'Chờ tới lượt bạn'
  if (!hasLegalPlay.value) return 'Không đè được, bỏ lượt thôi'
  if (selected.value.size === 0) {
    if (mustInclude !== null) return `Tới lượt bạn. Đánh bộ có ${cardLabel(mustInclude)}`
    return table ? 'Tới lượt bạn' : 'Bạn đi đầu vòng, đánh gì cũng được'
  }
  if (!combo.value) return 'Chưa thành bộ'
  if (canPlay.value) return 'Đánh được'
  return mustInclude !== null ? `Phải có ${cardLabel(mustInclude)}` : 'Không đè được bài trên bàn'
})

const pass = () => emit('move', { type: 'pass' })
function submit() {
  if (canPlay.value) emit('move', { type: 'play', cards: combo.value!.cards })
}

function onKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || game.value.result) return
  if (event.key === 'Enter') {
    // Đang đứng ở nút hoặc link thì để Enter bấm nút đó như thường; lá bài dùng phím cách.
    if ((event.target as HTMLElement).closest('.btn, a')) return
    event.preventDefault()
    submit()
  } else if (event.key.toLowerCase() === 'b' && canPass.value) pass()
  else if (event.key === 'Escape') selected.value.clear()
  else if (event.key.toLowerCase() === 'g') suggest()
}
onMounted(() => addEventListener('keydown', onKey))
onBeforeUnmount(() => removeEventListener('keydown', onKey))

// --- Animation ---
const root = useTemplateRef('root')
watch(
  () => game.value.table,
  async (table, before) => {
    // Mỗi trạng thái là một object mới, chỉ bay khi bài trên bàn thật sự đổi.
    if (!table || before?.combo.cards.join() === table.combo.cards.join()) return
    // Watcher chạy trước khi vẽ lại, nên lúc này bài vừa đánh vẫn còn trên tay mình.
    const starts = table.combo.cards.map((card) => root.value?.querySelector(`[data-card="${card}"]`)?.getBoundingClientRect())
    await nextTick()
    flyFrom(root.value?.querySelector(`[data-seat="${table.player}"]`), root.value?.querySelector('.pile')?.children, starts)
    if (table.chop) stamp('Chặt!')
  },
)
const deal = () => dealIn(root.value?.querySelectorAll('.hand li'))
watch(() => props.room.round, () => nextTick(deal))
onMounted(deal)

// --- Kết quả ---
const INSTANT_NAMES: Record<InstantWin, string> = {
  'four-twos': 'tứ quý heo',
  dragon: 'sảnh rồng',
  'five-pair-run': 'năm đôi thông',
  'six-pairs': 'sáu đôi',
}
/** Tới trắng thì chưa ai kịp đánh lá nào, hiện bảng ngay. */
const showResult = useDelayedResult(() => game.value.result !== null, () => (game.value.result?.instant ? 0 : 1200))
const title = computed(() => {
  const { result, you } = game.value
  if (!result) return ''
  if (result.instant) return 'Tới trắng'
  const place = result.ranking.indexOf(you)
  if (place === 0) return 'Bạn về nhất'
  return place === seats.value.length - 1 ? 'Bạn về bét' : `Bạn về thứ ${place + 1}`
})
const subtitle = computed(() => {
  const { result, you } = game.value
  if (!result?.instant) return undefined
  const winner = result.ranking[0]!
  return `${winner === you ? 'Bạn' : seats.value[winner]!.name} có ${INSTANT_NAMES[result.instant]}`
})
const rows = computed(() => {
  const { result } = game.value
  if (!result) return []
  const rest = seats.value.map((_, seat) => seat).filter((seat) => !result.ranking.includes(seat))
  return [...result.ranking, ...rest].map((seat) => ({
    seat,
    score: result.scores[seat]!,
    note: describe(result.penalties[seat] ?? null),
    bad: true,
  }))
})
function describe(penalty: LeftoverPenalty | null): string {
  if (!penalty?.total) return ''
  const parts = [
    penalty.blackTwos && `${penalty.blackTwos} heo đen`,
    penalty.redTwos && `${penalty.redTwos} heo đỏ`,
    penalty.bombs && `${penalty.bombs} hàng`,
  ].filter(Boolean)
  const { coins, stake } = props.room.config
  return `Thối ${parts.join(', ')}: −${coins ? showScore(penalty.total * stake, 'xu') : penalty.total}`
}
</script>

<template>
  <div ref="root">
    <TableFrame
      :room="room"
      :you="game.you"
      :active="game.turn === null ? [] : [game.turn]"
      :hint="hint"
      :notes="game.passed.map((passed) => (passed ? 'Bỏ lượt' : undefined))"
      :dim="game.passed"
      @back="emit('back')"
    >
      <template #seat="{ seat }">
        <template v-if="game.finished.includes(seat)">{{ placeName(seat) }}</template>
        <CardCount v-else :count="game.cardCounts[seat]!" />
      </template>

      <template #center>
        <div v-if="game.table" class="played">
          <p :class="{ chop: game.table.chop }">
            {{ game.table.player === game.you ? 'Bạn' : seats[game.table.player]!.name }}
            {{ game.table.chop ? 'chặt!' : 'đánh' }}
          </p>
          <div
            :key="game.table.combo.cards.join()"
            class="pile"
            role="img"
            :aria-label="game.table.combo.cards.map(cardLabel).join(' ')"
          >
            <PlayingCard v-for="card in game.table.combo.cards" :key="card" :card="card" />
          </div>
        </div>
        <p v-else>Vòng mới</p>
      </template>

      <template #actions>
        <button class="btn" :class="{ plain: hasLegalPlay }" :disabled="!canPass" aria-keyshortcuts="B" @click="pass">Bỏ lượt <kbd>B</kbd></button>
        <button class="btn plain" :disabled="!hasLegalPlay" aria-keyshortcuts="G" @click="suggest">Gợi ý <kbd>G</kbd></button>
        <button class="btn" :disabled="!canPlay" aria-keyshortcuts="Enter" @click="submit">Đánh <kbd>Enter</kbd></button>
      </template>

      <template #hand>
        <HandCards :cards="game.hand" :pressed="(card) => selected.has(card)" :label="cardLabel" @pick="toggle">
          <template #default="{ card }"><PlayingCard :card="card" :class="{ off: playable && !playable.has(card) }" /></template>
        </HandCards>
      </template>
    </TableFrame>

    <ResultPanel
      v-if="game.result && showResult"
      :room="room" :you="game.you" :title="title" :subtitle="subtitle" :rows="rows"
      @start="emit('start')" @lobby="emit('lobby')"
    >
      <template #cards="{ seat }">
        <PlayingCard v-for="card in game.result.hands[seat]" :key="card" :card="card" />
      </template>
    </ResultPanel>
  </div>
</template>

<style scoped>
.played { display: grid; justify-items: center; gap: 8px; }
p { font-weight: 600; }
.chop { font: 400 30px/1.2 var(--display); color: var(--gold); }
.pile { --cw: clamp(46px, 13vw, 62px); display: flex; }
.pile > * + * { margin-left: calc(var(--cw) * -0.42); }
/* Bài thả xuống bàn không bao giờ thẳng hàng. */
.pile > :nth-child(odd) { rotate: -3deg; }
.pile > :nth-child(even) { rotate: 2.5deg; translate: 0 3px; }

/* Lá không đè được bài trên bàn thì tối đi, vẫn chạm được. */
.card { transition: filter 0.2s; }
.card.off { filter: brightness(0.52) saturate(0.7); }

/* Điện thoại dọc: ba nút nằm riêng một hàng, chia đều cho dễ bấm. */
@media (max-width: 599px) {
  :deep(.bar) { grid-template-columns: minmax(0, 1fr); margin-bottom: 26px; }
  :deep(.bar .me) { grid-row: 2; }
  :deep(.actions) { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; }
  :deep(.actions .btn) { padding: 0 8px; }
}
/* Ba nút luôn cùng một hàng, kể cả khi câu nhắc dài. */
@media (min-width: 600px) {
  :deep(.bar) { width: min(100%, 1120px); }
  :deep(.actions) { flex-wrap: nowrap; }
  :deep(.actions .btn) { white-space: nowrap; }
}
@media (min-width: 600px) and (max-height: 500px) {
  :deep(.actions .btn) { padding: 0 13px; }
  :deep(.bar) { margin-bottom: 20px; }
  .played { grid-auto-flow: column; align-items: center; gap: 14px; }
  .pile { --cw: 42px; }
}
@media (min-width: 900px) and (min-height: 501px) {
  .pile { --cw: 84px; }
  /* Chừa chỗ cho bài nhấc lên, để không chạm vào nút. */
  :deep(.bar) { margin-bottom: 32px; }
}
</style>
