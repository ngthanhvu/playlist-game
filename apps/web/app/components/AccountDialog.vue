<script setup lang="ts">
const emit = defineEmits<{ done: [] }>()
const dialog = useTemplateRef('dialog')
defineExpose({ open: () => dialog.value?.showModal() })
function done() {
  dialog.value?.close()
  emit('done')
}
</script>

<template>
  <dialog ref="dialog" class="sheet" aria-labelledby="account-title" @click="$event.target === dialog && dialog?.close()">
    <div>
      <h2 id="account-title">Tài khoản</h2>
      <button class="close" aria-label="Đóng" @click="dialog?.close()">×</button>
      <AccountForm @done="done" />
    </div>
  </dialog>
</template>

<style scoped>
dialog { width: min(100% - 24px, 400px); max-height: calc(100dvh - 24px); margin: auto; padding: 0; border: 0; overflow: auto; }
dialog::backdrop { background: rgb(15 13 45 / 70%); }
dialog[open] { animation: rise 0.35s cubic-bezier(0.25, 1.5, 0.5, 1); }
@keyframes rise { from { transform: translateY(40px) scale(0.92); opacity: 0; } }
@media (max-height: 500px) {
  dialog { width: min(100% - 24px, 600px); max-height: calc(100dvh - 12px); }
  dialog div { gap: 8px; padding: 12px 16px; }
  dialog .close { top: 4px; }
}
div { position: relative; display: grid; gap: 14px; padding: 20px 20px 24px; }
h2 { font: 400 24px/1.3 var(--display); color: var(--red); }
.close { position: absolute; top: 12px; right: 12px; width: 44px; height: 44px; border: 0; border-radius: 12px; background: #ece7fb; font-size: 26px; line-height: 1; }
</style>
