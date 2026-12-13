<!-- 페이지 제목 묶음. Figma: Page heading · notebook (작은 위치 표시 → 손글씨 제목 → 설명) -->
<script setup>
defineProps({
  eyebrow: { type: String, default: 'OVENOTE · 나만의 베이킹 노트' },
  title: { type: String, required: true },
  lead: { type: String, default: '' },
})
</script>

<template>
  <header class="heading">
    <p class="heading__eyebrow">{{ eyebrow }}</p>
    <h1 class="heading__title">{{ title }}</h1>
    <p v-if="lead" class="heading__lead">{{ lead }}</p>
  </header>
</template>

<style scoped>
.heading {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.heading__eyebrow {
  margin: 0;
  font-size: var(--text-small);
  line-height: 1.45;
  white-space: pre-wrap;
}

.heading__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 44px;
  line-height: 1.25;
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
}
</style>
