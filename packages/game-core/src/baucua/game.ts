import { IllegalMoveError, type Game } from '../game'
import { BET_MIN, BET_STEP, pickDealer } from '../xidach/game'

/** Sáu ô trên bàn, cũng là sáu mặt xúc xắc, xếp như tờ bầu cua: hàng trên rồi hàng dưới. */
export const BAUCUA_FACES = ['Nai', 'Bầu', 'Gà', 'Cá', 'Cua', 'Tôm'] as const
export const BAUCUA_DICE = 3

/** Phần số dư đặt được, giữ lại số lẻ chưa đủ một phỉnh. */
export const bauCuaLimit = (bank: number) => Math.max(0, Math.floor(bank / BET_STEP) * BET_STEP)

/** Hết giờ đặt thì bát tự xóc chừng này rồi tự mở. */
export const BAUCUA_SHAKE_MS = 2600
/** Mở bát, phát chip xong thì chừng này nữa là sang ván mới. */
export const BAUCUA_NEXT_MS = 6000

/**
 * Toàn bộ phỉnh đang đặt ở từng ô, theo thứ tự `BAUCUA_FACES`. Đặt thêm hay rút lại thoải mái,
 * cả bàn thấy ngay; `done` là chốt, không đổi được nữa (bot, hoặc hết giờ).
 */
export interface BauCuaMove {
  type: 'bet'
  bets: number[]
  done: boolean
}

export interface BauCuaState {
  bank: number[]
  dealer: number
  /** Null khi chưa đặt; nhà cái luôn null. */
  bets: (number[] | null)[]
  /** Ghế đã chốt cược; nhà cái luôn false. */
  done: boolean[]
  phase: 'bet' | 'shake' | 'over'
  /** Mặt của ba viên, chỉ gieo khi mở bát nên trước đó không ai biết, kể cả server. */
  dice: number[] | null
}

export interface BauCuaView extends BauCuaState {
  you: number
  scores: number[] | null
}

export const totalBet = (bets: readonly number[] | null | undefined) => (bets ?? []).reduce((sum, amount) => sum + amount, 0)

/** Mỗi viên trúng ăn một lần tiền đặt; không viên nào trúng thì mất tiền đặt ô đó. */
export function bauCuaWin(bets: readonly number[], dice: readonly number[]): number {
  return bets.reduce((sum, amount, face) => sum + amount * (dice.filter((die) => die === face).length || -1), 0)
}

function scoresOf({ bets, dealer, dice }: BauCuaState): number[] {
  const scores = bets.map((mine) => (mine && dice ? bauCuaWin(mine, dice) : 0))
  scores[dealer] = 0 - scores.reduce((sum, score) => sum + score, 0)
  return scores
}

export const bauCua = {
  id: 'baucua',
  minPlayers: 2,
  maxPlayers: 10,

  setup({ players, lead = null, bank }, random): BauCuaState {
    if (!Number.isInteger(players) || players < 2 || players > 10) throw new RangeError('Bầu cua cần 2–10 người')
    return {
      bank: bank ?? Array<number>(players).fill(1000),
      dealer: pickDealer(players, lead, random),
      bets: Array<number[] | null>(players).fill(null),
      done: Array<boolean>(players).fill(false),
      phase: 'bet',
      dice: null,
    }
  },

  /** Nhà con đặt cùng lúc tới hết giờ; không đặt thì nghỉ ván đó. */
  activePlayers({ phase, done, dealer }): number[] {
    if (phase !== 'bet') return []
    return done.flatMap((mine, seat) => (!mine && seat !== dealer ? [seat] : []))
  },

  legalMoves(state, player): BauCuaMove[] {
    if (!bauCua.activePlayers(state).includes(player)) return []
    const most = bauCuaLimit(state.bank[player]!)
    if (!most) return [{ type: 'bet', bets: BAUCUA_FACES.map(() => 0), done: true }]
    return BAUCUA_FACES.flatMap((_, face) =>
      (most === BET_MIN ? [most] : [BET_MIN, most])
        .map((amount) => ({ type: 'bet' as const, bets: BAUCUA_FACES.map((_, i) => (i === face ? amount : 0)), done: true })),
    )
  },

  applyMove(state, player, { bets, done }): BauCuaState {
    if (state.phase === 'over') throw new IllegalMoveError('Ván đã kết thúc')

    if (state.phase === 'shake') throw new IllegalMoveError('Đang xóc bát rồi, chờ ván sau nhé')
    if (player === state.dealer) throw new IllegalMoveError('Nhà cái không đặt cược')
    if (state.done[player]) throw new IllegalMoveError('Bạn đã chốt cược rồi')
    if (bets.length !== BAUCUA_FACES.length || bets.some((amount) => !Number.isSafeInteger(amount) || amount < 0 || amount % BET_STEP !== 0)) {
      throw new IllegalMoveError(`Mỗi ô đặt bội số của ${BET_STEP}`)
    }
    const total = totalBet(bets)
    if (total > bauCuaLimit(state.bank[player]!)) throw new IllegalMoveError('Bạn không đủ số dư')
    return {
      ...state,
      bets: state.bets.map((old, seat) => (seat !== player ? old : total > 0 ? [...bets] : null)),
      done: state.done.map((old, seat) => (seat === player ? done : old)),
    }
  },

  tickMs: ({ phase }) => (phase === 'bet' ? 'turn' : phase === 'shake' ? BAUCUA_SHAKE_MS : null),
  /** Hết giờ đặt thì xóc, xóc xong thì mở bát. */
  tick: (state, random): BauCuaState =>
    state.phase === 'bet' ? { ...state, phase: 'shake' }
      : { ...state, phase: 'over', dice: Array.from({ length: BAUCUA_DICE }, () => random(BAUCUA_FACES.length)) },
  nextMs: BAUCUA_NEXT_MS,

  viewFor: (state, player): BauCuaView => ({ ...state, you: player, scores: state.phase === 'over' ? scoresOf(state) : null }),
  isOver: (state) => state.phase === 'over',
  scores: scoresOf,
  carry: (state) => ({ lead: state.dealer }),
} satisfies Game<BauCuaState, BauCuaMove, BauCuaView>
