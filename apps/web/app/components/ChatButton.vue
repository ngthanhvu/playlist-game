<script setup lang="ts">
/** Nút mở khung chat, có số câu chưa đọc. Slot là chữ đi kèm, nếu có chỗ. */
const { open, unread } = useChat()
</script>

<template>
  <button class="chat-button" :aria-expanded="open" :aria-label="unread ? `Trò chuyện, ${unread} câu mới` : 'Trò chuyện'" @click="open = !open">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c5.500 0 10 3.600 10 8.100s-4.500 8.100-10 8.100q-1.600 0-3-.3L4 21.500l.9-4.300C3 15.700 2 13.500 2 11.100 2 6.600 6.500 3 12 3Z" /><g><circle cx="7.500" cy="11.200" r="1.400" /><circle cx="12" cy="11.200" r="1.400" /><circle cx="16.500" cy="11.200" r="1.400" /></g></svg>
    <slot />
    <span v-if="unread" :key="unread" class="unread">{{ unread > 9 ? '9+' : unread }}</span>
  </button>
</template>

<style scoped>
.chat-button { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-width: 40px; height: 36px; padding: 0 8px; border: 0; border-radius: 12px; background: var(--night); color: #fff; font-weight: 600; box-shadow: 0 0 0 2px rgb(255 255 255 / 16%); }
/* Chỗ chạm rộng hơn hình vẽ. */
.chat-button::after { content: ''; position: absolute; inset: -6px; }
.chat-button:hover, .chat-button[aria-expanded='true'] { box-shadow: 0 0 0 2px var(--gold); }
svg { width: 24px; fill: var(--gold); }
g { fill: var(--ink); }
.unread { position: absolute; top: -7px; right: -7px; min-width: 20px; padding: 0 5px; border-radius: 99px; background: var(--red); color: #fff; font-size: 13px; font-weight: 800; line-height: 20px; text-align: center; animation: pop 0.35s cubic-bezier(0.3, 1.8, 0.5, 1); }
@keyframes pop { from { transform: scale(0); } }
</style>
