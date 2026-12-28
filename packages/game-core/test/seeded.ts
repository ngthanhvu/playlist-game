import type { RandomInt } from '../src'

/** Bộ sinh số lặp lại được (mulberry32), chỉ dùng trong test. */
export function seeded(seed: number): RandomInt {
  let a = seed
  return (max) => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * max)
  }
}
