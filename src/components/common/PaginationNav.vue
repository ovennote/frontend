<!-- 페이지 번호 줄: ‹ 1 … 5 6 7 … 20 › (OVENOTE-183) -->
<script setup>
import { computed } from 'vue'

import LineIcon from '@/components/common/LineIcon.vue'
import { pageWindow } from '@/utils/paging'

const props = defineProps({
  page: { type: Number, required: true },
  count: { type: Number, required: true },
  label: { type: String, default: '페이지 이동' },
})
const emit = defineEmits(['change'])

const items = computed(() => pageWindow(props.page, props.count))

function go(target) {
  if (target < 1 || target > props.count || target === props.page) return
  emit('change', target)
}
</script>

<template>
  <nav v-if="count > 1" class="pager" :aria-label="label">
    <button class="pager__step" type="button" :disabled="page <= 1" aria-label="이전 페이지" @click="go(page - 1)">
      <LineIcon name="chevron-left" :size="20" />
    </button>
    <ol class="pager__list">
      <li v-for="(item, i) in items" :key="`${item}-${i}`">
        <span v-if="item === '…'" class="pager__gap" aria-hidden="true">…</span>
        <button
          v-else
          class="pager__num"
          :class="{ 'pager__num--on': item === page }"
          type="button"
          :aria-current="item === page ? 'page' : undefined"
          :aria-label="`${item}페이지`"
          @click="go(item)"
        >
          {{ item }}
        </button>
      </li>
    </ol>
    <button class="pager__step" type="button" :disabled="page >= count" aria-label="다음 페이지" @click="go(page + 1)">
      <LineIcon name="chevron-right" :size="20" />
    </button>
  </nav>
</template>

<style scoped>
.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.pager__list {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pager__step,
.pager__num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--touch-min);
  height: var(--touch-min);
  padding: 0 6px;
  border: 1px solid transparent;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-label);
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color var(--dur-fast) var(--ease-out),
    border-color var(--dur-fast) var(--ease-out),
    transform var(--dur-fast) var(--ease-out);
}

.pager__step {
  border-color: var(--color-line);
  background: var(--color-surface);
}

.pager__num:hover,
.pager__step:hover:not(:disabled) {
  border-color: var(--color-line);
  background: var(--color-surface);
}

.pager__num:active,
.pager__step:active:not(:disabled) {
  transform: scale(0.94);
}

.pager__num--on,
.pager__num--on:hover {
  border-color: var(--color-ink);
  background: var(--color-butter);
}

.pager__step:disabled {
  color: var(--color-muted);
  opacity: 0.5;
  cursor: default;
}

.pager__step:focus-visible,
.pager__num:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.pager__gap {
  display: inline-flex;
  justify-content: center;
  min-width: 24px;
  color: var(--color-muted);
}

@media (max-width: 767px) {
  .pager {
    gap: 4px;
  }

  .pager__list {
    gap: 0;
  }

  .pager__step,
  .pager__num {
    min-width: 40px;
    height: 40px;
  }
}
</style>
