<!-- 한 페이지에 몇 개씩 볼지 (30·60·90). 탐색 목록 머리에 둔다 (OVENOTE-183) -->
<script setup>
import { PAGE_SIZES } from '@/utils/paging'

defineProps({
  size: { type: Number, required: true },
})
defineEmits(['change'])
</script>

<template>
  <div class="sizes" role="group" aria-label="한 페이지에 볼 개수">
    <button
      v-for="option in PAGE_SIZES"
      :key="option"
      type="button"
      class="sizes__option"
      :class="{ 'sizes__option--on': option === size }"
      :aria-pressed="option === size"
      @click="option !== size && $emit('change', option)"
    >
      {{ option }}개씩
    </button>
  </div>
</template>

<style scoped>
.sizes {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
}

.sizes__option {
  min-height: 32px;
  padding: 4px 12px;
  border: 0;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--color-muted);
  font: inherit;
  font-size: var(--text-label);
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color var(--dur-fast) var(--ease-out),
    color var(--dur-fast) var(--ease-out);
}

.sizes__option:hover {
  color: var(--color-ink);
}

.sizes__option--on {
  background: var(--color-butter);
  color: var(--color-ink);
}

.sizes__option:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}
</style>
