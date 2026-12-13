<!-- Figma: OVENOTE / Tag — 작은 둥근 꼬리표. 필터처럼 누르는 용도면 as="button" + pressed -->
<script setup>
defineProps({
  as: { type: String, default: 'span', validator: (v) => ['span', 'button'].includes(v) },
  // peach: 기본 / sage: 진행·완료 상태 / butter: 강조
  tone: { type: String, default: 'peach', validator: (v) => ['peach', 'sage', 'butter'].includes(v) },
  pressed: { type: Boolean, default: false },
})
</script>

<template>
  <button v-if="as === 'button'" type="button" class="tag tag--button" :class="{ 'tag--pressed': pressed }" :aria-pressed="pressed">
    <slot />
  </button>
  <span v-else class="tag" :class="`tag--${tone}`"><slot /></span>
</template>

<style scoped>
.tag {
  display: inline-flex;
  align-items: center;
  min-height: 34px;
  padding: 6px 12px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-peach);
  font-size: var(--text-label);
  font-weight: 700;
  line-height: 1.45;
  white-space: nowrap;
}

.tag--sage {
  background: var(--color-sage);
}

.tag--butter {
  background: var(--color-butter);
}

.tag--button {
  min-height: var(--touch-min);
  padding: 0 16px;
  background: var(--color-surface);
  color: var(--color-ink);
  cursor: pointer;
}

.tag--pressed {
  border-color: var(--color-primary);
  background: var(--color-butter);
}

.tag--button:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
</style>
