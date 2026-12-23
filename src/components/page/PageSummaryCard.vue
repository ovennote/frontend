<!-- 베이킹 페이지 카드 (API PageSummary). 나의 연구실·남의 프로필 목록에서 같이 쓴다.
     Figma: v2 · lab / 나의 연구실 'Cards' (341 폭) -->
<script setup>
import TagPill from '@/components/common/TagPill.vue'
import { successBadge } from '@/utils/badge'
import { formatDate, statusLabel } from '@/utils/bakingPage'

defineProps({
  item: { type: Object, required: true },
})
</script>

<template>
  <RouterLink class="card" :to="{ name: 'page-detail', params: { pageId: item.pageId } }">
    <div class="card__photo">
      <img v-if="item.coverImageUrl" :src="item.coverImageUrl" alt="" />
      <span v-else class="card__menu-mark" aria-hidden="true">{{ item.menu.name }}</span>
      <div class="card__tags">
        <TagPill :tone="item.status === 'done' ? 'butter' : 'sage'">{{ statusLabel(item.status) }}</TagPill>
        <TagPill v-if="successBadge(item)" :tone="successBadge(item).tone">{{ successBadge(item).label }}</TagPill>
      </div>
    </div>
    <div class="card__body">
      <h3 class="card__title">{{ item.title }}</h3>
      <p class="card__meta">{{ item.menu.name }} · 버전 {{ item.versionCount }}개</p>
      <p v-if="item.goal" class="card__goal">{{ item.goal }}</p>
      <p class="card__date">{{ formatDate(item.createdAt) }} 시작</p>
    </div>
  </RouterLink>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
  color: inherit;
  text-decoration: none;
  transition:
    transform var(--dur-base) var(--ease-out),
    box-shadow var(--dur-base) var(--ease-out);
}

/* 마우스를 올리면 살짝 떠오르고 그림자가 진다 (OVENOTE-181) */
.card:hover {
  transform: translateY(-5px);
  box-shadow: var(--shadow-lift);
}

.card:active {
  transform: translateY(-2px) scale(0.99);
}

.card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.card__photo {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 341 / 170;
  background: var(--color-sage);
}

.card__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.card__menu-mark {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 32px;
  color: var(--color-primary);
}

.card__tags {
  position: absolute;
  top: 14px;
  left: 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.card__body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 20px 24px 24px;
}

.card__title {
  margin: 0;
  font-size: var(--text-h3);
  font-weight: 700;
  line-height: 1.4;
}

.card__meta,
.card__goal,
.card__date {
  margin: 0;
  font-size: var(--text-label);
  line-height: var(--leading-body);
}

.card__goal {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card__meta,
.card__date {
  color: var(--color-muted);
}
</style>
