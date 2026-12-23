<!-- 맞춤 레시피 추천 (OVENOTE-111·26). API 명세 4-2 GET /recipes/recommended/?size (로그인 필요)
     Figma에 추천 화면이 없어 기본 레시피 검색 카드(OVENOTE-144) 형식에 난이도·추천 이유를 더했다.
     추천을 못 불러와도 홈의 다른 내용은 그대로 보이게 이 영역 안에서만 안내한다. -->
<script setup>
import { onMounted, ref } from 'vue'

import LineIcon from '@/components/common/LineIcon.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import { recipesApi } from '@/api/recipes'
import { RECOMMEND_SIZE, difficultyLabel, recipeMeta, recipeSource, recommendReasons } from '@/utils/recipe'

const items = ref([])
const loading = ref(true)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    items.value = (await recipesApi.recommended({ size: RECOMMEND_SIZE })).items
  } catch {
    items.value = []
    error.value = '추천 레시피를 불러오지 못했어요.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="recommend" aria-labelledby="recommend-title">
    <header class="recommend__header">
      <div>
        <h2 id="recommend-title" class="recommend__title">다음엔 이 레시피 어때요?</h2>
      </div>
      <RouterLink class="recommend__more" :to="{ name: 'recipes' }">
        기본 레시피 전체 보기
        <LineIcon name="arrow-right" :size="18" />
      </RouterLink>
    </header>

    <p v-if="loading" class="status" role="status">나에게 맞는 레시피를 고르는 중이에요…</p>
    <div v-else-if="error" class="status status--error" role="alert">
      <span>{{ error }}</span>
      <PillButton variant="surface" :arrow="false" @click="load">다시 시도</PillButton>
    </div>
    <p v-else-if="!items.length" class="status">추천할 레시피가 아직 없어요. 기본 레시피를 둘러보세요.</p>

    <ul v-else class="cards">
      <li v-for="(recipe, i) in items" :key="recipe.recipeId" v-reveal="i">
        <article class="card">
          <p class="card__tags">
            <TagPill>{{ recipe.menuName || '기타' }}</TagPill>
            <TagPill v-if="difficultyLabel(recipe.difficulty)" tone="sage">
              {{ difficultyLabel(recipe.difficulty) }}
            </TagPill>
          </p>
          <h3 class="card__title">
            <RouterLink class="card__link" :to="{ name: 'recipe-detail', params: { recipeId: recipe.recipeId } }">
              {{ recipe.title }}
            </RouterLink>
          </h3>
          <ul v-if="recommendReasons(recipe.reason).length" class="card__reasons" aria-label="추천 이유">
            <li v-for="reason in recommendReasons(recipe.reason)" :key="reason">
              <LineIcon name="sparkles" :size="16" />
              <span>{{ reason }}</span>
            </li>
          </ul>
          <p v-if="recipeMeta(recipe)" class="card__meta">{{ recipeMeta(recipe) }}</p>
          <hr class="card__rule" />
          <p class="card__source">출처 · {{ recipeSource(recipe) }}</p>
        </article>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.recommend {
  display: flex;
  flex-direction: column;
  gap: var(--space-24);
}

.recommend__header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}

.recommend__title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
}

.recommend__more {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  min-height: var(--touch-min);
  font-size: var(--text-label);
  font-weight: 700;
  color: var(--color-ink);
  text-decoration: none;
}

.recommend__more:hover {
  text-decoration: underline;
}

.recommend__more:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.status--error {
  color: var(--color-red);
}

.cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-24);
  margin: 0;
  padding: 0;
  list-style: none;
}

.card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
  padding: 20px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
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

.card:focus-within {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
}

.card__title {
  margin: 0;
  font-size: var(--text-h3);
  font-weight: 700;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

/* 카드 전체를 눌러도 상세가 열리게 */
.card__link {
  color: inherit;
  text-decoration: none;
  outline: none;
}

.card__link::after {
  content: '';
  position: absolute;
  inset: 0;
}

.card__reasons {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 10px 12px;
  border: 1px solid var(--color-line);
  border-radius: 12px;
  background: var(--color-cream);
  list-style: none;
}

.card__reasons li {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: var(--text-label);
  line-height: var(--leading-body);
}

.card__reasons :deep(svg) {
  flex: none;
  margin-top: 3px;
  color: var(--color-primary);
}

.card__meta,
.card__source {
  margin: 0;
  font-size: var(--text-label);
  line-height: var(--leading-body);
}

.card__source {
  color: var(--color-muted);
}

.card__rule {
  width: 100%;
  margin: auto 0 0;
  border: 0;
  border-top: 1px solid var(--color-line);
}

@media (max-width: 1199px) {
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .recommend__header {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }

  .cards {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
