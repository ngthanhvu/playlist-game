<script setup lang="ts">
import { AVATARS } from '@game/shared'

/** Nút hình nhân vật đang chọn; bấm vào thì mở bảng để đổi. */
const avatar = defineModel<number>({ required: true })
const dialog = useTemplateRef('dialog')
/** Bấm chuột hay chạm thì chọn xong luôn; dùng phím mũi tên thì còn đang lựa. */
const picked = (event: MouseEvent) => event.detail > 0 && dialog.value?.close()
</script>

<template>
  <div class="picker">
    <button type="button" class="open" :aria-label="`Đổi nhân vật, đang chọn ${AVATARS[avatar]}`" @click="dialog?.showModal()">
      <AvatarFace :avatar="avatar" aria-hidden="true" /><span>Đổi</span>
    </button>
    <dialog ref="dialog" class="sheet" aria-label="Chọn nhân vật" @click="$event.target === dialog && dialog?.close()">
      <fieldset>
        <legend>Chọn nhân vật</legend>
        <label v-for="(name, i) in AVATARS" :key="name" :title="name">
          <input v-model="avatar" type="radio" name="avatar" :value="i" :aria-label="name" @click="picked" />
          <AvatarFace :avatar="i" aria-hidden="true" />
        </label>
        <button type="button" class="btn small" @click="dialog?.close()">Xong</button>
      </fieldset>
    </dialog>
  </div>
</template>

<style scoped>
.open { --avatar: 54px; position: relative; display: block; padding: 0; border: 0; border-radius: 50%; background: none; transition: transform 0.18s cubic-bezier(0.3, 1.8, 0.5, 1); }
.open:hover { transform: scale(1.06) rotate(-4deg); }
.open span { position: absolute; bottom: -5px; left: 50%; padding: 0 8px; border-radius: 99px; background: var(--gold); font-size: 12px; font-weight: 800; line-height: 18px; translate: -50% 0; }
dialog { width: min(100% - 24px, 400px); max-height: calc(100dvh - 16px); margin: auto; padding: 0; border: 0; overflow: auto; }
dialog::backdrop { background: rgb(15 13 45 / 70%); }
dialog[open] { animation: rise 0.35s cubic-bezier(0.25, 1.5, 0.5, 1); }
@keyframes rise { from { transform: translateY(40px) scale(0.92); opacity: 0; } }
fieldset { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 0; padding: 18px; border: 0; }
legend { float: left; grid-column: 1 / -1; padding: 0; font: 400 22px/1.3 var(--display); color: var(--red); }
label { position: relative; display: grid; place-items: center; cursor: pointer; }
input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
label .avatar { --avatar: min(100%, 72px); height: auto; aspect-ratio: 1; }
input:checked + .avatar { outline: 4px solid var(--gold); outline-offset: 1px; }
input:focus-visible + .avatar { outline: 4px solid var(--ink); outline-offset: 1px; }
.btn { grid-column: 1 / -1; }
@media (max-height: 500px) {
  dialog { width: min(100% - 24px, 520px); }
  fieldset { grid-template-columns: repeat(6, 1fr); }
}
</style>
