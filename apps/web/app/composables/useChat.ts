import type { InjectionKey, Ref } from 'vue'

/** Phần của khung chat mà bàn chơi, phòng chờ và bảng kết quả cần tới. */
export interface Chat {
  open: Ref<boolean>
  unread: Ref<number>
  /** Mở bảng chọn đồ để ném vào một người; bảng hiện cạnh `at`. */
  aim(member: { id: number; name: string }, at: EventTarget | null): void
}
export const chatKey: InjectionKey<Chat> = Symbol('chat')
export const useChat = () => inject(chatKey)!
