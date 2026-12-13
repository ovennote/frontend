<!-- 노트 카드. Figma: 나의 베이킹 프로필 / 몽실이의 작은 팁 등 (밝은 배경 + 테두리, 손글씨 제목) -->
<script setup>
defineProps({
  title: { type: String, required: true },
  // 폼 카드면 'form'으로 바꿔 submit을 받는다
  tag: { type: String, default: 'section' },
})
</script>

<template>
  <component :is="tag" class="note-card">
    <h2 class="note-card__title">{{ title }}</h2>
    <slot />
  </component>
</template>

<style scoped>
.note-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-16);
  min-width: 0;
  padding: var(--space-24);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.note-card__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 26px;
  line-height: 1.25;
}
</style>
