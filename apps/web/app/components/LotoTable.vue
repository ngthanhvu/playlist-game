<script setup lang="ts">
import { LOTO_NUMBERS, lotoRow, type LotoMove, type LotoView } from '@game/core'
import type { RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView; view: LotoView }>()
const emit = defineEmits<{ move: [move: LotoMove]; back: []; start: []; lobby: [] }>()

const game = computed(() => props.view)
const nameOf = (seat: number) => (seat === game.value.you ? 'Bạn' : props.room.table!.seats[seat]!.name)
const last = computed(() => game.value.called.at(-1) ?? null)
/** Các số bốc trước đó, mới nhất đứng đầu; chỗ hẹp thì CSS cắt bớt hàng cuối. */
const recent = computed(() => game.value.called.slice(-17, -1).reverse())
/** Màu tờ dò: mỗi người một màu, sang ván thì đổi. */
const INKS = ['#0b74c4', '#bf5a1c', '#c9bd00', '#96203a', '#7d8a94', '#86bd3c']
const ink = computed(() => INKS[(game.value.you + props.room.round) % INKS.length]!)

// --- Đếm ngược tới số kế tiếp: server gửi số ms còn lại, máy mình tự đếm từ lúc nhận ---
const now = ref(performance.now())
const receivedAt = ref(now.value)
watch(() => props.room, () => (receivedAt.value = now.value = performance.now()))
let ticker: ReturnType<typeof setInterval>
onMounted(() => (ticker = setInterval(() => (now.value = performance.now()), 250)))
onBeforeUnmount(() => clearInterval(ticker))
/** Null khi không còn kêu nữa. */
const waitMs = computed(() => {
  const { tickMs } = props.room.table!
  return tickMs === null || game.value.result ? null : Math.max(0, tickMs - (now.value - receivedAt.value))
})

// --- Dò số: chỉ nằm trên máy mình, tải lại trang vẫn còn ---
const key = () => `loto:${props.room.code}:${props.room.round}`
const load = () => {
  try {
    return JSON.parse(sessionStorage.getItem(key()) ?? '[]') as number[]
  } catch {
    return []
  }
}
const tapped = ref<number[]>(load())
watch(() => props.room.round, () => (tapped.value = load()))
/** Chỉ tính số đã kêu thật. */
const marks = computed(() => (game.value.auto ? game.value.called : tapped.value.filter((n) => game.value.called.includes(n))))
/** Số vừa chạm mà chưa kêu, để nhắc. */
const wrong = ref<number | null>(null)
let forget: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(forget))
function tap(n: number) {
  if (game.value.result || marks.value.includes(n)) return
  if (!game.value.called.includes(n)) {
    wrong.value = n
    clearTimeout(forget)
    forget = setTimeout(() => (wrong.value = null), 1500)
    return
  }
  wrong.value = null
  tapped.value = [...tapped.value, n]
  try {
    sessionStorage.setItem(key(), JSON.stringify(tapped.value))
  } catch {
    // Trình duyệt chặn bộ nhớ: tải lại trang thì phải dò lại, còn đang chơi vẫn bình thường.
  }
}

const fullRow = computed(() => (game.value.result ? -1 : lotoRow(game.value.ticket, marks.value)))
const canKinh = computed(() => fullRow.value >= 0)
/** Những số đang đợi: hàng chỉ còn thiếu đúng một số. */
const awaited = computed(() =>
  game.value.ticket.flatMap((row) => {
    const missing = row.filter((n) => n !== null && !marks.value.includes(n))
    return missing.length === 1 ? (missing as number[]) : []
  }),
)
const kinh = () => emit('move', { type: 'kinh' })

const hint = computed(() => {
  if (game.value.result) return ''
  if (canKinh.value) return 'Kín hàng rồi, hô kinh mau!'
  if (wrong.value !== null) return `Số ${wrong.value} chưa kêu`
  if (awaited.value.length > 0) return `Đang đợi số ${awaited.value.slice(0, 3).join(', ')}`
  if (last.value === null) return 'Sắp kêu số, chuẩn bị dò nhé'
  return game.value.auto ? 'Máy đang dò số giúp bạn' : 'Có số nào thì chạm vào số đó'
})
const notes = computed(() => game.value.waiting.map((waiting) => (waiting ? 'Đợi!' : undefined)))

function onKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key.toLowerCase() === 'k' && canKinh.value) kinh()
}
onMounted(() => addEventListener('keydown', onKey))
onBeforeUnmount(() => removeEventListener('keydown', onKey))

const board = useTemplateRef('board')

// --- Kết quả ---
const showResult = useDelayedResult(() => game.value.result !== null, 1500)
const champions = computed(() => (game.value.result ? [game.value.result.winner] : []))
watch(() => game.value.result, (now) => {
  if (!now) return
  board.value?.close()
  stamp('Kinh!')
})
const title = computed(() => (game.value.result?.winner === game.value.you ? 'Bạn kinh rồi' : `${nameOf(game.value.result?.winner ?? 0)} kinh`))
const winning = computed(() => game.value.result?.ticket[game.value.result.row]?.filter((n) => n !== null) ?? [])
const rows = computed(() => {
  const { result, waiting } = game.value
  if (!result) return []
  return waiting
    .map((near, seat) => ({ seat, score: seat === result.winner ? 1 : 0, note: seat === result.winner ? 'Kinh' : near ? 'Đang đợi' : '' }))
    .sort((a, b) => b.score - a.score)
})
</script>

<template>
  <div>
    <TableFrame class="loto" :room="room" :you="game.you" :active="canKinh ? [game.you] : []" :hint="hint" :notes="notes" :champions="champions" @back="emit('back')">
      <template #center>
        <div class="play">
          <div class="call">
            <div class="next" :style="{ '--left': (waitMs ?? 0) / game.callMs }">
              <strong v-if="last !== null" :key="last" class="ball">{{ last }}</strong>
              <strong v-else class="ball idle">?</strong>
              <span v-if="waitMs !== null" class="wait" :class="{ soon: waitMs <= 2000 }" aria-hidden="true">{{ Math.ceil(waitMs / 1000) }}s</span>
            </div>
            <ul class="recent" aria-label="Các số vừa kêu"><li v-for="n in recent" :key="n">{{ n }}</li></ul>
            <button class="all" :disabled="last === null" @click="board?.showModal()">Đã kêu {{ game.called.length }} số</button>
          </div>

          <!-- Giữa bàn được đọc to khi đổi; tờ dò và bảng số thì không, kẻo mỗi số lại đọc cả bảng. -->
          <div class="ticket" role="group" aria-label="Tờ dò của bạn" aria-live="off" :style="{ '--ticket': ink }">
            <template v-for="(row, r) in game.ticket" :key="r">
              <template v-for="(n, c) in row" :key="c">
                <span v-if="n === null" class="blank" />
                <button
                  v-else class="number" :class="{ on: marks.includes(n), wrong: n === wrong, near: awaited.includes(n), full: fullRow === r }"
                  :aria-pressed="marks.includes(n)" @click="tap(n)"
                ><span>{{ n }}</span></button>
              </template>
            </template>
          </div>

          <section class="drawn" aria-label="Các số đã bốc" aria-live="off">
            <h2>Đã kêu {{ game.called.length }} số</h2>
            <ol><li v-for="n in LOTO_NUMBERS" :key="n" :class="{ on: game.called.includes(n), last: n === last }">{{ n }}</li></ol>
          </section>
        </div>
      </template>

      <template #actions>
        <button class="btn hot" :disabled="!canKinh" aria-keyshortcuts="K" @click="kinh">Kinh! <kbd>K</kbd></button>
      </template>
    </TableFrame>

    <dialog ref="board" class="sheet" aria-label="Các số đã kêu" @click="board?.close()">
      <ol class="grid"><li v-for="n in LOTO_NUMBERS" :key="n" :class="{ on: game.called.includes(n) }">{{ n }}</li></ol>
      <button class="btn">Đóng</button>
    </dialog>

    <ResultPanel
      v-if="game.result && showResult" :room="room" :you="game.you" :title="title" :rows="rows" :champions="champions" again="Kêu ván mới"
      @start="emit('start')" @lobby="emit('lobby')"
    >
      <ul class="winning" aria-label="Hàng kinh"><li v-for="n in winning" :key="n">{{ n }}</li></ul>
    </ResultPanel>
  </div>
</template>

<style scoped>
/* Ghế không có bài: bỏ chỗ chừa cho bài. */
.loto :deep(.seat .cards) { display: none; }
/* Viền bàn màu vàng, tên và điểm phải có nền riêng mới đọc được. */
.loto :deep(.bar .me) { justify-self: start; padding-right: 12px; border-radius: 99px; background: var(--night); }

/* Giữa bàn là khung đo: tờ dò tự co theo chỗ còn lại, bàn đông hay vắng đều vừa. */
.loto.table :deep(.center) { container-type: size; }
.play { --strip: 60px; --gap: 10px; display: grid; grid-template-rows: var(--strip) auto; align-content: center; justify-items: center; gap: var(--gap); width: 100cqw; height: 100cqh; }

.call { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 10px; width: min(100%, 460px); }
.next { --ball: var(--strip); position: relative; transition: --left 0.25s linear; }
/* Vòng trắng vơi dần, hết vòng là kêu số mới. */
.next::before { content: ''; position: absolute; inset: -6px; border-radius: 50%; background: conic-gradient(#fff calc(var(--left) * 360deg), rgb(0 0 0 / 35%) 0); }
.wait { position: absolute; right: -8px; bottom: -6px; min-width: 2.2em; padding: 1px 5px; border-radius: 99px; background: var(--night); color: #fff; text-align: center; font-size: clamp(13px, calc(var(--ball) * 0.17), 18px); line-height: 1.3; font-weight: 800; font-variant-numeric: tabular-nums; }
.wait.soon { background: var(--red); }
.ball { position: relative; display: grid; place-items: center; width: var(--ball); height: var(--ball); border-radius: 50%; border: calc(var(--ball) * 0.1) solid var(--gold); background: var(--paper); color: var(--red); font: 400 calc(var(--ball) * 0.4)/1 var(--display); animation: roll 0.5s cubic-bezier(0.3, 1.5, 0.5, 1); }
.idle { color: var(--ink-soft); }
@keyframes roll { from { transform: translateY(-16px) rotate(-260deg) scale(0.4); opacity: 0; } }
.recent { display: flex; flex-wrap: wrap; align-content: flex-start; gap: 4px; height: 56px; overflow: hidden; }
.recent li { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: var(--paper); color: var(--ink); font-size: 14px; font-weight: 800; }
.all { min-height: 40px; padding: 0 12px; border: 0; border-radius: 99px; background: var(--night); color: #fff; font-weight: 600; font-size: 14px; }
.all:disabled { opacity: 0.8; }

/* Tờ dò giấy: ô trống tô màu đậm, kẻ đen, cao hơn rộng. */
.ticket { --w: min(100cqw, 460px); display: grid; grid-template: repeat(9, minmax(0, 1fr)) / repeat(9, minmax(0, 1fr)); gap: 1px; width: var(--w); height: min(100cqh - var(--strip) - var(--gap), var(--w) * 1.3); border: 2px solid #1d1b26; background: #1d1b26; box-shadow: 0 0 0 4px var(--paper), 0 8px 18px 4px rgb(0 0 0 / 40%); }
.play .ticket { width: calc(var(--w) - 8px); }
.blank { background: var(--ticket); }
.number { display: grid; place-items: center; min-width: 0; min-height: 0; padding: 0; border: 0; border-radius: 0; background: #fff; color: #1d1b26; font-size: clamp(13px, min(5.2cqw, 5cqh), 28px); line-height: 1; font-weight: 800; font-variant-numeric: tabular-nums; }
/* Số đã dò: đặt một hạt tròn lên trên. */
.number span { display: grid; place-items: center; width: 1.7em; max-width: 100%; aspect-ratio: 1; border-radius: 50%; }
.near { background: #ffe27a; box-shadow: inset 0 0 0 2px var(--red); }
.on span { background: var(--red); color: #fff; }
.full { background: var(--gold); animation: glow 0.4s infinite alternate ease-in-out; }
@keyframes glow { to { background: #fff; } }
.wrong { animation: shake 0.1s 4 alternate; background: #ffd0d6; }
@keyframes shake { from { transform: translateX(-3px); } to { transform: translateX(3px); } }

.drawn { display: none; }

dialog { width: min(100% - 24px, 440px); padding: 16px; border: 0; }
dialog::backdrop { background: rgb(15 13 45 / 66%); }
dialog .btn { width: 100%; margin-top: 12px; }
.grid { display: grid; grid-template-columns: repeat(10, 1fr); gap: 3px; }
.grid li { display: grid; place-items: center; height: 32px; border-radius: 6px; color: #a59fc2; font-size: 15px; font-weight: 600; }
.grid .on { background: var(--green); color: #fff; font-weight: 800; }
.winning { display: flex; justify-content: center; gap: 8px; }
.winning li { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--gold); font-weight: 800; font-size: 18px; }

/* Điện thoại dọc: tờ dò cần cả bề ngang, nên bàn đông thì ghế xếp hai hàng phía trên. */
@media (max-width: 599px) {
  .loto.table :deep(.bar) { margin-bottom: 0; }
  .loto.table :deep(.center) { margin-block: 12px 10px; }
  .loto.crowd { grid-template-columns: minmax(0, 1fr); }
  .loto.crowd :deep(.opponents) { --cols: 4; display: grid; grid-area: 2 / 1; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); gap: 6px; }
  .loto:is(.n5, .n9) :deep(.opponents) { --cols: 5; }
  .loto.n6 :deep(.opponents) { --cols: 3; }
  .loto.crowd :deep(.side) { display: contents; }
  .loto.crowd :deep(.center) { grid-area: 3 / 1; }
}
@media (max-width: 599px) and (max-height: 740px) {
  .loto :deep(.bar .me) { --avatar: 34px; }
  .loto :deep(.actions .btn) { min-height: 44px; }
  .play { --strip: 52px; }
  .recent { height: 52px; }
  .recent li { width: 24px; height: 24px; font-size: 13px; }
}
/* Máy rất nhỏ (320×568). */
@media (max-width: 599px) and (max-height: 600px) {
  .loto.table :deep(.center) { margin-block: 8px 6px; }
  .play { --strip: 40px; --gap: 8px; }
  .recent { height: 24px; }
  .all { min-height: 36px; padding: 0 10px; font-size: 13px; }
}

/* Điện thoại ngang: ghế bên trái, tờ dò cao hết màn ở giữa, bóng và nút bên phải. */
@media (min-width: 600px) and (max-height: 500px) {
  .loto.table.table { --aside: clamp(160px, 25vw, 200px); grid-template-columns: var(--aside) minmax(0, 1fr) var(--aside); grid-template-rows: minmax(0, 1fr) auto; column-gap: 10px; }
  .loto.table :deep(.opponents) { --cols: 3; display: grid; grid-area: 1 / 1 / 3 / 2; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); align-content: space-evenly; gap: 6px; width: auto; margin: 0; padding-top: 44px; }
  .loto.few :deep(.opponents) { --cols: 1; }
  .loto.n4 :deep(.opponents) { --cols: 2; }
  .loto.table :deep(.side) { display: contents; }
  .loto.crowd :deep(.side .seat) { flex-direction: column; width: 100%; }
  .loto.crowd :deep(.side .box) { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0; width: 100%; }
  .loto.table :deep(.center) { grid-area: 1 / 2 / 3 / 4; }
  .loto.table :deep(.mine) { grid-area: 2 / 3; }
  .loto.table :deep(.bar) { grid-template-columns: minmax(0, 1fr); gap: 6px; margin: 0; }
  .loto.table :deep(.bar > *) { grid-area: auto; }
  .loto.table :deep(.hint) { order: -1; font-size: 13px; }
  .loto.table :deep(.actions .btn) { flex: 1; white-space: normal; }
  .play { --strip: 0px; --gap: 0px; grid-template: 100cqh / minmax(0, 1fr) var(--aside); column-gap: 10px; }
  .ticket { --w: min(100cqw - 10px - var(--aside), 118cqh); grid-area: 1 / 1; align-self: center; }
  .play .ticket { height: calc(100cqh - 8px); }
  .number { font-size: clamp(13px, min(3cqw, 5cqh), 20px); }
  .call { grid-area: 1 / 2; grid-template-columns: auto minmax(0, 1fr); align-self: start; }
  .next { --ball: 72px; }
  .recent { height: 84px; }
  .recent li { width: 25px; height: 25px; font-size: 13px; }
  .all { grid-column: 1 / -1; min-height: 34px; }
  .grid { grid-template-columns: repeat(15, 1fr); }
  .grid li { height: 28px; }
}

@media (min-width: 900px) and (min-height: 501px) {
  /* Bàn vắng cũng chia cột như bàn đông, để giữa bàn có bề rộng thật mà đo. */
  .loto.table.table { grid-template-columns: clamp(190px, 18vw, 270px) minmax(0, 1fr) clamp(190px, 18vw, 270px); }
  .loto.table :deep(.center) { margin-block: 14px; }
  .loto.table :deep(.bar) { margin-bottom: 0; }
}
/* Màn thấp mà chưa đủ rộng: bóng sang bên trái, nhường hết chiều cao cho tờ dò. */
@media (min-width: 900px) and (min-height: 501px) {
  @container (max-width: 599px) and (max-height: 340px) {
    .play { --strip: 0px; --gap: 0px; grid-template: 100cqh / minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; column-gap: 8px; }
    .ticket { --w: min(100cqw - 188px, 120cqh); }
    .play .ticket { height: calc(100cqh - 8px); }
    .number { font-size: clamp(13px, min(3.2cqw, 5.2cqh), 20px); }
    .call { grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 8px; }
    .next { --ball: 60px; }
    .recent { justify-content: center; width: 86px; }
    .all { padding: 4px 8px; font-size: 13px; line-height: 1.2; }
  }
}
/* Đủ rộng: bóng bên trái, tờ dò ở đúng giữa, bảng số đã bốc bên phải. */
@media (min-height: 501px) {
  @container (min-width: 600px) {
    .play { --strip: 0px; --gap: 0px; grid-template: 100cqh / minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; column-gap: 20px; }
    .ticket { --w: min(100cqw - 360px, 78cqh); }
    .play .ticket { height: min(100cqh - 8px, var(--w) * 1.35); }
    .number { font-size: clamp(14px, min(3.2cqw, 4.6cqh), 32px); }
    .call { grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 16px; }
    .next { --ball: min(120px, 26cqh); }
    .recent { justify-content: center; width: 146px; height: 86px; }
    .recent li { width: 26px; height: 26px; }
    .all { display: none; }
    .drawn { display: grid; gap: 6px; width: min(100%, 216px); padding: 8px; border-radius: 12px; background: var(--night); }
    .drawn h2 { margin: 0; text-align: center; font: 700 15px/1.3 var(--body); }
    .drawn ol { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 2px; margin: 0; padding: 0; list-style: none; }
    .drawn li { display: grid; place-items: center; height: clamp(15px, (100cqh - 80px) / 15, 32px); border-radius: 6px; color: rgb(255 255 255 / 45%); font-size: clamp(12px, 3cqh, 15px); line-height: 1; font-weight: 600; font-variant-numeric: tabular-nums; }
    .drawn .on { background: var(--paper); color: var(--ink); font-weight: 800; }
    .drawn .last { background: var(--gold); }
  }
}
</style>
