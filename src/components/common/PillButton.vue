<script setup>
// Figma: OVENOTE / Pill button / Butter (기본), Action / 로그아웃 같은 보조 버튼은 variant="surface"
import arrowRight from '@/assets/icons/arrow-right.svg'

defineProps({
  type: { type: String, default: 'button' },
  // butter: 주요 동작(노란 배경) / surface: 보조 동작(밝은 배경 + 테두리)
  variant: { type: String, default: 'butter', validator: (v) => ['butter', 'surface'].includes(v) },
  arrow: { type: Boolean, default: true },
  loading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
})
</script>

<template>
  <button class="pill" :class="`pill--${variant}`" :type="type" :disabled="disabled || loading" :aria-busy="loading">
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
  transition:
    filter var(--dur-fast),
    transform var(--dur-fast) var(--ease-out),
    box-shadow var(--dur-base) var(--ease-out);
}

.pill--surface {
  border: 1px solid var(--color-line);
  background: var(--color-surface);
}

.pill:hover:not(:disabled) {
  filter: brightness(0.97);
  transform: translateY(-1px);
  box-shadow: 0 6px 14px -8px rgba(66, 41, 25, 0.4);
}

/* 누르는 순간 살짝 눌린다 (OVENOTE-181) */
.pill:active:not(:disabled) {
  transform: translateY(0) scale(0.97);
  box-shadow: none;
}

.pill:hover:not(:disabled) .pill__icon {
  transform: translateX(3px);
}

/* 처리 중이면 글자가 숨 쉬듯 깜빡인다 */
.pill[aria-busy='true'] .pill__label {
  animation: pill-busy 1.1s var(--ease-in-out) infinite;
}

@keyframes pill-busy {
  50% {
    opacity: 0.45;
  }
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
  transition: transform var(--dur-base) var(--ease-out);
}
</style>
