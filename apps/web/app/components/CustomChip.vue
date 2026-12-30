<script setup lang="ts">
import { BET_MIN, BET_STEP } from '@game/core'

const props = defineProps<{ limit: number; unit: string; selectOnly?: boolean; selected?: number }>()
const emit = defineEmits<{ choose: [value: number] }>()
const dialog = useTemplateRef('dialog')
const input = useTemplateRef('amount')
const max = computed(() => Math.floor(props.limit / BET_STEP) * BET_STEP)
const value = ref<number | ''>('')
const valid = computed(() => typeof value.value === 'number' && value.value >= BET_MIN && value.value <= max.value && value.value % BET_STEP === 0)
function open() {
  value.value = props.selected ?? ''
  dialog.value?.showModal()
  input.value?.focus()
  input.value?.select()
}
function confirm() {
  if (!valid.value || typeof value.value !== 'number') return
  dialog.value?.close()
  emit('choose', value.value)
}
</script>

<template>
  <button class="custom" aria-label="Nhập mức cược" aria-haspopup="dialog" :disabled="max < BET_MIN" :class="{ chosen: selected }" @click="open">
    {{ selected ?? 'Nhập' }}
  </button>
  <Teleport to="body">
    <dialog ref="dialog" class="custom-dialog" aria-label="Nhập mức cược" @keydown.stop>
      <form @submit.prevent="confirm">
        <label>{{ selectOnly ? 'Mệnh giá phỉnh' : 'Mức cược' }} ({{ unit }})
          <input ref="amount" v-model.number="value" type="number" inputmode="numeric" required :min="BET_MIN" :max="max" :step="BET_STEP"
            :placeholder="`${BET_MIN} – ${max}`" aria-label="Số tiền cược" />
        </label>
        <p>Từ {{ BET_MIN }} đến {{ max }} {{ unit }}, bội số của {{ BET_STEP }}.</p>
        <p v-if="selectOnly">Chọn phỉnh rồi chạm vào ô muốn đặt.</p>
        <div>
          <button type="button" class="btn plain" @click="dialog?.close()">Thôi</button>
          <button class="btn" :disabled="!valid">{{ selectOnly ? 'Chọn phỉnh' : 'Đặt cược' }}</button>
        </div>
      </form>
    </dialog>
  </Teleport>
</template>

<style scoped>
.custom { min-width: 52px; padding: 0 8px; min-height: 38px; border-radius: 16px; border: 1px solid var(--gold); background: var(--night); color: var(--gold); font-size: 14px; font-weight: 700; }
.custom.chosen { background: var(--gold); color: var(--ink); }
.custom:disabled { opacity: .5; }
.custom-dialog { width: min(340px, 94vw); max-height: 92dvh; margin: auto; padding: 20px; border: 0; border-radius: 20px; background: var(--paper); color: var(--ink); }
.custom-dialog::backdrop { background: #08092399; }
label { font-weight: 800; }
input { display: block; width: 100%; margin: 10px 0; padding: 10px; border-radius: 10px; border: 2px solid var(--gold); font-size: 20px; }
p { font-size: 14px; }
form div { display: flex; gap: 10px; margin-top: 14px; }
form button { flex: 1; padding: 0 6px; font-size: 15px; }
</style>
