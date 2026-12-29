import type { InjectionKey, Ref } from 'vue'
import type { Pings } from '@game/shared'

/** Số ms đi và về giữa từng người trong phòng với server, theo `id` thành viên. */
export const pingsKey: InjectionKey<Ref<Pings>> = Symbol('pings')
export const usePings = () => inject(pingsKey)!

/** Số cột sóng từ 1 tới 4. */
export const pingLevel = (ms: number) => (ms < 100 ? 4 : ms < 200 ? 3 : ms < 400 ? 2 : 1)
