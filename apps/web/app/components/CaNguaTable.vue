<script setup lang="ts">
import {
  CANGUA_GATE,
  CANGUA_HOME,
  CANGUA_HORSES,
  CANGUA_TRACK,
  CANGUA_YARD,
  caNguaCell,
  type CaNguaChoice,
  type CaNguaMove,
  type CaNguaView,
} from '@game/core'
import type { RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView; view: CaNguaView }>()
const emit = defineEmits<{ move: [move: CaNguaMove]; back: []; start: []; lobby: [] }>()

const game = computed(() => props.view)
const nameOf = (seat: number) => (seat === game.value.you ? 'Bạn' : props.room.table!.seats[seat]!.name)

/** Bốn màu quân truyền thống gắn với góc tuyệt đối của từng ghế. */
const COLORS = [
  { name: 'Đỏ', fill: '#d93848', mid: '#c02636', light: '#fde5e8', dark: '#7c1622', soft: '#f49ca5' },
  { name: 'Xanh dương', fill: '#2563eb', mid: '#1d4ed8', light: '#e0edff', dark: '#17348a', soft: '#93c5fd' },
  { name: 'Vàng', fill: '#e59a16', mid: '#c97e0a', light: '#fef3d1', dark: '#804c05', soft: '#f9cf6b' },
  { name: 'Xanh lá', fill: '#168a5b', mid: '#0f7049', light: '#d7f7e9', dark: '#09492f', soft: '#6ee7b7' },
] as const

type Pt = readonly [number, number]
const rot90 = ([x, y]: Pt): Pt => [15 - y, x]
const rotN = (p: Pt, n: number): Pt => {
  let out = p
  for (let i = 0; i < ((n % 4) + 4) % 4; i++) out = rot90(out)
  return out
}

// 14 ô của góc dưới-trái (Q0) trong hệ tọa độ 0..15, đi theo chiều kim đồng hồ.
const Q0_TRACK: readonly Pt[] = [
  [6.5, 14.5], [6.5, 13.5], [6.5, 12.5], [6.5, 11.5], [6.5, 10.5], [6.5, 9.5],
  [6.5, 8.5],
  [5.5, 8.5], [4.5, 8.5], [3.5, 8.5], [2.5, 8.5], [1.5, 8.5], [0.5, 8.5],
  [0.5, 7.5],
]
const TRACK_PTS: readonly Pt[] = [0, 1, 2, 3].flatMap((q) => Q0_TRACK.map((p) => rotN(p, q)))
const TRACK_PATH = TRACK_PTS.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x * 40} ${y * 40}`).join(' ') + ' Z'

const Q0_HOME: readonly Pt[] = [1, 2, 3, 4, 5, 6].map((step) => [7.5, 14.5 - step] as const)
const HOME_PTS: readonly (readonly Pt[])[] = [0, 1, 2, 3].map((q) => Q0_HOME.map((p) => rotN(p, q)))
const Q0_YARD: readonly Pt[] = [
  [1.85, 10.85], [4.15, 10.85], [1.85, 13.15], [4.15, 13.15],
]
const YARD_PTS: readonly (readonly Pt[])[] = [0, 1, 2, 3].map((q) => Q0_YARD.map((p) => rotN(p, q)))
const YARD_ORIGINS: readonly Pt[] = [[0, 9], [0, 0], [9, 0], [9, 9]]

/** Góc xoay mũi tên ở ô xuất chuồng và ô cửa chuồng cho từng góc trực quan. */
const START_ROT = [0, 90, 180, 270] as const
const GATE_ROT = [0, 90, 180, 270] as const

const absQuad = (seat: number) => Math.floor(game.value.starts[seat]! / 14)
const myQuad = computed(() => absQuad(game.value.you))
const visQuad = (seat: number) => (absQuad(seat) - myQuad.value + 4) % 4
const colorOf = (seat: number) => COLORS[absQuad(seat)]!
/** Màu hiển thị cho góc trực quan q (0 = dưới-trái, 1 = trên-trái, 2 = trên-phải, 3 = dưới-phải). */
const visColor = (q: number) => COLORS[(q + myQuad.value) % 4]!
/** Góc trực quan q có người chơi ngồi không (để làm dịu chuồng trống khi chơi 2–3 người). */
const activeQuads = computed(() => new Set(game.value.starts.map((_, seat) => visQuad(seat))))

/** Tọa độ (0..15) của một con ngựa trên bàn đã xoay về góc của mình. */
function horsePoint(seat: number, horse: number, pos: number): Pt {
  const q = visQuad(seat)
  if (pos === CANGUA_YARD) return YARD_PTS[q]![horse]!
  if (pos > CANGUA_GATE) return HOME_PTS[q]![pos - CANGUA_GATE - 1]!
  const absCell = caNguaCell(game.value.starts[seat]!, pos)!
  const visCell = (absCell - game.value.starts[game.value.you]! + CANGUA_TRACK) % CANGUA_TRACK
  return TRACK_PTS[visCell]!
}

const myTurn = computed(() => game.value.turn === game.value.you && game.value.phase !== 'over')
const active = computed(() => (game.value.turn === null ? [] : [game.value.turn]))
const choiceMap = computed(() => new Map(game.value.choices.map((c) => [c.horse, c])))
const hovered = ref<number | null>(null)

const targetChoice = computed<CaNguaChoice | null>(() => {
  if (!myTurn.value || game.value.phase !== 'move') return null
  if (hovered.value !== null) return choiceMap.value.get(hovered.value) ?? null
  return game.value.choices.length === 1 ? game.value.choices[0]! : null
})
const targetPoint = computed<Pt | null>(() => {
  const c = targetChoice.value
  return c ? horsePoint(game.value.you, c.horse, c.to) : null
})

// --- Hoạt ảnh nhảy từng ô, vệt chân và đá ngựa ---
const cloneHorses = (rows: number[][]) => rows.map((row) => [...row])
/** Vị trí ngựa đang chiếu trên bàn (đi từng bước khi có nước đi mới). */
const shownHorses = ref<number[][]>(cloneHorses(game.value.horses))
const hopping = ref<{ seat: number; horse: number; tick: number } | null>(null)
const kicked = ref<{ seat: number; horse: number } | null>(null)
const impactPt = ref<Pt | null>(null)
const trail = ref<{ key: string; pt: Pt; color: string }[]>([])
const rolling = ref(false)

let rollTimer: ReturnType<typeof setTimeout> | undefined
let hopTimer: ReturnType<typeof setTimeout> | undefined
let kickTimer: ReturnType<typeof setTimeout> | undefined

function finishMoveAnim() {
  clearTimeout(hopTimer)
  clearTimeout(kickTimer)
  hopping.value = null
  kicked.value = null
  impactPt.value = null
  trail.value = []
  shownHorses.value = cloneHorses(game.value.horses)
}

function animateMove() {
  finishMoveAnim()
  const last = game.value.last
  if (last?.type !== 'move') return
  if (last.kick) stamp('Đá ngựa!')
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const { seat, horse, from, to, kick } = last
  const steps: number[] = from === CANGUA_YARD
    ? [to]
    : Array.from({ length: to - from }, (_, i) => from + i + 1)
  if (!steps.length) return

  // Đặt lại vị trí trước khi đi (và giữ tạm con bị đá ở ô cũ cho tới lúc chạm).
  const startBoard = cloneHorses(game.value.horses)
  startBoard[seat]![horse] = from
  if (kick) startBoard[kick.seat]![kick.horse] = kick.from
  shownHorses.value = startBoard

  const teamColor = colorOf(seat).fill
  const stepMs = from === CANGUA_YARD ? 220 : 125

  const run = (idx: number) => {
    const pos = steps[idx]
    if (pos === undefined) {
      hopping.value = null
      trail.value = []
      shownHorses.value = cloneHorses(game.value.horses)
      return
    }
    const prevPos = idx === 0 ? from : steps[idx - 1]!
    if (prevPos >= 0) {
      trail.value = [...trail.value.slice(-4), { key: `${idx}-${prevPos}`, pt: horsePoint(seat, horse, prevPos), color: teamColor }]
    }
    const nextBoard = cloneHorses(shownHorses.value)
    nextBoard[seat]![horse] = pos
    const isLast = idx === steps.length - 1
    if (isLast && kick) {
      // Đúng nhịp đáp xuống ô cuối thì hất con bị đá bay về chuồng.
      nextBoard[kick.seat]![kick.horse] = CANGUA_YARD
      kicked.value = { seat: kick.seat, horse: kick.horse }
      impactPt.value = horsePoint(seat, horse, to)
      kickTimer = setTimeout(() => {
        kicked.value = null
        impactPt.value = null
      }, 520)
    }
    shownHorses.value = nextBoard
    hopping.value = { seat, horse, tick: idx + 1 }
    hopTimer = setTimeout(() => run(idx + 1), stepMs)
  }
  hopTimer = setTimeout(() => run(0), 20)
}

watch(() => `${props.room.round}/${game.value.rolls}`, () => {
  hovered.value = null
  if (!game.value.rolls) {
    finishMoveAnim()
    return
  }
  rolling.value = true
  clearTimeout(rollTimer)
  rollTimer = setTimeout(() => (rolling.value = false), 520)
})
watch(
  () => {
    const last = game.value.last
    const moveKey = last?.type === 'move' ? `${last.seat}:${last.horse}:${last.from}->${last.to}` : last?.type ?? ''
    return `${props.room.round}/${game.value.rolls}/${moveKey}`
  },
  () => {
    if (game.value.last?.type === 'move') animateMove()
    else finishMoveAnim()
  },
)
onBeforeUnmount(() => {
  clearTimeout(rollTimer)
  clearTimeout(hopTimer)
  clearTimeout(kickTimer)
})

/** Chấm trên 6 mặt xúc xắc (tọa độ 0..100). */
const DICE_PIPS: Record<number, readonly Pt[]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]],
}
const shownDie = computed(() => game.value.die ?? game.value.last?.die ?? 6)
const diceOwnerColor = computed(() => {
  const seat = game.value.last?.seat ?? game.value.turn ?? game.value.you
  return colorOf(seat).fill
})
const canRoll = computed(() => myTurn.value && game.value.phase === 'roll')

function roll() {
  if (canRoll.value) emit('move', { type: 'roll' })
}
function pickHorse(horse: number) {
  if (!myTurn.value || game.value.phase !== 'move' || !choiceMap.value.has(horse)) return
  hovered.value = null
  emit('move', { type: 'move', horse })
}
function onKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || !myTurn.value) return
  if (canRoll.value && (event.key === ' ' || event.key === 'Enter')) {
    event.preventDefault()
    roll()
    return
  }
  if (game.value.phase === 'move') {
    if ((event.key === ' ' || event.key === 'Enter') && game.value.choices.length === 1) {
      event.preventDefault()
      pickHorse(game.value.choices[0]!.horse)
    } else if (/^[1-4]$/.test(event.key)) {
      pickHorse(Number(event.key) - 1)
    }
  }
}
onMounted(() => addEventListener('keydown', onKey))
onBeforeUnmount(() => removeEventListener('keydown', onKey))

/** Số ngựa đã vào 4 bậc đích (bậc 3–6) của mỗi ghế. */
const homeCount = (seat: number) =>
  game.value.horses[seat]!.filter((pos) => pos > CANGUA_GATE + CANGUA_HOME - CANGUA_HORSES).length

function describeHorse(seat: number, horse: number, pos: number): string {
  const owner = seat === game.value.you ? 'của bạn' : `của ${nameOf(seat)}`
  const where = pos === CANGUA_YARD ? 'trong sân' : pos > CANGUA_GATE ? `bậc ${pos - CANGUA_GATE}` : `ô ${pos + 1}`
  const choice = seat === game.value.you ? choiceMap.value.get(horse) : undefined
  if (!choice) return `Ngựa ${horse + 1} ${owner}, ${where}`
  const dest = choice.to === 0 ? 'ra sân' : choice.to > CANGUA_GATE ? `lên bậc ${choice.to - CANGUA_GATE}` : `tới ô ${choice.to + 1}`
  const kick = choice.kick ? `, đá ngựa ${nameOf(choice.kick.seat)}` : ''
  return `Chọn ngựa ${horse + 1} (${dest}${kick})`
}

const hint = computed(() => {
  const { turn, phase, die, last, result } = game.value
  if (result) return `${nameOf(result.winner)} về đích đủ 4 ngựa!`
  if (turn !== game.value.you) {
    if (last?.type === 'skip' && last.seat !== turn) return `${nameOf(last.seat)} ra ${last.die}, không đi được · Chờ ${nameOf(turn!)}`
    return phase === 'move' ? `${nameOf(turn!)} ra ${die}, đang chọn ngựa…` : `Chờ ${nameOf(turn!)} gieo`
  }
  if (phase === 'move') {
    const extra = die === 6 ? ' (được thêm lượt)' : ''
    return `Bạn ra ${die}${extra} — chọn ngựa để đi`
  }
  if (last?.type === 'skip' && last.seat === game.value.you) return `Bạn vừa ra ${last.die}, chưa đi được · Gieo lại`
  if (last?.type === 'move' && last.seat === game.value.you && last.die === 6) return 'Ra 6 được thêm lượt! Gieo tiếp nào'
  return 'Tới lượt bạn — bấm xúc xắc giữa bàn để gieo'
})

// --- Kết quả ---
const showResult = useDelayedResult(() => game.value.result !== null, 900)
const champions = computed(() => (game.value.result ? [game.value.result.winner] : []))
const title = computed(() => {
  const winner = game.value.result?.winner
  if (winner === undefined) return ''
  return winner === game.value.you ? 'Bạn thắng!' : `${nameOf(winner)} thắng`
})
const rows = computed(() =>
  (game.value.result?.scores ?? [])
    .map((score, seat) => ({
      seat,
      score,
      home: homeCount(seat),
      note: `${homeCount(seat)}/${CANGUA_HORSES} ngựa về đích`,
    }))
    .sort((a, b) => b.score - a.score || b.home - a.home),
)

/** Danh sách phẳng tất cả con ngựa để render mượt khi di chuyển từng ô. */
const allHorses = computed(() =>
  shownHorses.value.flatMap((row, seat) =>
    row.map((pos, horse) => {
      const [x, y] = horsePoint(seat, horse, pos)
      const choice = seat === game.value.you ? choiceMap.value.get(horse) : undefined
      const isHop = hopping.value?.seat === seat && hopping.value.horse === horse
      const isKick = kicked.value?.seat === seat && kicked.value.horse === horse
      return {
        key: `${seat}-${horse}`,
        seat,
        horse,
        pos,
        x,
        y,
        color: colorOf(seat),
        canPick: myTurn.value && game.value.phase === 'move' && Boolean(choice),
        choice,
        isHop,
        hopTick: isHop ? hopping.value!.tick : 0,
        isKick,
      }
    }),
  ),
)
</script>

<template>
  <TableFrame class="cangua" :room="room" :you="game.you" :active="active" :hint="hint" :champions="champions" @back="emit('back')">
    <template #bet="{ seat }">
      <span class="team-badge">
        <i class="dot" :style="{ background: colorOf(seat).fill }" />
        {{ homeCount(seat) }}/{{ CANGUA_HORSES }} đích
      </span>
    </template>

    <template #center>
      <div class="board-wrap">
        <div class="board" role="group" aria-label="Bàn cờ cá ngựa">
          <div class="surface">
            <!-- Bàn cờ cá ngựa gỗ sơn mài 15×15 -->
            <svg class="grid-svg" viewBox="0 0 600 600" aria-hidden="true">
              <defs>
                <radialGradient id="cg-parchment" cx="50%" cy="46%" r="65%">
                  <stop offset="0%" stop-color="#fdf7e7" />
                  <stop offset="100%" stop-color="#eedec0" />
                </radialGradient>
                <filter id="cg-cell-shadow" x="-15%" y="-15%" width="130%" height="140%">
                  <feDropShadow dx="0" dy="1.8" stdDeviation="1.2" flood-color="#4e3418" flood-opacity="0.22" />
                </filter>
              </defs>

              <!-- Nền bàn gỗ kem ấm + khung chỉ vàng trong -->
              <rect x="0" y="0" width="600" height="600" rx="26" fill="url(#cg-parchment)" />
              <rect x="6" y="6" width="588" height="588" rx="21" fill="none" stroke="#d9b97b" stroke-width="2" opacity="0.7" />

              <!-- Đường ray nối 56 ô chạy quanh bàn -->
              <path :d="TRACK_PATH" fill="none" stroke="#d4be96" stroke-width="10" stroke-linejoin="round" stroke-linecap="round" opacity="0.7" />
              <path :d="TRACK_PATH" fill="none" stroke="#fbf4e2" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" opacity="0.8" />

              <!-- Bốn chuồng chờ ở bốn góc -->
              <g
                v-for="(origin, q) in YARD_ORIGINS"
                :key="`yard-${q}`"
                :opacity="activeQuads.has(q) ? 1 : 0.42"
              >
                <!-- Khung đệm màu nổi -->
                <rect
                  :x="origin[0] * 40 + 12" :y="origin[1] * 40 + 12"
                  width="216" height="216" rx="28"
                  :fill="visColor(q).fill" :stroke="visColor(q).dark" stroke-width="3"
                />
                <!-- Viền sáng bên trong -->
                <rect
                  :x="origin[0] * 40 + 17" :y="origin[1] * 40 + 17"
                  width="206" height="206" rx="24"
                  fill="none" stroke="#fff" stroke-opacity="0.32" stroke-width="2"
                />
                <!-- Sân kem bên trong chuồng -->
                <rect
                  :x="origin[0] * 40 + 28" :y="origin[1] * 40 + 28"
                  width="184" height="184" rx="20"
                  fill="#fffaf0" :stroke="visColor(q).dark" stroke-opacity="0.2" stroke-width="2"
                />
                <!-- Hoa văn ngôi sao nhẹ ở giữa sân -->
                <circle
                  :cx="(origin[0] + 3) * 40" :cy="(origin[1] + 3) * 40" r="18"
                  :fill="visColor(q).light" opacity="0.85"
                />
                <!-- Bốn ô tròn lõm đặt ngựa -->
                <g v-for="(slot, s) in YARD_PTS[q]" :key="`slot-${q}-${s}`">
                  <circle
                    :cx="slot[0] * 40" :cy="slot[1] * 40" r="26"
                    :fill="visColor(q).light" :stroke="visColor(q).fill" stroke-width="2.5"
                  />
                  <circle
                    :cx="slot[0] * 40" :cy="slot[1] * 40" r="20"
                    fill="#fffdf8" :stroke="visColor(q).soft" stroke-width="1.5"
                  />
                </g>
              </g>

              <!-- 56 ô tròn đường chạy quanh bàn -->
              <g v-for="(pt, i) in TRACK_PTS" :key="`t-${i}`" filter="url(#cg-cell-shadow)">
                <!-- Ô xuất chuồng -->
                <template v-if="i % 14 === 0">
                  <circle
                    :cx="pt[0] * 40" :cy="pt[1] * 40" r="17.5"
                    :fill="visColor(i / 14).fill" :stroke="visColor(i / 14).dark" stroke-width="2.2"
                  />
                  <circle
                    :cx="pt[0] * 40" :cy="pt[1] * 40" r="13"
                    fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="1.5"
                  />
                  <path
                    d="M0 -7 L6 3 L2 3 L2 7 L-2 7 L-2 3 L-6 3 Z"
                    fill="#fffdf8"
                    :transform="`translate(${pt[0] * 40} ${pt[1] * 40}) rotate(${START_ROT[i / 14]})`"
                  />
                </template>
                <!-- Ô cửa về chuồng -->
                <template v-else-if="i % 14 === 13">
                  <circle
                    :cx="pt[0] * 40" :cy="pt[1] * 40" r="16.5"
                    :fill="visColor(((i + 1) / 14) % 4).light"
                    :stroke="visColor(((i + 1) / 14) % 4).fill" stroke-width="2.5"
                  />
                  <path
                    d="M0 -6 L6 3 L-6 3 Z"
                    :fill="visColor(((i + 1) / 14) % 4).fill"
                    :transform="`translate(${pt[0] * 40} ${pt[1] * 40}) rotate(${GATE_ROT[((i + 1) / 14) % 4]})`"
                  />
                </template>
                <!-- Ô chạy thường -->
                <template v-else>
                  <circle
                    :cx="pt[0] * 40" :cy="pt[1] * 40" r="15"
                    fill="#fffdf8" stroke="#cbb892" stroke-width="2"
                  />
                  <circle
                    :cx="pt[0] * 40" :cy="pt[1] * 40" r="11.5"
                    fill="none" stroke="#efe4cc" stroke-width="1.2"
                  />
                </template>
              </g>

              <!-- Sáu bậc chuồng về đích của 4 góc -->
              <g v-for="(lane, q) in HOME_PTS" :key="`home-${q}`" :opacity="activeQuads.has(q) ? 1 : 0.48">
                <g v-for="(pt, s) in lane" :key="`step-${q}-${s}`" filter="url(#cg-cell-shadow)">
                  <rect
                    :x="pt[0] * 40 - 16.5" :y="pt[1] * 40 - 16.5"
                    width="33" height="33" rx="10"
                    :fill="s >= 2 ? visColor(q).fill : visColor(q).light"
                    :stroke="s >= 2 ? visColor(q).dark : visColor(q).fill"
                    :stroke-opacity="s >= 2 ? 0.7 : 0.55"
                    stroke-width="2"
                  />
                  <rect
                    v-if="s >= 2"
                    :x="pt[0] * 40 - 13.5" :y="pt[1] * 40 - 13.5"
                    width="27" height="27" rx="7.5"
                    fill="none" stroke="#fff" stroke-opacity="0.3" stroke-width="1.5"
                  />
                  <text
                    :x="pt[0] * 40" :y="pt[1] * 40 + 5.5"
                    text-anchor="middle" font-size="15" font-weight="900"
                    :fill="s >= 2 ? '#fffdf8' : visColor(q).dark"
                  >{{ s + 1 }}</text>
                </g>
              </g>

              <!-- Đĩa tròn giữa bàn để đổ xúc xắc -->
              <g transform="translate(300 300)">
                <circle r="34" fill="#4f2c16" opacity="0.22" />
                <circle r="31" fill="#23372d" stroke="#d9a043" stroke-width="3" />
                <circle r="25" fill="none" stroke="#f6cd76" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.55" />
              </g>

              <!-- Vệt sáng theo bước nhảy của ngựa -->
              <g v-for="(t, ti) in trail" :key="t.key">
                <circle
                  :cx="t.pt[0] * 40" :cy="t.pt[1] * 40"
                  :r="7 + ti * 1.6"
                  :fill="t.color"
                  :opacity="0.16 + ti * 0.08"
                />
              </g>

              <!-- Vòng va chạm khi đá ngựa -->
              <g v-if="impactPt">
                <circle
                  class="impact-ring"
                  :cx="impactPt[0] * 40" :cy="impactPt[1] * 40" r="18"
                  fill="rgb(221 47 74 / 24%)" stroke="#dd2f4a" stroke-width="4"
                />
              </g>

              <!-- Ô đích khi rê chuột hoặc chỉ có 1 lựa chọn -->
              <g v-if="targetPoint">
                <circle
                  :cx="targetPoint[0] * 40" :cy="targetPoint[1] * 40" r="19"
                  :fill="targetChoice?.kick ? 'rgb(221 47 74 / 28%)' : 'rgb(249 200 81 / 36%)'"
                  :stroke="targetChoice?.kick ? '#dd2f4a' : '#e5a324'"
                  stroke-width="3.5" stroke-dasharray="5 3"
                />
              </g>
            </svg>

            <!-- Xúc xắc nằm ngay GIỮA BÀN: bấm trực tiếp để gieo khi tới lượt -->
            <component
              :is="canRoll ? 'button' : 'div'"
              class="center-die"
              :class="{ rolling, ready: canRoll }"
              :style="{ '--owner': diceOwnerColor }"
              :aria-label="canRoll ? 'Tung xúc xắc giữa bàn' : `Xúc xắc mặt ${shownDie}`"
              :role="canRoll ? undefined : 'img'"
              @click="canRoll ? roll() : undefined"
            >
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <defs>
                  <linearGradient id="cg-die-face" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#ffffff" />
                    <stop offset="100%" stop-color="#efe5d1" />
                  </linearGradient>
                </defs>
                <rect x="6" y="10" width="88" height="86" rx="22" fill="#b9a582" />
                <rect x="6" y="4" width="88" height="86" rx="22" fill="url(#cg-die-face)" stroke="#fff" stroke-width="3" />
                <circle
                  v-for="(pip, i) in DICE_PIPS[shownDie]"
                  :key="i"
                  :cx="pip[0]" :cy="pip[1] - 3"
                  :r="shownDie === 1 ? 14 : 9.5"
                  :fill="shownDie === 1 || shownDie === 6 ? '#d93848' : '#1d1a3d'"
                />
              </svg>
            </component>

            <!-- Các quân cá ngựa 3D đặt trên bàn -->
            <component
              :is="h.canPick ? 'button' : 'div'"
              v-for="h in allHorses"
              :key="h.key"
              class="piece"
              :class="{ pickable: h.canPick, mine: h.seat === game.you, kicking: h.choice?.kick, hopping: h.isHop, kicked: h.isKick }"
              :style="{ left: `${(h.x / 15) * 100}%`, top: `${(h.y / 15) * 100}%`, '--c': h.color.fill, '--mid': h.color.mid, '--dark': h.color.dark }"
              :aria-label="describeHorse(h.seat, h.horse, h.pos)"
              @click="h.canPick ? pickHorse(h.horse) : undefined"
              @mouseenter="h.canPick ? (hovered = h.horse) : undefined"
              @mouseleave="hovered = null"
            >
              <svg :key="h.hopTick" viewBox="0 0 44 48" aria-hidden="true">
                <!-- Bóng đổ và đế tròn 3D -->
                <ellipse cx="22" cy="41.5" rx="14" ry="5" fill="rgb(0 0 0 / 30%)" />
                <ellipse cx="22" cy="39" rx="13" ry="5" fill="var(--dark)" />
                <ellipse cx="22" cy="36.5" rx="13" ry="4.8" fill="var(--c)" stroke="#fffdf8" stroke-width="1.8" />
                <!-- Thân và đầu cá ngựa -->
                <path
                  d="M14 36.5c1-5.8 3.6-9.5 4.8-13.2l-4.2 1.5-4.3-2.9c1.2-5 4.9-8.8 9.7-9.8L22.5 8.5l2.3 3.4c5.1 1.7 8.5 6.2 8.7 11.6.2 4.6-1.4 8.2-4.2 11.2l1.2 1.8H14Z"
                  fill="var(--c)" stroke="#fffdf8" stroke-width="2.2" stroke-linejoin="round"
                />
                <!-- Mảng bóng bờm tạo khối -->
                <path
                  d="M25.5 13.8c3.6 1.8 5.6 5.2 5.7 9.6.1 3.4-.9 6.2-2.7 8.6"
                  fill="none" stroke="var(--dark)" stroke-width="2.4" stroke-linecap="round" opacity="0.55"
                />
                <!-- Điểm sáng nổi khối + mắt ngựa -->
                <path d="M18.5 15.5c-2.2.8-4 2.4-4.8 4.4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity="0.7" />
                <circle cx="19.5" cy="17.8" r="1.6" fill="#fffdf8" />
              </svg>
            </component>
          </div>
        </div>
      </div>
    </template>

    <template #actions>
      <button
        v-if="canRoll"
        class="btn"
        aria-keyshortcuts="Space"
        @click="roll"
      >Gieo xúc xắc<kbd>Space</kbd></button>
      <button
        v-else-if="myTurn && game.phase === 'move' && game.choices.length === 1"
        class="btn"
        aria-keyshortcuts="Space"
        @click="pickHorse(game.choices[0]!.horse)"
      >Đi ngựa {{ game.choices[0]!.horse + 1 }}<kbd>Space</kbd></button>
    </template>
  </TableFrame>

  <ResultPanel v-if="showResult && game.result" :room="room" :you="game.you" :title="title" :rows="rows" :champions="champions" @start="emit('start')" @lobby="emit('lobby')" />
</template>

<style scoped>
.team-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: rgb(248 243 232 / 86%);
}
.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  box-shadow: 0 0 0 1.5px rgb(255 255 255 / 70%);
}

.board-wrap {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  min-height: 0;
}
.board {
  position: relative;
  width: min(94vw, 50dvh, 344px);
  aspect-ratio: 1;
  margin-bottom: 6px;
  padding: 7px;
  border-radius: 24px;
  background: linear-gradient(145deg, #8a522f, #4e2b16);
  box-shadow:
    inset 0 0 0 2px rgb(246 205 118 / 45%),
    0 9px 0 #331a0b,
    0 22px 44px rgb(0 0 0 / 52%);
}
.surface {
  position: relative;
  width: 100%;
  height: 100%;
}
.grid-svg {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 18px;
}

/* Xúc xắc nằm ngay giữa bàn cờ */
.center-die {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 4;
  width: 9.2%;
  height: 9.2%;
  padding: 0;
  border: 0;
  border-radius: 24%;
  background: none;
  translate: -50% -50%;
  filter: drop-shadow(0 5px 10px rgb(0 0 0 / 48%));
  transition: transform 0.16s ease;
}
.center-die svg {
  display: block;
  width: 100%;
  height: 100%;
}
.center-die.ready {
  z-index: 7;
  cursor: pointer;
}
.center-die.ready::before {
  content: '';
  position: absolute;
  inset: -24%;
  border-radius: 50%;
  border: 3px solid #f9c851;
  background: rgb(249 200 81 / 22%);
  animation: pulse 0.9s ease-in-out infinite alternate;
}
@media (hover: hover) {
  .center-die.ready:hover { transform: scale(1.16); }
}
.center-die.rolling {
  z-index: 9;
  animation: center-roll 0.52s cubic-bezier(0.25, 1.4, 0.45, 1);
}
.center-die.rolling::after {
  content: '';
  position: absolute;
  inset: -34%;
  border-radius: 50%;
  border: 3px solid var(--owner);
  animation: ripple 0.52s ease-out forwards;
}
@keyframes center-roll {
  0% { transform: scale(0.9) rotate(0deg); }
  35% { transform: scale(1.55) translateY(-10px) rotate(160deg); }
  70% { transform: scale(1.22) translateY(2px) rotate(330deg); }
  100% { transform: scale(1) translateY(0) rotate(360deg); }
}
@keyframes ripple {
  from { transform: scale(0.7); opacity: 0.95; }
  to { transform: scale(1.7); opacity: 0; }
}

/* Quân cá ngựa 3D */
.piece {
  position: absolute;
  z-index: 3;
  width: 7.8%;
  height: 8.6%;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  translate: -50% -64%;
  transition: left 0.12s linear, top 0.12s linear, transform 0.15s;
}
.piece.hopping {
  z-index: 9;
}
.piece.hopping svg {
  animation: horse-hop 0.125s cubic-bezier(0.3, 0.8, 0.4, 1);
}
.piece.kicked {
  z-index: 10;
  transition: left 0.46s cubic-bezier(0.22, 1, 0.36, 1), top 0.46s cubic-bezier(0.22, 1, 0.36, 1);
}
.piece.kicked svg {
  animation: horse-kicked 0.46s ease-out;
}
.impact-ring {
  transform-box: fill-box;
  transform-origin: center;
  animation: impact-pop 0.45s ease-out forwards;
}
@keyframes horse-hop {
  0% { transform: translateY(0) scale(1, 1); }
  45% { transform: translateY(-14px) scale(0.94, 1.12); }
  85% { transform: translateY(1px) scale(1.1, 0.9); }
  100% { transform: translateY(0) scale(1, 1); }
}
@keyframes horse-kicked {
  0% { transform: translateY(0) rotate(0deg) scale(1.2); }
  45% { transform: translateY(-28px) rotate(240deg) scale(1.3); }
  100% { transform: translateY(0) rotate(540deg) scale(1); }
}
@keyframes impact-pop {
  from { transform: scale(0.6); opacity: 1; }
  to { transform: scale(2.1); opacity: 0; }
}
.piece svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
  filter: drop-shadow(0 3px 4px rgb(0 0 0 / 38%));
}
.piece.pickable {
  z-index: 7;
  cursor: pointer;
}
.piece.pickable::before {
  content: '';
  position: absolute;
  inset: 10% -14% -8%;
  border-radius: 50%;
  border: 2.5px solid #f9c851;
  background: rgb(249 200 81 / 24%);
  animation: pulse 0.85s ease-in-out infinite alternate;
}
.piece.pickable svg {
  animation: hop 0.9s ease-in-out infinite alternate;
}
.piece.pickable.kicking::before {
  border-color: #ff4d6a;
  background: rgb(255 77 106 / 26%);
}
@media (hover: hover) {
  .piece.pickable:hover { transform: scale(1.22) translateY(-3px); z-index: 10; }
}
@keyframes pulse {
  from { transform: scale(0.9); opacity: 0.72; }
  to { transform: scale(1.14); opacity: 1; }
}
@keyframes hop {
  from { transform: translateY(0); }
  to { transform: translateY(-4px); }
}

@media (max-width: 599px) and (max-height: 740px) {
  .board { width: min(92vw, 45dvh, 310px); padding: 5px; }
}
@media (min-width: 600px) and (max-height: 500px) {
  .board { width: min(56dvh, 212px); margin-bottom: 0; padding: 4px; border-radius: 14px; box-shadow: 0 5px 0 #331a0b, 0 12px 22px rgb(0 0 0 / 45%); }
}
@media (min-width: 600px) and (max-width: 899px) and (min-height: 501px) {
  .board { width: min(84vw, 58dvh, 480px); margin-bottom: 0; }
}
@media (min-width: 900px) and (min-height: 501px) {
  .board { width: min(62vw, 72dvh, 640px); margin-bottom: 0; padding: 11px; border-radius: 28px; }
}
</style>
