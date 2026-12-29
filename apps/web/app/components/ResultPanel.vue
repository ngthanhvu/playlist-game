<script setup lang="ts">
import type { RoomView } from '@game/shared'

export interface ResultRow {
  seat: number
  score: number
  note?: string
  /** Ghi chú xấu (thối, quắc) thì tô đỏ. */
  bad?: boolean
}

const props = withDefaults(
  defineProps<{ room: RoomView; you: number; title: string; subtitle?: string; rows: ResultRow[]; again?: string; champions?: number[] }>(),
  { again: 'Chia ván mới' },
)
const slots = useSlots()
defineEmits<{ start: []; lobby: [] }>()

const table = computed(() => props.room.table!)
const matchOver = props.room.table!.match?.over ?? false
/** Thẻ gọn hay bảng đủ bài và ghi chú từng người. Hết trận thì mở sẵn bảng xếp hạng. */
const full = ref(matchOver)
const board = ref(matchOver)

const isHost = computed(() => props.room.host === props.room.you)
const unit = computed(() => unitOf(props.room))
/** Ở bàn ăn xu thì hiện số xu thật server đã cộng trừ, thay cho điểm của game. */
const change = (row: ResultRow) => table.value.xu?.[row.seat] ?? row.score
const seatName = (seat: number) => (seat === props.you ? 'Bạn' : table.value.seats[seat]!.name)
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${props.room.config.coins ? formatXu(Math.abs(n)) : Math.abs(n)}`
const mine = computed(() => props.rows.find((row) => row.seat === props.you))
/** Game đếm ván thắng thì tiêu đề đã nói đủ, khỏi ghi +1 và 0. */
const counted = computed(() => unit.value !== 'ván')
/** Ca rô, Ô ăn quan chơi vui thì trên bàn đã thấy hết, không có gì để mở thêm. */
const hasDetails = computed(() => counted.value || Boolean(slots.cards || slots.default || slots.board))

// Server gửi số mili giây còn lại, client tự đếm từ lúc nhận.
const now = ref(performance.now())
const receivedAt = ref(now.value)
watch(() => props.room, () => (receivedAt.value = now.value = performance.now()))
const waitMs = computed(() => (table.value.tickMs === null ? null : Math.max(0, table.value.tickMs - (now.value - receivedAt.value))))
const wholeMs = Math.max(1, waitMs.value ?? 1)

/** Thẻ gọn nằm ngay trên bài của mình, đè lên thanh nút lúc này không dùng tới, để vẫn thấy bàn và bài vừa lật. */
const bottom = ref(8)
/** Bàn cờ màn rộng: tên mình ở cột bên phải, thẻ nằm gọn trong cột đó để không che hàng thắng. */
const beside = ref<number | null>(null)
const anchor = () => {
  const bar = document.querySelector('.table .mine .bar')
  if (!bar) return
  const { left, bottom: low } = bar.getBoundingClientRect()
  beside.value = left > innerWidth / 2 ? innerWidth - left - 8 : null
  bottom.value = beside.value === null ? Math.max(8, innerHeight - low) : 8
}
let ticker: ReturnType<typeof setInterval>
onMounted(() => {
  anchor()
  addEventListener('resize', anchor)
  ticker = setInterval(() => (now.value = performance.now()), 250)
  if (mine.value && change(mine.value) > 0) confetti()
})
onBeforeUnmount(() => {
  removeEventListener('resize', anchor)
  clearInterval(ticker)
})
</script>

<template>
  <section
    class="panel sheet" :class="{ full, timed: waitMs !== null, beside: beside !== null, short: !hasDetails }" role="dialog" aria-labelledby="result-title"
    :style="{ '--bottom': `${bottom}px`, '--beside': `${beside}px`, '--left': (waitMs ?? 0) / wholeMs }"
  >
    <header>
      <h2 id="result-title"><WinnerCup v-if="champions?.includes(you)" aria-hidden="true" />{{ title }}</h2>
      <p v-if="!full && counted && mine" class="gain">
        <span class="score" :class="{ up: change(mine) > 0, down: change(mine) < 0 }">{{ signed(change(mine)) }}</span>
        <span class="total">{{ unit === 'điểm' ? 'tổng' : 'còn' }} {{ showScore(table.seats[you]!.score, unit) }}</span>
      </p>
    </header>
    <p v-if="subtitle" class="subtitle">{{ subtitle }}</p>
    <p v-if="table.reward" class="reward"><XuIcon /> Thắng bàn có bot, thưởng {{ table.reward }} xu</p>

    <ul v-if="!full && counted" class="brief">
      <li v-for="row in rows.filter((one) => one.seat !== you)" :key="row.seat">
        <span class="face"><AvatarFace :avatar="table.seats[row.seat]!.avatar" /><WinnerCup v-if="champions?.includes(row.seat)" /></span><span class="hidden">{{ seatName(row.seat) }}</span>
        <span class="score" :class="{ up: change(row) > 0, down: change(row) < 0 }">{{ signed(change(row)) }}</span>
      </li>
    </ul>
    <template v-else-if="full">
      <div class="extra"><slot /></div>
      <div v-if="slots.board" class="tabs" role="group" aria-label="Xem">
        <button :aria-pressed="!board" @click="board = false">Ván này</button>
        <button :aria-pressed="board" @click="board = true">Xếp hạng</button>
      </div>
      <slot v-if="board" name="board" />
      <ol v-else>
        <li v-for="(row, i) in rows" :key="row.seat" :class="{ me: row.seat === you }" :style="{ '--i': i }">
          <span class="name"><AvatarFace :avatar="table.seats[row.seat]!.avatar" />{{ seatName(row.seat) }}<WinnerCup v-if="champions?.includes(row.seat)" /></span>
          <span class="score" :class="{ up: change(row) > 0, down: change(row) < 0 }">{{ signed(change(row)) }}</span>
          <span class="total">{{ showScore(table.seats[row.seat]!.score, unit) }}</span>
          <div class="detail">
            <div class="cards"><slot name="cards" :seat="row.seat" /></div>
            <span v-if="row.note" class="note" :class="{ bad: row.bad }">{{ row.note }}</span>
          </div>
        </li>
      </ol>
    </template>

    <footer>
      <p class="next">
        <template v-if="waitMs !== null">Ván mới sau <b>{{ Math.ceil(waitMs / 1000) }}s</b></template>
        <template v-else-if="!isHost">Chờ chủ phòng mở trận mới…</template>
      </p>
      <button v-if="!matchOver && hasDetails" class="btn plain small" :aria-expanded="full" @click="full = !full">{{ full ? 'Thu gọn' : 'Chi tiết' }}</button>
      <template v-if="isHost">
        <button class="btn plain small" @click="$emit('lobby')">Về phòng chờ</button>
        <button class="btn small" @click="$emit('start')">{{ again }}</button>
      </template>
    </footer>
  </section>
</template>

<style scoped>
/* Không phủ tối bàn: thẻ gọn nổi trên bàn, hết giờ thì tự mất khi ván mới bắt đầu. */
.panel { position: fixed; z-index: 10; bottom: var(--bottom); left: 50%; display: flex; flex-direction: column; gap: 8px; width: min(100% - 16px, 520px); max-height: calc(100dvh - 24px); padding: 14px 16px 12px; overflow: hidden; translate: -50% 0; animation: rise 0.4s cubic-bezier(0.25, 1.4, 0.5, 1); }
.panel.full { top: 0; bottom: 0; height: fit-content; margin-block: auto; gap: 12px; }
/* Vạch vàng ngắn dần tới lúc sang ván mới. */
.timed::before { content: ''; position: absolute; inset: 0 0 auto; height: 5px; background: var(--gold); transform: scaleX(var(--left)); transform-origin: left; transition: transform 0.25s linear; }
@keyframes rise { from { transform: translateY(40px) scale(0.94); opacity: 0; } }
@keyframes slide { from { transform: translateX(-24px); opacity: 0; } }
.panel > * { flex: none; }
header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
h2 { min-width: 0; font: 400 24px/1.25 var(--display); color: var(--red); overflow-wrap: anywhere; }
h2 > .winner-cup { display: inline-block; width: 1.15em; margin-right: 7px; vertical-align: -0.2em; rotate: -10deg; }
.brief .face { position: relative; flex: none; }
.brief .winner-cup { position: absolute; top: -7px; left: -6px; width: 17px; rotate: -16deg; }
.name .winner-cup { flex: none; width: 20px; }
.full header { justify-content: center; }
.full h2 { font-size: 30px; text-align: center; }
.gain { display: grid; flex: none; text-align: right; line-height: 1.2; }
.gain .score { font-size: 26px; }
.gain .total { font-size: 13px; }
.subtitle { font-weight: 600; }
.full .subtitle { text-align: center; }
.reward { color: var(--green-deep); font-weight: 700; }
.full .reward { text-align: center; }
.score { font-size: 20px; font-weight: 800; font-variant-numeric: tabular-nums; }
.score.up { color: var(--green-deep); }
.score.down { color: var(--red); }
.total { color: var(--ink-soft); text-align: right; font-variant-numeric: tabular-nums; }

.brief { --avatar: 24px; display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; }
.brief li { display: flex; align-items: center; gap: 5px; padding: 2px 9px 2px 3px; border-radius: 99px; background: #ece7fb; }
.brief .score { font-size: 15px; }
.hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

.tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 14px; background: #ece7fb; }
.tabs button { min-height: 40px; border: 0; border-radius: 11px; background: none; color: inherit; font-weight: 600; }
.tabs button[aria-pressed='true'] { background: #fff; box-shadow: 0 2px 5px rgb(10 8 40 / 18%); font-weight: 800; }
.panel > ol, .panel > :slotted(.standings) { flex: 0 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
.extra { display: grid; justify-items: center; }
.extra:empty, .cards:empty { display: none; }
ol li { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(92px, auto); align-items: center; gap: 4px 12px; padding: 8px 0; border-top: 1px solid rgb(29 26 61 / 14%); animation: slide 0.3s ease-out backwards; animation-delay: calc(var(--i) * 0.04s); }
.name { --avatar: 28px; display: flex; align-items: center; gap: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.me .name { font-weight: 800; }
.detail { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; }
.cards { --cw: 38px; display: flex; flex-wrap: wrap; row-gap: 4px; padding-right: 13px; }
.cards :slotted(*) { flex: none; margin-right: -13px; }
.note { font-weight: 600; }
.note.bad { color: var(--red); }

footer { display: flex; align-items: center; justify-content: end; gap: 8px; padding-bottom: 4px; }
.next { flex: 1; color: var(--ink-soft); font-size: 14px; font-weight: 600; line-height: 1.25; }
.next b { display: inline-block; min-width: 2em; color: var(--ink); font-variant-numeric: tabular-nums; }
footer .btn { white-space: nowrap; }
@media (max-width: 599px) {
  .panel { padding-inline: 12px; }
  footer { gap: 6px; }
  footer .btn { padding: 0 9px; font-size: 14px; }
}
/* Màn hẹp nhất: giờ chờ lên một dòng riêng, các nút chia đều. */
@media (max-width: 419px) {
  footer { flex-wrap: wrap; }
  .panel:not(.short) .next { flex: 1 0 100%; }
  .next:empty { display: none; }
  .panel:not(.short) footer .btn { flex: 1 1 auto; padding: 0 6px; }
}

/* Điện thoại ngang: thấp, nên bớt khoảng trống và rải bài cùng dòng với tên. */
@media (min-width: 600px) and (max-height: 500px) {
  .panel { gap: 4px; padding: 10px 14px 6px; }
  .panel.full { gap: 4px; width: min(100% - 16px, 660px); max-height: calc(100dvh - 12px); }
  h2, .full h2 { font-size: 21px; }
  .gain { display: flex; align-items: baseline; gap: 8px; }
  .gain .score { font-size: 21px; }
  footer .btn { min-height: 38px; }
  .tabs button { min-height: 32px; }
  ol li { grid-template-columns: 116px minmax(0, 1fr) auto 92px; padding: 4px 0; }
  .detail { grid-area: 1 / 2; flex-wrap: nowrap; }
  .cards { --cw: 28px; }
  .note { font-size: 14px; line-height: 1.2; }
}
.panel.beside:not(.full) { left: auto; right: 8px; width: min(var(--beside), 340px); translate: none; }
.beside:not(.full) footer { flex-wrap: wrap; }
.beside:not(.full) .next { flex: 1 0 100%; }
.beside:not(.full) footer .btn { flex: 1 1 auto; padding: 0 8px; }
</style>
