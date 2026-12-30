<script setup lang="ts">
import { BAUCUA_DICE, BAUCUA_FACES, BET_MIN, bauCuaLimit, totalBet, type BauCuaMove, type BauCuaView } from '@game/core'
import type { RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView; view: BauCuaView }>()
const emit = defineEmits<{ move: [move: BauCuaMove]; back: []; lobby: [] }>()

const game = computed(() => props.view)
const nameOf = (seat: number) => (seat === game.value.you ? 'Bạn' : props.room.table!.seats[seat]!.name)
const isDealer = computed(() => game.value.dealer === game.value.you)
const betting = computed(() => game.value.phase === 'bet' && !isDealer.value && !game.value.done[game.value.you])

const active = computed(() => {
  const { phase, done, dealer } = game.value
  return phase === 'bet' ? done.flatMap((mine, seat) => (!mine && seat !== dealer ? [seat] : [])) : []
})

// --- Đặt cược: chọn phỉnh rồi chạm vào ô, cả bàn thấy ngay ---
const VALUES = [BET_MIN, 20, 50, 100, 200, 500, 1000]
const chip = ref<number | 'all'>(BET_MIN)
const empty = () => BAUCUA_FACES.map(() => 0)
/** Giữ riêng ở máy mình để chạm nhanh không phải chờ server trả lời. */
const draft = ref([...(game.value.bets[game.value.you] ?? empty())])
watch(() => props.room.round, () => {
  draft.value = [...(game.value.bets[game.value.you] ?? empty())]
  chip.value = BET_MIN
})
const spent = computed(() => totalBet(draft.value))
const left = computed(() => bauCuaLimit(game.value.bank[game.value.you]!) - spent.value)
const amount = computed(() => chip.value === 'all' ? left.value : chip.value)
function put(face: number) {
  if (!betting.value || left.value <= 0 || amount.value > left.value) return
  draft.value[face]! += amount.value
  // Trở về phỉnh nhỏ nhất nếu không đủ đặt thêm cùng mệnh giá.
  if (chip.value === 'all' || chip.value > left.value) chip.value = BET_MIN
  send()
}
function clear() {
  draft.value = empty()
  chip.value = BET_MIN
  send()
}
const send = () => emit('move', { type: 'bet', bets: [...draft.value], done: false })

const mine = computed(() => (betting.value ? draft.value : (game.value.bets[game.value.you] ?? empty())))
/** Tiền người khác đặt ở từng ô. */
const others = computed(() =>
  BAUCUA_FACES.map((_, face) => game.value.bets.reduce((sum, bets, seat) => sum + (seat === game.value.you ? 0 : (bets?.[face] ?? 0)), 0)),
)
/** Màu phỉnh theo số tiền trong chồng. */
const chipOf = (amount: number) => VALUES.findLast((value) => amount >= value) ?? BET_MIN

// Phỉnh của người khác bay từ ghế họ tới đúng ô.
const root = useTemplateRef('root')
watch(() => game.value.bets, (now, before) => {
  const cells = root.value?.querySelectorAll('.cell')
  now.forEach((bets, seat) => {
    if (seat === game.value.you) return
    bets?.forEach((amount, face) => {
      if (amount > (before[seat]?.[face] ?? 0)) toss('chip', root.value?.querySelector(`[data-seat="${seat}"]`), cells?.[face], 1)
    })
  })
})

const hits = (face: number) => game.value.dice?.filter((die) => die === face).length ?? 0
const diceText = computed(() => (game.value.dice ?? []).map((die) => BAUCUA_FACES[die]).join(', '))
const cellLabel = (face: number) =>
  [`Ô ${BAUCUA_FACES[face]}`, mine.value[face] ? `bạn đặt ${mine.value[face]}` : '', others.value[face] ? `người khác đặt ${others.value[face]}` : ''].filter(Boolean).join(', ')

const hint = computed(() => {
  const { phase } = game.value
  if (phase === 'bet') {
    if (betting.value) {
      if (!left.value) return spent.value ? 'Đã đặt hết, chờ xóc' : 'Chưa đủ một phỉnh'
      const balance = formatXu(left.value)
      return chip.value === 'all' ? `Chọn ô tất tay ${balance}` : `Chạm ô đặt, còn ${balance}`
    }
    return isDealer.value ? 'Bạn làm cái, chờ nhà con đặt' : 'Chờ hết giờ đặt'
  }
  return phase === 'shake' ? 'Hết giờ đặt, đang xóc bát…' : 'Phát chip, chuẩn bị ván mới'
})
const bets = computed(() => game.value.bets.map(totalBet))

// Bàn tự chạy: đếm giờ, xóc, phát chip rồi sang ván mới. Người đang đặt đã có đồng hồ ở câu nhắc.
const now = ref(performance.now())
const receivedAt = ref(now.value)
watch(() => props.room, () => (receivedAt.value = now.value = performance.now()))
let ticker: ReturnType<typeof setInterval>
onMounted(() => (ticker = setInterval(() => (now.value = performance.now()), 250)))
onBeforeUnmount(() => clearInterval(ticker))
const wait = computed(() => Math.max(0, Math.ceil(((props.room.table!.tickMs ?? 0) - (now.value - receivedAt.value)) / 1000)))
const isHost = computed(() => props.room.host === props.room.you)
/** Phát chip thì chip bay về ghế là đủ, không hiện số thắng thua. */
const quiet = computed(() => game.value.bets.map(() => 0))
</script>

<template>
  <div ref="root">
    <TableFrame class="baucua" :room="room" :you="game.you" :active="active" :hint="hint" :gains="quiet" @back="emit('back')">
      <template #bet="{ seat }">
        <span v-if="seat === game.dealer" class="dealer">Nhà cái</span>
        <span v-else>{{ game.bets[seat] ? `cược ${bets[seat]}` : 'chưa cược' }}</span>
      </template>

      <template #center>
        <p>{{ game.dice ? diceText : `Nhà cái: ${nameOf(game.dealer)}` }}</p>
        <div class="board">
          <div class="mat" role="group" aria-label="Bàn bầu cua" aria-live="off">
            <button
              v-for="(name, face) in BAUCUA_FACES" :key="face" class="cell" :class="{ large: mine[face]! >= 1000 || others[face]! >= 1000, hit: hits(face), miss: game.dice && !hits(face) }"
              :disabled="!betting || left === 0 || amount > left" :aria-label="cellLabel(face)" @click="put(face)"
            >
              <BauCuaArt :face="face" />
              <span class="name">{{ name }}</span>
              <span v-if="others[face]" :key="`o${others[face]}`" class="chip put others" :class="{ pile: others[face]! > BET_MIN }" :data-value="chipOf(others[face]!)">{{ others[face] }}</span>
              <span v-if="mine[face]" :key="`m${mine[face]}`" class="chip put stake" :class="{ pile: mine[face]! > BET_MIN }" :data-value="chipOf(mine[face]!)">{{ mine[face] }}</span>
              <span v-if="hits(face) > 1" class="times">×{{ hits(face) }}</span>
            </button>
          </div>
          <!-- Hết giờ đặt thì bát xóc mới hiện ra giữa bàn, server tự mở. -->
          <div v-if="game.phase !== 'bet'" :key="room.round" class="plate" :class="{ open: game.dice }" role="img" :aria-label="game.dice ? `Ra ${diceText}` : 'Đang xóc bát'">
            <span v-for="i in BAUCUA_DICE" :key="i" class="die" :class="`d${i - 1}`"><BauCuaArt v-if="game.dice" :face="game.dice[i - 1]!" /></span>
            <span class="bowl" />
          </div>
        </div>
      </template>

      <template #actions>
        <template v-if="betting">
          <div class="values" role="radiogroup" aria-label="Phỉnh">
            <button
              v-for="value in VALUES" :key="value" class="chip" :class="{ on: chip === value }" :data-value="value"
              role="radio" :disabled="value > left" :aria-checked="chip === value" :aria-label="`Phỉnh ${value}`" @click="chip = value"
            >{{ formatXu(value) }}</button>
            <button class="all" :class="{ on: chip === 'all' }" role="radio" :aria-checked="chip === 'all'"
              :disabled="!left" @click="chip = 'all'">Tất tay</button>
          </div>
          <div class="custom-actions">
            <CustomChip select-only :limit="left" :unit="unitOf(room)" :selected="chip !== 'all' && !VALUES.includes(chip) ? chip : undefined" @choose="chip = $event" />
            <button class="btn plain" :disabled="spent === 0" @click="clear">Xóa</button>
          </div>
        </template>
        <template v-else-if="game.phase !== 'shake'">
          <button v-if="isHost && game.phase === 'over'" class="btn plain" @click="emit('lobby')">Về phòng chờ</button>
          <span class="wait">{{ game.phase === 'over' ? 'Ván mới sau' : 'Xóc sau' }} <b>{{ wait }}s</b></span>
        </template>
      </template>
    </TableFrame>
  </div>
</template>

<style scoped>
.custom-actions { display: flex; gap: 8px; }
@media (max-width: 1000px) {
  .custom-actions { flex-direction: column; }
  .custom-actions .btn { min-height: 38px; }
}
p { font-weight: 800; text-align: center; }
.dealer { justify-self: center; padding: 0 8px; border-radius: 6px; background: var(--gold); color: var(--ink); font-weight: 800; }
/* Ghế không có bài: bỏ chỗ chừa cho bài. */
.baucua :deep(.seat .cards) { display: none; }

/* Tờ bầu cua chiếm giữa bàn: cao hết chỗ trống nhưng không quá `--tall`. */
.baucua { --tall: 420px; --wide: 620px; }
.baucua :deep(.center) { grid-template-rows: auto minmax(0, var(--tall)); }
/* Mặt bàn kéo dài xuống để đỡ trọn tờ bầu cua. */
.table.baucua :deep(.felt) { bottom: 17%; }
.board { container-type: size; position: relative; width: min(100%, var(--wide)); height: 100%; }

/* Đĩa sứ, ba viên xúc xắc và cái bát úp lên trên. Mở xong thì đĩa thu nhỏ để thấy ô trúng. */
.plate { --p: min(70cqw, 92cqh, 300px); position: absolute; inset: 0; margin: auto; width: var(--p); height: calc(var(--p) * 0.82); border-radius: 50%; background: radial-gradient(ellipse, #fff 0 52%, #dfe8f5 53% 58%, #fff 59% 72%, #2f5fa8 73% 76%, #fff 77%); box-shadow: 0 6px 0 #a9b8cf, 0 14px 22px rgb(0 0 0 / 40%); animation: appear 0.3s cubic-bezier(0.3, 1.6, 0.5, 1); }
.plate.open { scale: 0.42; transition: scale 0.4s 1.5s; }
@keyframes appear { from { transform: scale(0.3); opacity: 0; } }
.die { position: absolute; display: grid; place-items: center; width: 30%; aspect-ratio: 1; padding: 2%; border-radius: 18%; background: #fffdf6; box-shadow: 0 0 0 1px #d8c9a8, 0 4px 0 #cdbb93; }
.d0 { top: 16%; left: 35%; rotate: -8deg; }
.d1 { top: 46%; left: 17%; rotate: 14deg; }
.d2 { top: 48%; left: 53%; rotate: -16deg; }
.bowl { position: absolute; inset: -6% 7% 10%; border-radius: 50% 50% 46% 46% / 62% 62% 38% 38%; background: radial-gradient(ellipse at 38% 22%, #fff, #e3ebf7 45%, #b3c3dc); box-shadow: inset 0 -12px 0 -4px #2f5fa8, 0 6px 10px rgb(0 0 0 / 35%); animation: shake 0.16s infinite alternate ease-in-out; transition: transform 0.7s cubic-bezier(0.4, 0, 0.3, 1), opacity 0.3s 0.4s; }
@keyframes shake { from { transform: translateX(-6px) rotate(-4deg); } to { transform: translateX(6px) rotate(4deg); } }
.open .bowl { animation: none; transform: translate(26%, -55%) rotate(24deg) scale(0.8); opacity: 0; }

.wait { align-self: center; padding: 4px 12px; border-radius: 99px; background: var(--night); font-weight: 600; white-space: nowrap; }
.wait b { display: inline-block; min-width: 2em; color: var(--gold); font-variant-numeric: tabular-nums; }
.values { display: flex; align-items: center; gap: 7px; }
.values button:disabled { opacity: 0.5; transform: none; }
.all { width: 50px; height: 48px; padding: 0 4px; border: 0; border-radius: 14px; background: var(--red); color: white; font: 800 14px/1.1 var(--body); box-shadow: 0 4px var(--red-deep); }
.chip[data-value="200"] { --c: #9836a2; }
.chip[data-value="500"] { --c: #a34b0b; }
.chip[data-value="1000"] { --c: #08657a; }
.values .chip[data-value="1000"] { font-size: 12px; }
.values .chip { width: 50px; height: 50px; }
.values .on { outline: 3px solid var(--gold); outline-offset: 2px; }

.mat { display: grid; grid-template: repeat(2, minmax(0, 1fr)) / repeat(3, minmax(0, 1fr)); gap: 5px; height: 100%; padding: 6px; border-radius: 14px; background: #7a1f22; box-shadow: 0 5px 0 #4c1016; }
.cell { position: relative; display: grid; grid-template-rows: minmax(0, 1fr) auto; justify-items: center; min-height: 0; padding: 4px 2px 2px; border: 0; border-radius: 9px; background: #fff4d6; color: var(--ink); transition: background-color 0.2s, transform 0.12s, opacity 0.3s; }
.cell:disabled { cursor: default; }
.cell svg { width: 100%; height: 100%; min-height: 0; }
.name { font-size: 14px; font-weight: 800; line-height: 1.3; }
@media (hover: hover) {
  .cell:hover:not(:disabled) { background: #fff; transform: translateY(-2px); }
}
.cell:active:not(:disabled) { transform: scale(0.96); }
.hit { background: var(--gold); animation: glow 0.45s 1.5s 4 alternate ease-in-out; }
@keyframes glow { to { background: #fff; } }
.miss { opacity: 0.5; transition-delay: 0.6s; }
/* Phỉnh nằm thẳng trên con vật: của mình bên phải viền vàng, của người khác bên trái. */
.put { --s: clamp(27px, min(11cqw, 19cqh), 52px); position: absolute; top: calc(44% - var(--s) / 2); display: grid; place-items: center; width: var(--s); height: var(--s); font-size: calc(var(--s) * 0.36); pointer-events: none; animation: drop 0.25s cubic-bezier(0.3, 1.8, 0.5, 1); }
.pile { box-shadow: 0 3px 0 color-mix(in srgb, var(--c), #000 35%), 0 4px 0 #fff, 0 7px 0 color-mix(in srgb, var(--c), #000 35%), 0 9px 8px rgb(0 0 0 / 40%); }
.stake { right: 5%; outline: 3px solid var(--gold); }
.others { left: 5%; }
/* Tách hai khoản lớn theo chiều dọc để đọc được cả hai trên ô hẹp. */
.cell.large .put {
  width: max-content;
  min-width: 32px;
  height: clamp(16px, 9cqh, 26px);
  padding: 0 5px;
  border-radius: 20px;
  background: var(--c);
  font-size: clamp(10px, 4.5cqw, 14px);
  box-shadow: 0 2px 0 #1d1a3d66;
}
.cell.large .others { top: 4%; }
.cell.large .stake { top: 43%; outline-width: 2px; }
@keyframes drop { from { transform: translateY(-14px) scale(1.4); } }
.times { position: absolute; display: grid; place-items: center; min-width: 32px; height: 26px; padding: 0 6px; border-radius: 99px; font-size: 14px; font-weight: 800; }
.times { right: 4px; bottom: 4px; background: var(--ink); color: var(--gold); }

/* Đĩa thu nhỏ rồi thì nhãn của ô trúng nổi lên trên đĩa. */
.hit > :is(.stake, .others, .times) { animation: raise 0s 1.5s forwards; }
@keyframes raise { to { z-index: 1; } }

@media (max-width: 599px) {
  .baucua :deep(.bar) { grid-template-columns: minmax(0, 1fr); justify-items: center; margin-bottom: 12px; }
  .baucua :deep(.bar .me) { --avatar: 28px; grid-row: 2; }
  .baucua :deep(.actions) { justify-content: center; align-items: center; min-height: 52px; }
  .btn { padding: 0 14px; }
}
/* Bàn đông trên điện thoại dọc: giữa bàn hẹp mà cao, nên xếp hai cột ba hàng. */
@media (max-width: 599px) {
  .baucua { --tall: 300px; }
  .crowd .mat { grid-template: repeat(3, minmax(0, 1fr)) / repeat(2, minmax(0, 1fr)); }
}
/* Bàn ít người thì cột giữa rộng theo nội dung, nên phải ghi rõ bề ngang. */
@media (min-width: 900px) and (min-height: 501px) {
  .board { width: min(100vw - 550px, var(--wide)); }
  .name { font-size: 17px; }
}
@media (min-width: 600px) and (max-width: 1000px) {
  .baucua :deep(.actions) { flex-wrap: nowrap; }
  /* Tên một dòng, chip một dòng: tên dài không đẩy bàn lên. */
  .baucua :deep(.who > *) { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .btn { padding: 0 13px; white-space: nowrap; }
}
@media (min-width: 600px) and (max-height: 500px) {
  .baucua { --wide: 440px; }
  .baucua :deep(.center p) { font-size: 13px; line-height: 1.2; }
  .name { font-size: 12px; }
}
/* Máy rất nhỏ (320×568): nhường chỗ cho ghế bàn đông. */
@media (max-width: 599px) and (max-height: 600px) {
  .baucua :deep(.center p) { display: none; }
  .baucua :deep(.center) { grid-template-rows: minmax(0, var(--tall)); padding-block: 4px 12px; }
  .crowd .put { right: auto; left: 2px; }
  .crowd .stake { right: 3px; left: auto; outline-width: 2px; }
  .baucua :deep(.bar) { row-gap: 2px; margin-bottom: 8px; }
  .baucua :deep(.actions) { flex-wrap: nowrap; gap: 6px; min-height: 42px; }
  .btn { min-height: 40px; padding: 0 10px; font-size: 14px; white-space: nowrap; }
  .name { font-size: 12px; }
}
/* Bốn cột trên màn hẹp để chạm được cả tám lựa chọn. */
@media (max-width: 599px) {
  .values { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .values .chip, .values .all { width: 42px; height: 42px; font-size: 13px; }
  .baucua :deep(.actions) { flex-wrap: nowrap; gap: 12px; }
}
@media (min-width: 600px) {
  .baucua :deep(.bar) { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; }
  .baucua :deep(.actions) { align-items: center; }
}
@media (min-width: 600px) and (max-width: 899px) {
  .baucua :deep(.bar) { grid-template-columns: minmax(0, 1fr) auto; row-gap: 2px; }
  .baucua :deep(.hint) { grid-area: 1 / 1; font-size: 12px; }
  .baucua :deep(.me) { grid-area: 2 / 1; --avatar: 26px; font-size: 12px; }
  .baucua :deep(.actions) { grid-area: 1 / 2 / 3 / 3; }
  .values { gap: 5px; }
  .values .chip, .values .all { width: 39px; height: 40px; font-size: 13px; }
  .values .chip[data-value="1000"] { font-size: 10px; }
}
</style>
