<!-- 페이지 제목 묶음. Figma: Page heading · notebook (작은 위치 표시 → 손글씨 제목 → 설명)
     crumbs를 주면 위치 표시가 링크가 되고, 모바일에서는 Figma 'Back'처럼 "← 이전 화면"으로 바뀐다 -->
<script setup>
import { computed } from 'vue'

import LineIcon from '@/components/common/LineIcon.vue'
import { backCrumb } from '@/utils/nav'

const props = defineProps({
  // 작은 위치 표시. 비워 두면 안 보인다 (OVENOTE-174: 기본 문구 'OVENOTE · 나만의 베이킹 노트' 제거)
  eyebrow: { type: String, default: '' },
  // [{ label, to? }] — 마지막 항목이 현재 화면
  crumbs: { type: Array, default: null },
  title: { type: String, required: true },
  lead: { type: String, default: '' },
})

const back = computed(() => (props.crumbs ? backCrumb(props.crumbs) : null))
</script>

<template>
  <header class="heading" :class="{ 'heading--has-back': back }">
    <template v-if="crumbs">
      <nav class="heading__crumbs" aria-label="현재 위치">
        <ol>
          <li v-for="(crumb, i) in crumbs" :key="i">
            <RouterLink v-if="crumb.to" :to="crumb.to">{{ crumb.label }}</RouterLink>
            <span v-else :aria-current="i === crumbs.length - 1 ? 'page' : undefined">{{ crumb.label }}</span>
          </li>
        </ol>
      </nav>
      <RouterLink v-if="back" class="heading__back" :to="back.to">
        <LineIcon name="arrow-left" :size="18" />
        {{ back.label }}
      </RouterLink>
    </template>
    <p v-else-if="eyebrow" class="heading__eyebrow">{{ eyebrow }}</p>
    <h1 class="heading__title">{{ title }}</h1>
    <p v-if="lead" class="heading__lead">{{ lead }}</p>
  </header>
</template>

<style scoped>
.heading {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.heading__eyebrow {
  margin: 0;
  font-size: var(--text-small);
  line-height: 1.45;
  white-space: pre-wrap;
}

.heading__crumbs ol {
  display: flex;
  flex-wrap: wrap;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--text-small);
  line-height: 1.45;
}

.heading__crumbs li + li::before {
  content: '›';
  margin: 0 8px;
}

.heading__crumbs a {
  text-decoration: none;
}

.heading__crumbs a:hover {
  text-decoration: underline;
}

.heading__back {
  display: none;
  align-items: center;
  gap: 4px;
  min-height: var(--touch-min);
  margin: -12px 0 -8px;
  font-size: var(--text-label);
  font-weight: 500;
  text-decoration: none;
}

.heading a:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
  border-radius: 4px;
}

.heading__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 44px;
  line-height: 1.25;
  word-break: keep-all; /* 한글 제목이 글자 중간에서 줄바꿈되지 않게 ("변|화") */
  overflow-wrap: anywhere;
}

.heading__lead {
  margin: 0;
  font-size: 16px;
  line-height: var(--leading-body);
}

@media (max-width: 767px) {
  .heading__title {
    font-size: 32px;
  }

  .heading__lead {
    font-size: 14px;
  }

  /* 모바일: 위치 표시 대신 "← 이전" (이전 화면이 없으면 위치 표시 유지) */
  .heading__back {
    display: inline-flex;
  }

  .heading--has-back .heading__crumbs {
    display: none;
  }
}
</style>
