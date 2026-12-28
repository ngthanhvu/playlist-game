<script setup lang="ts">
import { AVATARS } from '@game/shared'

const avatar = defineModel<number>({ required: true })
</script>

<template>
  <fieldset>
    <legend>Nhân vật</legend>
    <label v-for="(name, i) in AVATARS" :key="name" :title="name">
      <input v-model="avatar" type="radio" name="avatar" :value="i" :aria-label="name" />
      <AvatarFace :avatar="i" aria-hidden="true" />
    </label>
  </fieldset>
</template>

<style scoped>
fieldset { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; width: 100%; margin: 0; padding: 0; border: 0; }
legend { margin-bottom: 6px; padding: 0; font-weight: 600; }
label { position: relative; display: grid; place-items: center; cursor: pointer; }
input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.avatar { --avatar: min(100%, 54px); height: auto; aspect-ratio: 1; outline: 0 solid var(--ink); transition: outline-width 0.1s; }
input:checked + .avatar { outline: 4px solid var(--gold); outline-offset: 1px; animation: hop 0.35s cubic-bezier(0.3, 1.8, 0.5, 1); }
@keyframes hop { 40% { transform: translateY(-8px) rotate(-8deg); } }
input:focus-visible + .avatar { outline: 4px solid var(--ink); outline-offset: 1px; }
</style>
