<script setup lang="ts">
import {
  BIG_BLIND, SMALL_BLIND, cardLabel, evaluatePoker, pokerOdds, type Card,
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
useOpeningDeal(root, () => props.room.round, '.own .card')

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
const panel = useTemplateRef<HTMLDialogElement | HTMLElement>('panel')
const wideScreen = window.matchMedia('(min-width: 1600px) and (min-height: 760px)')
const wide = ref(wideScreen.matches)
function closeStats() {
  if (panel.value instanceof HTMLDialogElement) panel.value.close()
}
function openStats() {
  inspecting.value = true
  if (panel.value instanceof HTMLDialogElement) panel.value.showModal()
}
function resizeStats() {
  closeStats()
  inspecting.value = false
  wide.value = wideScreen.matches
}
onMounted(() => wideScreen.addEventListener('change', resizeStats))
onBeforeUnmount(() => wideScreen.removeEventListener('change', resizeStats))
const historyTab = ref(false)
const inspecting = ref(false)
const historyKey = `poker:${props.room.code}:${props.room.you}`
type Round = { round: number; hand: Card[]; board: Card[]; pots: string[]; net: string }
// Các ván lưu trước đây dùng nhãn như "6♥ 8♠".
const deck = Array.from({ length: 52 }, (_, i) => i)
function historyCards(value: string | Card[]) {
  if (Array.isArray(value)) return value
  return value.split(' ').map(label => deck.findIndex(card => cardLabel(card) === label)).filter(card => card >= 0)
}
const rounds = ref<Round[]>([])
try {
  const saved = JSON.parse(sessionStorage.getItem(historyKey) ?? '[]')
  if (Array.isArray(saved)) rounds.value = saved.map(item => ({
    ...item, hand: historyCards(item.hand), board: historyCards(item.board),
  }))
} catch { /* Trình duyệt có thể chặn lưu trữ. */ }

watch(() => game.value.result ? props.room.round : null, (round) => {
  if (round === null || rounds.value.some(item => item.round === round)) return
  const { hand, board, you } = game.value
  const net = change(you)
  rounds.value = [{
    round, hand: [...hand], board: [...board],
    pots: potLines.value, net: (net > 0 ? '+' : '') + showScore(net, unitOf(props.room)),
  }, ...rounds.value].slice(0, 30)
  try {
    sessionStorage.setItem(historyKey, JSON.stringify(rounds.value))
  } catch { /* Vẫn xem được trong bộ nhớ. */ }
}, { immediate: true })

// Giữ nguyên mẫu khi chỉ thay đổi cược hoặc đồng hồ.
const visibleCards = computed(() => [...game.value.hand, ...game.value.board].join(','))
const odds = computed(() => {
  const cards = visibleCards.value.split(',').map(Number)
  return pokerOdds(cards.slice(0, 2), cards.slice(2), max => Math.floor(Math.random() * max))
})
watch(() => props.room.round, closeStats)
</script>

<template>
  <div ref="root" :class="{ wide }">
    <TableFrame
      :room="room" :you="game.you" :active="game.turn === null ? [] : [game.turn]" :hint="hint"
      :notes="notes" :dim="game.folded" :bets="game.bets" :gains="game.stacks.map((_, seat) => change(seat))"
      :champions="champions"
      @back="emit('back')"
    >
      <template #tools>
        <button v-if="!wide" class="analysis" aria-label="Dự đoán và lịch sử" title="Dự đoán và lịch sử" @click="openStats">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
            <path d="M3 21h18M6 16v-5m6 5V4m6 12V8" />
          </svg>
        </button>
      </template>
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
    <component :is="wide ? 'aside' : 'dialog'" ref="panel" class="stats" aria-label="Thống kê Poker" @keydown.stop @close="inspecting = false">
      <header v-if="!wide">
        <button :aria-pressed="!historyTab" @click="historyTab = false">Dự đoán</button>
        <button :aria-pressed="historyTab" @click="historyTab = true">Lịch sử</button>
        <button aria-label="Đóng thống kê" @click="closeStats">×</button>
      </header>
      <section v-if="wide || (inspecting && !historyTab)">
        <h3 v-if="wide">Dự đoán</h3>
        <strong>{{ game.hand.map(cardLabel).join(' ') }} · {{ strength || 'Trước flop' }}</strong>
        <p>{{ game.board.map(cardLabel).join(' ') || 'Chưa mở bài chung' }}</p>
        <p>Hạng bài khi mở đủ 5 lá chung</p>
        <div v-for="row in odds" :key="row.name" class="chance">
          {{ HAND_NAMES[row.name] }}
          <meter min="0" max="100" :value="row.percent" />
          {{ row.percent.toLocaleString('vi-VN', { maximumFractionDigits: 2 }) }}%
        </div>
        <small>{{ game.board.length ? 'Tính trên mọi tổ hợp còn lại.' : 'Ước tính từ 10.000 lần chia thử.' }} Đây không phải tỷ lệ thắng.</small>
      </section>
      <section v-if="wide || historyTab" class="history">
        <h3 v-if="wide">Lịch sử <span>{{ rounds.length }}/30</span></h3>
        <p v-if="!rounds.length">Chưa có ván nào kết thúc.</p>
        <small v-else-if="!wide">30 ván gần nhất trong tab này · Phòng {{ room.code }}</small>
        <article v-for="item in rounds" :key="item.round">
          <strong>Ván {{ item.round }} <span>{{ item.net }}</span></strong>
          <div class="history-cards">
            <div>Bạn cầm<MiniCards :count="2" :faces="item.hand" /></div>
            <div>Bài chung<MiniCards v-if="item.board.length" :count="item.board.length" :faces="item.board" />
              <span v-else>Chưa mở</span>
            </div>
          </div>
          <p v-for="pot in item.pots" :key="pot">{{ pot }}</p>
        </article>
      </section>
    </component>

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
.wide .stats { display: contents; color: #faf5e8; }
.wide .stats section {
  position: fixed; z-index: 2; bottom: 18px; left: 16px;
  width: min(340px, 50vw - 590px); max-height: min(34dvh, 360px);
  overflow-y: auto; scrollbar-width: thin; scrollbar-color: #65796d transparent;
  background: rgb(15 32 26 / 94%); border: 1px solid #f6cd7640; border-radius: 16px;
  box-shadow: 0 8px 28px #0004; padding: 0 12px 12px;
}
.wide .stats .history { left: auto; right: 16px; }
.wide .stats h3 { position: sticky; top: 0; z-index: 1; display: flex; justify-content: space-between; padding: 11px 0 8px; background: #10211b; color: var(--gold); font-size: 16px; margin: 0; }
.wide .stats h3 span, .wide .stats small { color: #bfd0c7; font-size: 12px; }
.wide .stats article { border-color: #ffffff26; margin-top: 0; padding-top: 8px; }
.wide .stats article strong { color: var(--gold); }
.wide .stats .chance { grid-template-columns: 105px 1fr 57px; font-size: 13px; margin: 6px 0; }
.wide .stats .chance meter { min-width: 0; }
.history-cards { --mini: 32px; display: flex; align-items: start; gap: 16px; margin: 8px 0; font-size: 12px; }
.history-cards > div { display: grid; gap: 5px; justify-items: start; }
.history-cards .row { justify-content: start; }
.history-cards :deep(.slot) { flex-shrink: 0; }
@media (min-width: 1600px) and (max-width: 1780px) {
  .wide .history-cards { --mini: clamp(22px, 7vw - 90px, 32px); gap: 10px; }
}
.analysis { display: grid; place-items: center; color: var(--gold); width: 40px; height: 40px; }
@media (min-width: 900px) and (min-height: 501px) {
  .analysis { position: fixed; top: 32px; right: 28px; }
}
@media (min-width: 600px) and (max-height: 500px) {
  .analysis { position: fixed; top: 10px; right: max(12px, env(safe-area-inset-right)); width: 34px; }
}
.stats { margin: auto; padding: 0; width: min(370px, 94vw); max-height: 82dvh; border: none; border-radius: 18px; background: var(--paper); color: var(--ink); font-size: 14px; }
.stats::backdrop { background: #06151388; }
.stats header { display: grid; grid-template-columns: 1fr 1fr 44px; position: sticky; top: 0; background: var(--night); }
.stats button { color: var(--paper); font-weight: 700; height: 46px; background: transparent; }
.stats button[aria-pressed=true] { color: var(--gold); box-shadow: inset 0 -3px var(--gold); }
.stats button:last-child { font-size: 24px; }
.stats section { padding: 16px; overflow-wrap: anywhere; }
.stats article { border-top: 1px solid #21163730; padding-top: 12px; margin-top: 12px; }
.stats strong { display: flex; justify-content: space-between; font-size: 16px; }
.stats p { margin: 6px 0; font-size: 14px; font-weight: 500; text-align: left; }
.stats small { display: block; line-height: 1.5; }
.chance { display: grid; grid-template-columns: 115px 1fr 65px; align-items: center; margin: 10px 0; }
.chance meter { width: 92%; }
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
