<script setup>
// Figma: OVENOTE / Pill button / Butter
import arrowRight from '@/assets/icons/arrow-right.svg'

defineProps({
  type: { type: String, default: 'button' },
  arrow: { type: Boolean, default: true },
  loading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
})
</script>

<template>
  <button class="pill" :type="type" :disabled="disabled || loading" :aria-busy="loading">
    <span class="pill__label"><slot /></span>
    <img v-if="arrow" class="pill__icon" :src="arrowRight" alt="" width="24" height="24" />
  </button>
</template>

<style scoped>
.pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  height: 52px;
  padding: 0 28px;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--color-butter);
  cursor: pointer;
  transition: filter 0.15s;
}

.pill:hover:not(:disabled) {
  filter: brightness(0.97);
}

.pill:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.pill:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.pill__label {
  font-size: 16px;
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
}

/* Figma: 20px 아이콘 자리에 24px 화살표 */
.pill__icon {
  width: 20px;
  height: 20px;
}
</style>
