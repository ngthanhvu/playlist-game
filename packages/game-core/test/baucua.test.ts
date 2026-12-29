import { expect, it } from 'vitest'
import { BAUCUA_SHAKE_MS, bauCua, bauCuaWin, type BauCuaState } from '../src'
import { seeded } from './seeded'

const random = seeded(5)
/** Ba viên ra đúng các mặt cho trước. */
const rolls = (...dice: number[]) => () => dice.shift()!
const start = (players = 3, bank?: number[]): BauCuaState => ({ ...bauCua.setup({ players, bank }, random), dealer: 0 })
const bet = (state: BauCuaState, seat: number, ...bets: number[]) => bauCua.applyMove(state, seat, { type: 'bet', bets, done: true })

it('một viên ăn một, hai viên ăn hai, ba viên ăn ba, trượt thì mất', () => {
  const cua = [0, 0, 0, 0, 20, 0]
  expect(bauCuaWin(cua, [4, 0, 1])).toBe(20)
  expect(bauCuaWin(cua, [4, 4, 1])).toBe(40)
  expect(bauCuaWin(cua, [4, 4, 4])).toBe(60)
  expect(bauCuaWin(cua, [0, 1, 1])).toBe(-20)
  expect(bauCuaWin([10, 10, 0, 0, 20, 0], [0, 4, 5])).toBe(10 - 10 + 20)
})

it('hết giờ đặt thì bát tự xóc rồi tự mở, ăn thua với từng người', () => {
  let state = start()
  expect(bauCua.activePlayers(state)).toEqual([1, 2])
  state = bet(state, 1, 50, 0, 0, 0, 0, 0)
  state = bet(state, 2, 0, 0, 0, 10, 0, 20)
  expect(bauCua.activePlayers(state)).toEqual([])
  expect(bauCua.tickMs(state)).toBe('turn') // đủ người đặt vẫn chờ hết giờ
  state = bauCua.tick(state, random)
  expect(bauCua.tickMs(state)).toBe(BAUCUA_SHAKE_MS)
  expect(bauCua.viewFor(state, 1)).toMatchObject({ dice: null, scores: null })
  expect(() => bet(state, 1, 10, 0, 0, 0, 0, 0)).toThrow('Đang xóc')
  state = bauCua.tick(state, rolls(0, 0, 3))
  expect(bauCua.isOver(state)).toBe(true)
  expect(bauCua.scores(state)).toEqual([-90, 100, -10])
})

it('đặt thêm nhiều cửa tới hết phần tròn chục, trúng ba lần vẫn cân điểm', () => {
  const state = start(2, [20000, 5007])
  const bets = [0, 2000, 0, 0, 1000, 2000]
  expect(bauCua.legalMoves(state, 1)).toContainEqual({ type: 'bet', bets: [5000, 0, 0, 0, 0, 0], done: true })
  const first = bauCua.applyMove(state, 1, { type: 'bet', bets: [0, 200, 0, 0, 0, 0], done: false })
  const all = bet(first, 1, ...bets)
  expect(first.bets[1]![1]).toBe(200)
  expect(bauCua.viewFor(all, 0).bets[1]).toEqual(bets)
  expect(() => bet(first, 1, 10, 2000, 0, 0, 1000, 2000)).toThrow('không đủ')
  const over = bauCua.tick(bauCua.tick(all, random), rolls(1, 1, 1))
  expect(bauCua.scores(over)).toEqual([-3000, 3000])
})

it('chặn cược sai', () => {
  const state = start(3, [1000, 30, 1000])
  expect(() => bet(state, 0, 10, 0, 0, 0, 0, 0)).toThrow('Nhà cái')
  expect(() => bet(state, 2, 600, 410, 0, 0, 0, 0)).toThrow('không đủ')
  expect(() => bet(state, 2, 20, -10, 0, 0, 0, 0)).toThrow('bội số')
  expect(() => bet(state, 2, 15, 0, 0, 0, 0, 0)).toThrow('bội số')
  expect(() => bet(state, 2, 10)).toThrow('bội số')
  expect(() => bet(state, 1, 20, 20, 0, 0, 0, 0)).toThrow('không đủ')
  expect(() => bet(bet(state, 1, 10, 0, 0, 0, 0, 0), 1, 10, 0, 0, 0, 0, 0)).toThrow('đã chốt')
})

it('không đặt thì nghỉ ván đó, không được mất gì', () => {
  let state = bet(start(), 2, 10, 0, 0, 0, 0, 0)
  state = bet(state, 1, 0, 0, 0, 0, 0, 0)
  expect(state.bets[1]).toBeNull()
  state = bauCua.tick(bauCua.tick(state, random), rolls(0, 1, 1))
  expect(bauCua.scores(state)).toEqual([-10, 0, 10])
})

it('chưa chốt thì đặt thêm, rút lại được và cả bàn thấy ngay', () => {
  const put = (state: BauCuaState, ...bets: number[]) => bauCua.applyMove(state, 1, { type: 'bet', bets, done: false })
  let state = put(start(), 10, 0, 0, 0, 0, 0)
  state = put(state, 10, 0, 0, 0, 50, 0)
  expect(bauCua.viewFor(state, 2).bets[1]).toEqual([10, 0, 0, 0, 50, 0])
  expect(bauCua.activePlayers(state)).toEqual([1, 2])
  state = put(state, 60, 0, 0, 0, 50, 0)
  expect(state.bets[1]).toEqual([60, 0, 0, 0, 50, 0])
  expect(() => put(state, 960, 0, 0, 0, 50, 0)).toThrow('không đủ')
  expect(put(state, 0, 0, 0, 0, 0, 0).bets[1]).toBeNull()
})

it('ván ngẫu nhiên: luôn xong, tổng bằng 0, sáu mặt ra đều', () => {
  const count = Array<number>(6).fill(0)
  for (let i = 0; i < 2000; i++) {
    let state = bauCua.setup({ players: 2 + (i % 9) }, random)
    while (bauCua.activePlayers(state).length > 0) {
      const active = bauCua.activePlayers(state)
      const player = active[random(active.length)]!
      const moves = bauCua.legalMoves(state, player)
      state = bauCua.applyMove(state, player, moves[random(moves.length)]!)
    }
    state = bauCua.tick(bauCua.tick(state, random), random)
    expect(bauCua.scores(state).reduce((a, b) => a + b, 0)).toBe(0)
    state.dice!.forEach((die) => count[die]!++)
  }
  for (const n of count) expect(Math.abs(n - 1000)).toBeLessThan(130)
})
