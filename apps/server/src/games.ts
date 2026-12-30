import { z } from 'zod'
import { BAUCUA_FACES, BET_MIN, CANGUA_HORSES, CARO_CELLS, OAQ_CELLS, UNO_DECK_SIZE, baiCao, bauCua, caNgua, canStandXiDach, caro, coTuong, lieng, loto, oAnQuan, poker, tienLen, uno, xiDach, type BotLevel, type Game, type RandomInt } from '@game/core'
import { baiCaoBot, bauCuaBot, caNguaBot, caroBot, coTuongBot, liengBot, lotoBot, oAnQuanBot, pokerBot, tienLenBot, unoBot, xiDachBot } from '@game/bots'
import type { GameId, GameMoves, GameViews } from '@game/shared'

export interface GameEntry<State = any, Move = any, View = any> {
  rules: Game<State, Move, View>
  /** Kiểm tra dạng dữ liệu của nước đi; luật do `rules.applyMove` kiểm tra. */
  move: z.ZodType<Move>
  bot(view: View, random: RandomInt, level?: BotLevel, style?: number): Move
  /** Nước đi an toàn khi người chơi hết giờ. */
  timeout(view: View, random: RandomInt, level?: BotLevel, style?: number): Move
}

/** Nước cược của Poker, Bài cào và Liêng. */
const betMove = z.discriminatedUnion('type', [
  z.object({ type: z.literal('fold') }),
  z.object({ type: z.literal('check') }),
  z.object({ type: z.literal('call') }),
  z.object({ type: z.literal('raise'), to: z.number().int().positive() }),
])
const card = z.number().int().min(0).max(51)

export const games: { [K in GameId]: GameEntry<any, GameMoves[K], GameViews[K]> } = {
  tienlen: {
    rules: tienLen,
    move: z.discriminatedUnion('type', [
      z.object({ type: z.literal('play'), cards: z.array(card).min(1).max(13) }),
      z.object({ type: z.literal('pass') }),
    ]),
    bot: tienLenBot,
    timeout: (view) => (view.table ? { type: 'pass' } : tienLenBot(view)),
  },
  uno: {
    rules: uno,
    move: z.discriminatedUnion('type', [
      z.object({
        type: z.literal('play'),
        card: z.number().int().min(0).max(UNO_DECK_SIZE - 1),
        color: z.literal([0, 1, 2, 3]).optional(),
        uno: z.boolean().optional(),
      }),
      ...(['draw', 'pass', 'challenge', 'uno', 'catch'] as const).map((type) => z.object({ type: z.literal(type) })),
    ]) as z.ZodType<GameMoves['uno']>,
    bot: unoBot,
    timeout: (view) => ({ type: view.drawn === null ? 'draw' : 'pass' }),
  },
  xidach: {
    rules: xiDach,
    move: z.discriminatedUnion('type', [
      z.object({ type: z.literal('bet'), amount: z.number().int() }),
      z.object({ type: z.literal('draw') }),
      z.object({ type: z.literal('stand') }),
      z.object({ type: z.literal('check'), seat: z.number().int().min(0) }),
    ]),
    bot: xiDachBot,
    timeout: (view) =>
      view.phase === 'bet' ? { type: 'bet', amount: BET_MIN }
        : { type: canStandXiDach(view.hand, view.you === view.dealer) ? 'stand' : 'draw' },
  },
  baicao: {
    rules: baiCao,
    move: betMove,
    bot: baiCaoBot,
    timeout: (view) => ({ type: view.toCall === 0 ? 'check' : 'fold' }),
  },
  lieng: {
    rules: lieng,
    move: betMove,
    bot: liengBot,
    timeout: (view) => ({ type: view.toCall === 0 ? 'check' : 'fold' }),
  },
  baucua: {
    rules: bauCua,
    move: z.object({ type: z.literal('bet'), bets: z.array(z.number().int().nonnegative()).length(BAUCUA_FACES.length), done: z.boolean() }),
    bot: bauCuaBot,
    // Đặt tới đâu tính tới đó, chưa đặt thì nghỉ ván này.
    timeout: (view) => ({ type: 'bet', bets: view.bets[view.you] ?? BAUCUA_FACES.map(() => 0), done: true }),
  },
  loto: {
    rules: loto,
    move: z.object({ type: z.literal('kinh') }),
    bot: lotoBot,
    timeout: lotoBot,
  },
  poker: {
    rules: poker,
    move: betMove,
    bot: pokerBot,
    timeout: (view) => ({ type: view.toCall === 0 ? 'check' : 'fold' }),
  },
  cangua: {
    rules: caNgua,
    move: z.discriminatedUnion('type', [
      z.strictObject({ type: z.literal('roll') }),
      z.strictObject({ type: z.literal('move'), horse: z.number().int().min(0).max(CANGUA_HORSES - 1) }),
    ]),
    bot: caNguaBot,
    timeout: caNguaBot,
  },
  cotuong: {
    rules: coTuong,
    move: z.discriminatedUnion('type', [
      z.object({ type: z.literal('step'), from: z.number().int().min(0).max(89), to: z.number().int().min(0).max(89) }),
      z.object({ type: z.literal('resign') }),
    ]),
    bot: coTuongBot,
    timeout: coTuongBot,
  },
  caro: {
    rules: caro,
    move: z.object({ type: z.literal('place'), cell: z.number().int().min(0).max(CARO_CELLS - 1) }),
    bot: caroBot,
    timeout: caroBot,
  },
  oanquan: {
    rules: oAnQuan,
    move: z.object({ type: z.literal('sow'), cell: z.number().int().min(0).max(OAQ_CELLS - 1), dir: z.literal([1, -1]) }),
    bot: oAnQuanBot,
    timeout: oAnQuanBot,
  },
}
