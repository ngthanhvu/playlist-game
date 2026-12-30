<script setup lang="ts">
import type { RoomView } from '@game/shared'

/**
 * Khung chung của mọi bàn chơi: đối thủ, giữa bàn, thanh trạng thái, nút và bài của mình.
 * Slot: `seat` (bài của mỗi đối thủ), `bet` (dòng cược của họ), `center`, `actions`, `hand`.
 */
const props = defineProps<{
  room: RoomView
  you: number
  active: number[]
  hint: string
  /** Ghi chú và làm mờ từng ghế. */
  notes?: (string | undefined)[]
  dim?: boolean[]
  /** Tiền cược từng ghế; tăng thì phỉnh bay vào giữa bàn. */
  bets?: (number | null)[]
  /** Lời lỗ thật của ván, khi điểm trên ghế đã trừ tiền cược từ trước (Poker). */
  gains?: number[]
  /** Ghế về nhất: đội cúp, và pháo nổ ở nhân vật lúc vừa thắng. */
  champions?: number[]
}>()
const emit = defineEmits<{ back: [] }>()

const table = computed(() => props.room.table!)
const unit = computed(() => unitOf(props.room))
const myTurn = computed(() => props.active.includes(props.you))
const me = computed(() => table.value.seats[props.you]!)

/** Đối thủ theo thứ tự lượt, bắt đầu từ người ngồi ngay sau mình. */
const opponents = computed(() =>
  table.value.seats.slice(1).map((_, i) => (props.you + 1 + i) % table.value.seats.length),
)

/**
 * Chỗ ngồi quanh bàn, mình ngồi dưới: số người bên trái, đối diện, bên phải.
 * Màn dọc hẹp ngang nên bàn đông thì dồn sang hai bên nhiều hơn.
 */
const AROUND: [number, number, number][] = [[0, 0, 0], [0, 1, 0], [1, 0, 1], [1, 1, 1], [1, 2, 1], [1, 3, 1], [2, 2, 2], [2, 3, 2], [2, 4, 2], [2, 5, 2]]
const AROUND_TALL: Record<number, [number, number, number]> = { 5: [2, 1, 2], 7: [3, 1, 3], 8: [3, 2, 3], 9: [3, 3, 3] }
const tallQuery = matchMedia('(max-width: 899px) and (min-height: 501px)')
const tall = ref(tallQuery.matches)
const onTall = () => (tall.value = tallQuery.matches)
onMounted(() => tallQuery.addEventListener('change', onTall))
onBeforeUnmount(() => tallQuery.removeEventListener('change', onTall))
const sides = computed(() => {
  const all = opponents.value
  const [left, across] = (tall.value && AROUND_TALL[all.length]) || AROUND[all.length]!
  return [
    { name: 'left', seats: all.slice(0, left) },
    { name: 'across', seats: all.slice(left, left + across) },
    { name: 'right', seats: all.slice(left + across) },
  ]
})

// Đồng hồ: server gửi số mili giây còn lại, client tự đếm từ lúc nhận để không phụ thuộc giờ máy.
const now = ref(performance.now())
const receivedAt = ref(now.value)
watch(() => props.room, () => (receivedAt.value = now.value = performance.now()))
let ticker: ReturnType<typeof setInterval>
onMounted(() => (ticker = setInterval(() => (now.value = performance.now()), 250)))
onBeforeUnmount(() => clearInterval(ticker))
function seconds(seat: number): number | null {
  const timer = table.value.timers.find((t) => t.seat === seat)
  if (!timer) return null
  // Server cộng thêm thời gian chiếu nước đi, nên có lúc còn nhiều hơn một lượt.
  const left = Math.ceil((timer.ms - (now.value - receivedAt.value)) / 1000)
  return Math.min(props.room.config.turnSeconds, Math.max(0, left))
}
const mySeconds = computed(() => (myTurn.value ? seconds(props.you) : null))
/** Phần thời gian còn lại, vẽ thành vòng quanh nhân vật. */
const left = (seat: number) => (seconds(seat) ?? 0) / props.room.config.turnSeconds

// --- Phỉnh và điểm bay ---
const root = useTemplateRef('root')
const seatAt = (seat: number) => root.value?.querySelector(seat === props.you ? '.me' : `[data-seat="${seat}"]`)
const pot = () => root.value?.querySelector('.center')
watch(() => props.bets, (now, before) => {
  now?.forEach((bet, seat) => {
    const more = (bet ?? 0) - (before?.[seat] ?? 0)
    if (more > 0) toss('chip', seatAt(seat), pot(), 1 + Math.ceil(more / 25))
  })
})
watch(
  () => ({ round: props.room.round, scores: table.value.seats.map((seat) => seat.score) }),
  (now, before) => {
    if (props.room.status !== 'over' || now.round !== before.round) return
    now.scores.forEach((score, seat) => {
      const change = score - before.scores[seat]!
      const gain = props.gains?.[seat] ?? change
      floatScore(seatAt(seat), gain, gain > 0 ? 0.6 : 0.2)
      if (unit.value !== 'chip' && unit.value !== 'xu') return
      if (change > 0) toss('chip', pot(), seatAt(seat), 2 + Math.ceil(change / 25), 0.45)
      else if (change < 0) toss('chip', seatAt(seat), pot(), 1 + Math.ceil(-change / 40))
    })
  },
)

// --- Ăn mừng người về nhất ---
/** Mỗi trạng thái là một mảng mới, nên so bằng chữ; về nhất giữa ván rồi thì hết ván không nổ lại. */
const crowned = computed(() => (props.champions?.length ? `${props.room.round}:${props.champions.join()}` : ''))
const celebrate = () => props.champions?.forEach((seat, i) => cheer(root.value?.querySelector(`[data-member="${table.value.seats[seat]!.id}"]`), i * 0.25))
watch(crowned, (now) => {
  if (now) void nextTick(celebrate)
})
// Tới trắng ngay ván đầu thì bàn vừa mở ra đã có người thắng.
onMounted(() => {
  if (crowned.value && props.room.status === 'over') celebrate()
})
</script>

<template>
  <div ref="root" class="table" :class="[`n${opponents.length}`, opponents.length > 3 ? 'crowd' : 'few', `scene-${table.game}`, { bets: ['poker', 'baicao', 'lieng'].includes(table.game) }]">
    <TableFelt v-if="table.game !== 'cotuong' && table.game !== 'caro' && table.game !== 'oanquan' && table.game !== 'cangua'" />
    <div class="corner">
      <NuxtLink class="leave" to="/" aria-label="Rời bàn"><span>Rời<span> bàn</span></span></NuxtLink>
      <div class="tools"><ChatButton /><slot name="tools" /><CardGuide :config="room.config" playing /></div>
      <span class="where"><span><i>Phòng </i>{{ room.code }}</span><PingBars :id="me.id" number /></span>
      <span v-if="room.config.coins">{{ stakeText(room.config) }}</span>
    </div>

    <div class="opponents" :style="{ '--n': opponents.length }">
      <div v-for="side in sides" :key="side.name" class="side" :class="side.name">
        <SeatBadge
          v-for="(seat, i) in side.seats"
          :key="seat"
          :style="{ '--off': (2 * i + 1) / side.seats.length - 1 }"
          :data-seat="seat"
          :seat="table.seats[seat]!"
          :unit="unit"
          :active="active.includes(seat)"
          :seconds="seconds(seat)"
          :left="left(seat)"
          :note="notes?.[seat]"
          :dim="dim?.[seat]"
          :champion="champions?.includes(seat)"
        >
          <slot name="seat" :seat="seat" />
          <template #bet><slot name="bet" :seat="seat" /></template>
        </SeatBadge>
      </div>
    </div>

    <section class="center" aria-live="polite"><slot name="center" /></section>

    <section class="mine" :class="{ active: myTurn }" :data-seat="you">
      <div class="bar">
        <p class="me" :class="{ turn: myTurn }" :style="{ '--left': left(you) }"><span class="face" :data-member="me.id"><AvatarFace :avatar="me.avatar" /><WinnerCup v-if="champions?.includes(you)" /></span><span class="who"><strong>{{ me.name }}</strong> <b>{{ showScore(me.score, unit) }}</b></span></p>
        <p class="hint">
          <span role="status">{{ hint }}</span>
          <span v-if="mySeconds !== null" class="clock" :class="{ low: mySeconds <= 5 }">{{ mySeconds }}s</span>
        </p>
        <div class="actions">
          <button v-if="me.auto && room.status === 'playing'" class="btn" @click="emit('back')">Bot đang đánh thay, chơi lại</button>
          <slot v-else name="actions" />
        </div>
      </div>
      <slot name="hand" />
    </section>
  </div>
</template>

<style scoped>
.table {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto auto 1fr auto;
  height: 100dvh;
  overflow: hidden;
  isolation: isolate;
  background:
    radial-gradient(circle at 16% 8%, rgb(255 184 77 / 16%), transparent 34%),
    radial-gradient(circle at 84% 8%, rgb(255 184 77 / 16%), transparent 34%),
    radial-gradient(ellipse 90% 70% at 50% 40%, var(--sky-a), var(--sky-b));
  color: #f8f3e8;
  padding: calc(20px + env(safe-area-inset-top)) max(10px, env(safe-area-inset-right))
    calc(20px + env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
}
.corner { display: flex; justify-content: space-between; gap: 12px; padding: 4px 4px 8px; }
.corner { align-items: center; }
.corner .leave { position: relative; min-height: 36px; padding: 0 14px; margin-block: -6px; border-radius: 999px; background: rgb(20 29 25 / 80%); backdrop-filter: blur(8px); color: #f6cd76; box-shadow: 0 0 0 1.5px rgb(246 205 118 / 26%), 0 6px 14px rgb(0 0 0 / 28%); }
.corner .leave:hover { box-shadow: 0 0 0 1.5px var(--gold), 0 6px 16px rgb(0 0 0 / 32%); }
.corner .leave::after { content: ''; position: absolute; inset: -6px; }
.corner > * { white-space: nowrap; }
.where { display: flex; align-items: center; gap: 8px; }
.where i { font-style: normal; }
.tools { display: flex; gap: 10px; }
/* Nút cao hơn dòng chữ, nhưng không đẩy bàn xuống. */
.tools { margin-block: -6px; }
.tools > :deep(button), .tools > :slotted(button) { border-radius: 999px; background: rgb(20 29 25 / 80%); backdrop-filter: blur(8px); box-shadow: 0 0 0 1.5px rgb(246 205 118 / 26%), 0 6px 14px rgb(0 0 0 / 28%); }
.tools > :deep(button:hover), .tools > :slotted(button:hover) { box-shadow: 0 0 0 1.5px var(--gold), 0 6px 16px rgb(0 0 0 / 32%); }

/* Tối đa 3 đối thủ trên điện thoại: một hàng phía trên. */
.opponents { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 8px; justify-items: center; }
.side { display: contents; }

.center { display: grid; align-content: center; justify-items: center; gap: 8px; min-height: 0; min-width: 0; }

.bar { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px 12px; margin-bottom: 20px; }
.me { --avatar: 44px; display: flex; align-items: center; gap: 8px; min-width: 0; }
/* Vòng thời gian quanh nhân vật của mình, giống các ghế khác. */
.face { position: relative; flex: none; }
.face > * { position: relative; }
.turn .face::before { content: ''; position: absolute; inset: -5px; border-radius: 50%; background: conic-gradient(var(--gold) calc(var(--left) * 360deg), rgb(255 255 255 / 25%) 0); transition: --left 1s linear; }
/* Cúp của người về nhất, đội lệch trên đầu nhân vật. */
.face > .winner-cup { position: absolute; top: -9px; left: -9px; width: max(22px, calc(var(--avatar) * 0.52)); rotate: -16deg; animation: crown 0.55s cubic-bezier(0.3, 1.9, 0.5, 1); }
@keyframes crown { from { transform: translateY(-26px) scale(0); } }
.me b { font-weight: 600; color: #f6cd76; }
.who { overflow: hidden; text-overflow: ellipsis; }
.hint { grid-column: 1 / -1; grid-row: 1; min-height: 24px; text-align: center; font-weight: 600; }
.mine { min-width: 0; }
.hint > :first-child:not(:empty) { display: inline-block; padding: 2px 14px; border-radius: 999px; background: rgb(20 29 25 / 82%); box-shadow: 0 0 0 1px rgb(246 205 118 / 22%); }
.mine.active .hint > :first-child { background: linear-gradient(180deg, #f9c851, #e5a324); color: #241707; font-weight: 800; box-shadow: 0 4px 12px rgb(245 179 44 / 28%); animation: call 0.4s cubic-bezier(0.3, 1.8, 0.5, 1); }
@keyframes call { from { transform: scale(0.7); } }
.clock { display: inline-block; min-width: 2.4em; margin-left: 6px; padding: 2px 8px; border-radius: 999px; background: rgb(20 29 25 / 82%); box-shadow: 0 0 0 1px rgb(246 205 118 / 22%); color: #f8f3e8; font-weight: 800; font-variant-numeric: tabular-nums; }
.clock.low { background: var(--red); box-shadow: none; color: #fff; animation: beat 0.5s ease-in-out infinite alternate; }
@keyframes beat { to { transform: scale(1.14); } }
.actions { display: flex; flex-wrap: wrap; justify-content: end; gap: 8px; }
.actions :deep(.btn) { border-radius: 999px; }
.actions :deep(.btn:not(.plain):not(.hot):not(:disabled)) { background: linear-gradient(180deg, #f9c851, #e5a324); color: #241707; --side: #9f670a; box-shadow: inset 0 1.5px 0 rgb(255 255 255 / 45%), 0 4px 0 var(--side), 0 8px 16px rgb(0 0 0 / 26%); }
.actions :deep(.btn:not(.plain):not(.hot):hover:not(:disabled)) { filter: brightness(1.06); }
.actions :deep(.btn.plain:not(:disabled)) { background: rgb(255 248 232 / 14%); color: #f8f3e8; --side: rgb(0 0 0 / 35%); box-shadow: inset 0 0 0 1.5px rgb(255 248 232 / 22%), 0 3px 0 var(--side); backdrop-filter: blur(6px); }
.actions :deep(.btn.plain:hover:not(:disabled)) { background: rgb(255 248 232 / 22%); }
.actions :deep(.btn:disabled) { background: rgb(255 248 232 / 8%); color: rgb(248 243 232 / 42%); box-shadow: inset 0 0 0 1px rgb(255 248 232 / 12%); }

/* Từ 4 đối thủ: ngồi quanh bàn. Cột trái, người đối diện và giữa bàn, cột phải; mình ở dưới. */
.crowd { grid-template-columns: 74px minmax(0, 1fr) 74px; column-gap: 6px; }
.crowd .corner, .crowd .mine { grid-column: 1 / -1; }
.crowd .opponents { display: contents; }
/* Chỗ trống chia đều giữa các ghế; `gap` chỉ là khoảng cách ít nhất. */
.crowd .side { display: flex; justify-content: space-evenly; gap: 6px; min-width: 0; min-height: 0; }
.crowd .left { grid-area: 2 / 1 / 4 / 2; flex-direction: column-reverse; }
.crowd .right { grid-area: 2 / 3 / 4 / 4; flex-direction: column; }
.crowd .across { grid-area: 2 / 2; }
.crowd .center { grid-area: 3 / 2; }
.crowd .mine { grid-row: 4; }
.crowd .side :deep(.box) { flex: none; }
.crowd .across :deep(.seat) { flex: 0 1 92px; }

/* Màn nhỏ: ghế gọn lại, đang nghĩ thì hiện thay dòng điểm. */
@media (max-width: 899px), (max-height: 500px) {
  .crowd :deep(.seat) { --avatar: 24px; --mini: 18px; gap: 4px; font-size: 13px; line-height: 1.25; }
  .crowd :deep(.box) { gap: 0; padding: 3px 2px; }
  .crowd :deep(.score), .crowd :deep(.state) { font-size: 12px; }
  .crowd :deep(.seat) { --line: 0px; }
  .crowd :deep(.active .score) { display: none; }
}
@media (max-width: 599px) {
  .hint { font-size: 14px; }
  /* Hẹp thì cắt bớt tên, giữ điểm, chứ không xuống dòng. */
  .who { display: flex; gap: 5px; white-space: nowrap; }
  .who strong { overflow: hidden; min-width: 0; text-overflow: ellipsis; }
  /* Bàn ăn xu có thêm mức cược, vẫn phải vừa một dòng. */
  .corner:has(> .where + span) { gap: 8px; font-size: 13px; }
  .corner:has(> .where + span) .leave { padding: 0 8px; }
  .crowd .side { gap: 5px; }
  .crowd .across :deep(.seat) { flex-basis: 82px; }
  .n3 :deep(.box) { width: min(100%, 102px); }
  .crowd :deep(.seat) { gap: 2px; }
  .crowd :deep(.note) { line-height: 1.15; }
}
/* Điện thoại hẹp nhất: mã phòng vẫn vừa dòng trên cùng. */
@media (max-width: 359px) {
  .corner { gap: 8px; font-size: 13px; }
  .corner .leave { padding: 0 8px; }
}
/* Ping nằm dưới mã phòng, không làm bàn thấp xuống. */
@media (max-width: 599px) {
  .where { flex-direction: column; align-items: end; gap: 0; margin-block: -6px; font-size: 14px; line-height: 1.25; }
  .where :deep(b) { text-align: right; }
}
/* Máy hẹp nhất không đủ chỗ cho cả mức cược lẫn số ms. */
@media (max-width: 359px) {
  .corner:has(> .where + span) .where :deep(b) { display: none; }
}
/* Có thêm mức cược thì mức cược nằm dưới, ping về cạnh mã phòng. */
@media (max-width: 599px) {
  .corner:has(> .where + span) { display: grid; grid-template-columns: auto 1fr auto; font-size: 12px; line-height: 1.25; }
  .corner:has(> .where + span) > :is(.leave, .tools) { grid-row: 1 / 3; }
  .corner:has(> .where + span) > span { grid-column: 3; margin-block: -4px; font-size: inherit; text-align: right; }
  .corner:has(> .where + span) > .where { flex-direction: row; justify-content: end; align-items: center; gap: 6px; }
  .corner:has(> .where + span) .where :deep(b) { font-size: inherit; }
}
@media (max-width: 599px) and (max-height: 740px) {
  .few :deep(.seat) { --avatar: 34px; gap: 6px; }
  .center { gap: 6px; }
  /* Ba ghế một cột: khung thấp lại để không chạm mã phòng và câu nhắc. */
  .crowd:is(.n7, .n8, .n9) :deep(.seat) { --avatar: 22px; line-height: 1.15; }
  .crowd:is(.n7, .n8, .n9) :deep(.box) { padding-block: 2px; }
}
@media (min-width: 600px) {
  .bar { grid-template-columns: 1fr auto 1fr; width: min(100%, 1120px); margin-inline: auto; }
  .hint { grid-column: 2; }
}
/* Máy tính bảng đứng */
@media (min-width: 600px) and (max-width: 899px) and (min-height: 501px) {
  .crowd { grid-template-columns: 120px minmax(0, 1fr) 120px; }
  .crowd .side { gap: 14px; }
  .crowd :deep(.seat) { --avatar: 40px; --mini: 28px; font-size: 15px; }
}

/* Điện thoại ngang: thấp, nên thu gọn mọi thứ. */
@media (min-width: 600px) and (max-height: 500px) {
  .table { padding-block: 16px; grid-template-rows: auto 1fr auto; }
  .table .corner { grid-area: auto; position: absolute; top: 8px; left: max(12px, env(safe-area-inset-left)); display: grid; column-gap: 10px; row-gap: 0; z-index: 1; font-size: 13px; line-height: 1.3; padding: 0; }
  .corner .leave { min-height: 24px; margin: 0 0 2px; padding: 0 8px; border-radius: 9px; }
  .tools { grid-area: 1 / 2 / 3 / 3; align-self: center; gap: 6px; margin: 0; }
  /* Góc bàn hẹp: bỏ chữ "Phòng" và "ms" để cả hàng không rộng hơn nút Rời bàn. */
  .where { justify-content: space-between; gap: 4px; font-size: 12px; line-height: 17px; }
  .where :deep(i) { display: none; }
  .where :deep(b) { min-width: 0; font-size: 12px; }
  .where :deep(.ping) { gap: 3px; }
  .where :deep(svg) { width: 14px; }
  /* Mức cược dài hơn nút Rời bàn: cho tràn sang dưới nút chat, đừng đẩy nút chat vào ghế. */
  .where + span { grid-column: 1 / -1; width: 0; }
  .tools > :deep(button), .tools > :slotted(button) { min-width: 34px; height: 34px; padding: 0 5px; }
  .me { --avatar: 34px; }
  .center { gap: 4px; }
  .bar { margin-bottom: 14px; }
  /* Câu nhắc dài thì câu nhắc xuống dòng, không phải nút: nút xuống dòng sẽ đẩy cả bàn lên. */
  .actions { flex-wrap: nowrap; }
  .actions :deep(.btn) { min-height: 44px; padding: 0 16px; white-space: nowrap; }

  /* Chữ nằm cạnh nhân vật, bài nằm cạnh khung. */
  .few { --corner: 138px; }
  /* Tiến lên có thêm nút xếp hạng. */
  .few.scene-tienlen { --corner: 176px; }
  .few .opponents { width: calc(100% - var(--corner)); margin-left: var(--corner); gap: 6px; }
  .few :deep(.seat) { --avatar: 34px; --mini: 26px; flex-direction: row; justify-content: center; gap: 6px; font-size: 14px; line-height: 1.2; }
  .few :deep(.box) { grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 6px; flex: 0 0 122px; padding: 3px 5px; }
  .few :deep(.seat) { --line: 0px; }
  .few :deep(.state) { font-size: 12px; }

  .crowd { grid-template-columns: auto minmax(0, 1fr) auto; }
  .crowd .left { grid-area: 1 / 1 / 3 / 2; padding-top: 40px; }
  .crowd .right { grid-area: 1 / 3 / 3 / 4; padding-top: 40px; }
  .crowd .across { grid-area: 1 / 2; }
  .crowd .center { grid-area: 2 / 2; }
  .crowd .mine { grid-row: 3; }
  .crowd .left :deep(.seat), .crowd .right :deep(.seat) { --avatar: 28px; flex-direction: row; width: 142px; }
  .crowd .right :deep(.seat) { flex-direction: row-reverse; }
  .crowd .left :deep(.box), .crowd .right :deep(.box) { grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 5px; width: 104px; padding-inline: 4px; }
}

/* Máy tính: luôn ngồi quanh bàn, bài nằm về phía giữa bàn. Hai cột bên bằng nhau nên giữa bàn ở đúng giữa. */
@media (min-width: 900px) and (min-height: 501px) {
  .table { padding: 28px max(28px, (100vw - 1500px) / 2); grid-template-rows: auto 1fr auto; grid-template-columns: minmax(min-content, 1fr) auto minmax(min-content, 1fr); column-gap: 16px; }
  .table .corner { grid-area: auto; position: absolute; top: 28px; left: 28px; display: grid; gap: 2px 14px; padding: 0; z-index: 1; }
  .corner .leave { min-height: 34px; margin: 0; }
  .tools { grid-area: 1 / 2 / 3 / 3; align-self: center; margin: 0; }
  .tools > :deep(button), .tools > :slotted(button) { min-width: 46px; height: 44px; }
  .opponents { display: contents; }
  .table .side { display: flex; justify-content: center; gap: 10px; }
  .table .left { grid-area: 1 / 1 / 3 / 2; flex-direction: column-reverse; align-items: start; }
  .table .right { grid-area: 1 / 3 / 3 / 4; flex-direction: column; align-items: end; }
  .table .across { grid-area: 1 / 2; }
  .table .center { grid-area: 2 / 2; }
  .table .mine { grid-area: 3 / 1 / 4 / 4; }
  .side :deep(.seat) { flex-direction: row; gap: 12px; width: auto; }
  .right :deep(.seat) { flex-direction: row-reverse; }
  .few :deep(.seat) { --avatar: 48px; --mini: 42px; --line: 0px; }
  .side :deep(.box) { flex: none; width: 150px; }
  /* Bàn ít người trên máy tính: thẻ ghế dạng viên thuốc ngang cho mặt bàn thoáng. */
  .few .side :deep(.box) { grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 10px; width: auto; min-width: 156px; max-width: 220px; padding: 7px 16px 7px 8px; border-radius: 999px; text-align: left; }
  /* Người ngồi đối diện: khung ở đúng giữa, bài bên phải. */
  .few .across :deep(.seat) { display: grid; grid-template-columns: 1fr auto 1fr; justify-items: start; }
  .few .across :deep(.box) { grid-column: 2; }

  /* Hai cột bên cố định, phần còn lại là của hàng đối diện để ngồi giãn ra. */
  .crowd.table { grid-template-columns: clamp(190px, 18vw, 270px) minmax(0, 1fr) clamp(190px, 18vw, 270px); }
  .crowd.table .side { justify-content: space-evenly; }
  .crowd.table .across { justify-content: space-around; gap: 4px; }
  .crowd .side :deep(.seat) { max-width: 100%; }
  .crowd :deep(.seat) { --avatar: 50px; --mini: 38px; }
  .crowd :deep(.chip-stack) { --w: 16px; }
  .crowd .side :deep(.box) { width: clamp(112px, 11vw, 140px); }
  .crowd .across :deep(.seat) { flex: 0 1 auto; width: clamp(82px, 9.4vw, 132px); flex-direction: column; gap: 8px; }
  .crowd .across :deep(.box) { width: 100%; }
}
/* Bàn đông thì hàng ghế đối diện sát góc bàn hơn. */
@media (min-width: 900px) and (max-width: 1199px) and (min-height: 501px) {
  .where { gap: 6px; }
  .where i { display: none; }
}
/* Laptop màn thấp: ghế thấp lại, cột trái chừa chỗ cho mã phòng, cột phải theo cho cân. */
@media (min-width: 900px) and (min-height: 501px) and (max-height: 759px) {
  .crowd :deep(.seat) { --avatar: 38px; --mini: 32px; line-height: 1.25; }
  .crowd :deep(.box) { gap: 1px; padding-block: 5px 3px; }
  .crowd :is(.left, .right) { padding-top: 48px; }
}
/* Hàng đối diện cong theo mép bàn: càng xa giữa càng thấp xuống. */
@media (min-width: 900px) and (min-height: 760px) {
  .crowd .across :deep(.seat) { margin-top: calc(var(--off) * var(--off) * 6vh); }
}

/* Poker, Bài cào và Liêng có ba nút cược và bảng tố. */
@media (max-width: 599px) {
  /* Ba nút cần cả hàng. */
  .bets .bar { grid-template-columns: minmax(0, 1fr); justify-items: center; margin-bottom: 14px; }
  .bets .me { grid-row: 2; }
  .bets .actions { justify-content: center; }
  .crowd.bets .actions { min-height: 52px; }
}
@media (max-width: 599px) and (max-height: 740px) {
  .bets .me { --avatar: 28px; }
  /* Bảng tố cao thêm hai hàng: tạm cất tên mình. */
  .few.bets .bar:has(.raise) .me { display: none; }
}
@media (min-width: 600px) and (max-width: 1000px) {
  .bets .actions { flex-wrap: nowrap; }
}
/* Bàn đông trên màn nhỏ: đã có tiền cược thì khỏi ghi thêm Theo, Blind. */
@media (max-width: 899px), (max-height: 500px) {
  .crowd.bets :deep(.box:has(.has-bet) .state) { display: none; }
}
/* Ngang ít chỗ ở hai đầu hàng ghế, để nút hỏi ngay trên mã phòng. */
@media (min-width: 600px) and (max-height: 500px) {
  .table :deep(.corner:has(.guide-button) .leave) { justify-self: start; width: 39px; padding: 0; }
  .table :deep(.corner:has(.guide-button) .leave span span) { display: none; }
  .table :deep(.corner:has(.guide-button) .where) { min-width: 74px; }
  .corner .tools :deep(.guide-button) { position: absolute; top: -2px; left: 46px; min-width: 28px; width: 28px; height: 28px; font-size: 16px; }
}
@media (min-width: 900px) and (min-height: 501px) {
  .tools :deep(.guide-button) { position: fixed; top: 32px; right: 28px; }
  .corner :deep(.tools:has(.analysis) .guide-button) { right: 86px; }
}
@media (max-width: 400px) {
  .corner :deep(.tools:has(.guide-button)) { gap: 6px; }
  .corner :deep(.tools:has(.guide-button) > button) { min-width: 32px; width: 32px; padding: 0 4px; }
  .corner :deep(.tools:has(.guide-button) + .where i) { display: none; }
}
</style>
