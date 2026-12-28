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
const AROUND_TALL: Record<number, [number, number, number]> = { 5: [2, 1, 2], 8: [3, 2, 3], 9: [3, 3, 3] }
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
</script>

<template>
  <div ref="root" class="table" :class="[`n${opponents.length}`, opponents.length > 3 ? 'crowd' : 'few', `scene-${table.game}`]">
    <TableFelt v-if="table.game !== 'caro' && table.game !== 'oanquan'" />
    <div class="corner">
      <NuxtLink to="/">Rời bàn</NuxtLink>
      <span>Phòng {{ room.code }}</span>
      <span v-if="room.config.coins">{{ stakeText(room.config) }}</span>
    </div>

    <div class="opponents" :style="{ '--n': opponents.length }">
      <div v-for="side in sides" :key="side.name" class="side" :class="side.name">
        <SeatBadge
          v-for="seat in side.seats"
          :key="seat"
          :data-seat="seat"
          :seat="table.seats[seat]!"
          :unit="unit"
          :active="active.includes(seat)"
          :seconds="seconds(seat)"
          :left="left(seat)"
          :note="notes?.[seat]"
          :dim="dim?.[seat]"
        >
          <slot name="seat" :seat="seat" />
          <template #bet><slot name="bet" :seat="seat" /></template>
        </SeatBadge>
      </div>
    </div>

    <section class="center" aria-live="polite"><slot name="center" /></section>

    <section class="mine" :class="{ active: myTurn }" :data-seat="you">
      <div class="bar">
        <p class="me" :class="{ turn: myTurn }" :style="{ '--left': left(you) }"><span class="face"><AvatarFace :avatar="me.avatar" /></span><span class="who"><strong>{{ me.name }}</strong> <b>{{ showScore(me.score, unit) }}</b></span></p>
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
  background: radial-gradient(ellipse 90% 70% at 50% 40%, var(--sky-a), var(--sky-b));
  color: #fff;
  padding: calc(20px + env(safe-area-inset-top)) max(10px, env(safe-area-inset-right))
    calc(20px + env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
}
.corner { display: flex; justify-content: space-between; gap: 12px; padding: 4px 4px 8px; }
.corner a { color: var(--gold); font-weight: 600; }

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
.me b { font-weight: 600; color: var(--gold); }
.who { overflow: hidden; text-overflow: ellipsis; }
.hint { grid-column: 1 / -1; grid-row: 1; min-height: 24px; text-align: center; font-weight: 600; }
.mine { min-width: 0; }
.hint > :first-child:not(:empty) { display: inline-block; padding: 1px 14px; border-radius: 99px; background: var(--night); }
.mine.active .hint > :first-child { background: var(--gold); color: var(--ink); font-weight: 800; animation: call 0.4s cubic-bezier(0.3, 1.8, 0.5, 1); }
@keyframes call { from { transform: scale(0.7); } }
.clock { display: inline-block; min-width: 2.4em; margin-left: 6px; padding: 0 6px; border-radius: 6px; background: var(--night); color: #fff; font-weight: 800; font-variant-numeric: tabular-nums; }
.clock.low { background: var(--red); animation: beat 0.5s ease-in-out infinite alternate; }
@keyframes beat { to { transform: scale(1.14); } }
.actions { display: flex; flex-wrap: wrap; justify-content: end; gap: 8px; }

/* Từ 4 đối thủ: ngồi quanh bàn. Cột trái, người đối diện và giữa bàn, cột phải; mình ở dưới. */
.crowd { grid-template-columns: 74px minmax(0, 1fr) 74px; column-gap: 6px; }
.crowd .corner, .crowd .mine { grid-column: 1 / -1; }
.crowd .opponents { display: contents; }
.crowd .side { display: flex; justify-content: center; gap: 6px; min-width: 0; min-height: 0; }
.crowd .left { grid-area: 2 / 1 / 4 / 2; flex-direction: column-reverse; }
.crowd .right { grid-area: 2 / 3 / 4 / 4; flex-direction: column; }
.crowd .across { grid-area: 2 / 2; }
.crowd .center { grid-area: 3 / 2; }
.crowd .mine { grid-row: 4; }
.crowd .side :deep(.box) { flex: none; }
.crowd .across :deep(.seat) { flex: 0 1 100px; }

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
  .crowd .side { gap: 3px; }
  .crowd :deep(.seat) { gap: 2px; }
  .crowd :deep(.note) { line-height: 1.15; }
}
@media (max-width: 599px) and (max-height: 740px) {
  .few :deep(.seat) { --avatar: 34px; gap: 6px; }
  .center { gap: 6px; }
  /* Ba ghế một cột: khung thấp lại để không chạm mã phòng và câu nhắc. */
  .crowd:is(.n7, .n8, .n9) :deep(.seat) { --avatar: 22px; line-height: 1.15; }
  .crowd:is(.n7, .n8, .n9) :deep(.box) { padding-block: 2px; }
}
@media (min-width: 600px) {
  .bar { grid-template-columns: 1fr auto 1fr; width: min(100%, 980px); margin-inline: auto; }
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
  .table .corner { grid-area: auto; position: absolute; top: 14px; left: max(12px, env(safe-area-inset-left)); display: grid; gap: 0; z-index: 1; font-size: 13px; padding: 4px 0 0; }
  .me { --avatar: 34px; }
  .center { gap: 4px; }
  .bar { margin-bottom: 14px; }
  /* Câu nhắc dài thì câu nhắc xuống dòng, không phải nút: nút xuống dòng sẽ đẩy cả bàn lên. */
  .actions { flex-wrap: nowrap; }
  .actions :deep(.btn) { min-height: 44px; padding: 0 16px; white-space: nowrap; }

  /* Chữ nằm cạnh nhân vật, bài nằm cạnh khung. */
  .few .opponents { width: calc(100% - 104px); margin-left: 104px; gap: 6px; }
  .few :deep(.seat) { --avatar: 34px; --mini: 26px; flex-direction: row; justify-content: center; gap: 6px; font-size: 14px; line-height: 1.2; }
  .few :deep(.box) { grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 6px; flex: 0 0 122px; padding: 3px 5px; }
  .few :deep(.seat) { --line: 0px; }
  .few :deep(.state) { font-size: 12px; }

  .crowd { grid-template-columns: auto minmax(0, 1fr) auto; }
  .crowd .left { grid-area: 1 / 1 / 3 / 2; padding-top: 40px; }
  .crowd .right { grid-area: 1 / 3 / 3 / 4; }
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
  .table .corner { grid-area: auto; position: absolute; top: 28px; left: 28px; display: grid; gap: 2px; padding: 0; z-index: 1; }
  .opponents { display: contents; }
  .table .side { display: flex; justify-content: center; gap: clamp(10px, 3vh, 36px); }
  .table .left { grid-area: 1 / 1 / 3 / 2; flex-direction: column-reverse; align-items: start; }
  .table .right { grid-area: 1 / 3 / 3 / 4; flex-direction: column; align-items: end; }
  .table .across { grid-area: 1 / 2; gap: clamp(6px, 1.2vw, 22px); }
  .table .center { grid-area: 2 / 2; }
  .table .mine { grid-area: 3 / 1 / 4 / 4; }
  .side :deep(.seat) { flex-direction: row; gap: 12px; width: auto; }
  .right :deep(.seat) { flex-direction: row-reverse; }
  .few :deep(.seat) { --avatar: 58px; --mini: 46px; }
  .side :deep(.box) { flex: none; width: 150px; }
  /* Người ngồi đối diện: khung ở đúng giữa, bài bên phải. */
  .few .across :deep(.seat) { display: grid; grid-template-columns: 1fr auto 1fr; justify-items: start; }
  .few .across :deep(.box) { grid-column: 2; }

  .crowd :deep(.seat) { --avatar: 50px; --mini: 38px; }
  .crowd .side :deep(.box) { width: clamp(112px, 11vw, 140px); }
  .crowd .across :deep(.seat) { flex: none; width: clamp(82px, 9.4vw, 132px); flex-direction: column; gap: 8px; }
  .crowd .across :deep(.box) { width: 100%; }
}
/* Laptop màn thấp: ghế thấp lại, cột trái chừa chỗ cho mã phòng. */
@media (min-width: 900px) and (min-height: 501px) and (max-height: 759px) {
  .crowd :deep(.seat) { --avatar: 38px; --mini: 32px; line-height: 1.25; }
  .crowd :deep(.box) { gap: 1px; padding-block: 5px 3px; }
  .crowd .left { padding-top: 48px; }
}
/* Đủ cao thì hàng đối diện cong theo mép bàn. */
@media (min-width: 900px) and (min-height: 760px) {
  .crowd .across :deep(.seat:is(:first-child, :last-child):not(:nth-child(1):nth-last-child(2), :nth-child(2):last-child)) { margin-top: 30px; }
}
</style>
