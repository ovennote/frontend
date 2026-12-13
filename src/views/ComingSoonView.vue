<!-- 아직 만들지 않은 메뉴(레시피 탐색·AI 베이킹·대시보드·레시피북)와 없는 주소용 화면.
     메뉴를 눌렀을 때 빈 화면 대신 안내를 보여 주고, 각 화면을 만들면 라우트를 교체한다 -->
<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import cookieNoResults from '@/assets/images/characters/cookie/no-results.png'
import cookieWriting from '@/assets/images/characters/cookie/writing.png'
import PageHeading from '@/components/common/PageHeading.vue'

const route = useRoute()
const notFound = computed(() => Boolean(route.meta.notFound))
const title = computed(() => route.meta.title ?? '준비 중')
</script>

<template>
  <main class="page">
    <PageHeading :crumbs="[{ label: '홈', to: { name: 'home' } }, { label: title }]" :title="title" />
    <section class="notice">
      <img class="notice__character" :src="notFound ? cookieNoResults : cookieWriting" alt="" />
      <p class="notice__title">{{ notFound ? '주소를 다시 확인해 주세요.' : '열심히 굽고 있는 화면이에요.' }}</p>
      <p class="notice__lead">
        {{ notFound ? '찾으시는 화면이 없거나 옮겨졌어요.' : '조금만 기다려 주세요. 곧 이 메뉴에서 만날 수 있어요.' }}
      </p>
      <RouterLink class="notice__link" :to="{ name: 'home' }">홈으로 가기</RouterLink>
    </section>
  </main>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 28px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 48px;
}

.notice {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 48px var(--space-24);
  border: 1px dashed var(--color-line);
  border-radius: var(--radius-20);
  text-align: center;
}

.notice__character {
  width: 140px;
  height: auto;
}

.notice__title {
  margin: 0;
  font-size: var(--text-h3);
  font-weight: 700;
}

.notice__lead {
  margin: 0;
}

.notice__link {
  margin-top: 8px;
  color: var(--color-primary);
  font-weight: 700;
}
</style>
