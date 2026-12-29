import type { BetAction, BettingView } from '@game/core'
import type { RoomView } from '@game/shared'

const ACTION_NAMES: Record<BetAction, string> = { fold: 'Bỏ', check: 'Xem', call: 'Theo', raise: 'Tố', blind: 'Blind' }

const allIn = (view: BettingView, seat: number) => !view.folded[seat] && view.stacks[seat] === 0

/** Nước gần nhất của từng ghế; `names` là cách gọi riêng của game. */
export const betNotes = (view: BettingView, names: Partial<Record<BetAction, string>>) =>
  view.stacks.map((_, seat) => {
    if (allIn(view, seat)) return 'Tất tay'
    const action = view.actions[seat]
    return action ? (names[action] ?? ACTION_NAMES[action]) : undefined
  })

/** Phần chung của bàn Poker, Bài cào và Liêng: chip còn lại, lời lỗ trong ván, dấu Tất tay. */
export function useBetting(props: { room: RoomView; view: BettingView & { result: unknown } }) {
  const nameOf = (seat: number) => (seat === props.view.you ? 'Bạn' : props.room.table!.seats[seat]!.name)
  const myTurn = computed(() => props.view.turn === props.view.you)
  const isAllIn = (seat: number) => allIn(props.view, seat)

  /** Trên bàn hiện chip còn lại; điểm của phòng chỉ cập nhật khi hết ván. */
  const room = computed<RoomView>(() => {
    if (props.view.result) return props.room
    const table = props.room.table!
    return { ...props.room, table: { ...table, seats: table.seats.map((seat, i) => ({ ...seat, score: props.view.stacks[i]! })) } }
  })

  /** Chip đầu ván: lúc chưa hết ván, điểm của phòng vẫn là chip đầu ván. */
  const startStacks = ref<number[]>([])
  watch(() => props.room.round, () => (startStacks.value = []), { flush: 'sync' })
  watch(
    () => props.view,
    (now) => {
      if (!now.result) startStacks.value = props.room.table!.seats.map((seat) => seat.score)
    },
    { immediate: true, flush: 'sync' },
  )
  const change = (seat: number) => props.view.stacks[seat]! - (startStacks.value[seat] ?? props.view.stacks[seat]!)

  watch(
    () => props.view.stacks.filter((_, seat) => isAllIn(seat)).length,
    (now, before) => {
      if (now > before && !props.view.result) stamp('Tất tay!')
    },
  )
  return { nameOf, myTurn, isAllIn, room, change }
}
