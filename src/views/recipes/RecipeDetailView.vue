<!-- 기본 레시피 상세 (OVENOTE-144). API 명세 4-1 GET /recipes/{recipeId}/
     Figma에 기본 레시피 화면이 없어 공개 레시피(v2 · recipe / 속이 꽉 찬 바닐라 마카롱)의
     요약 → 재료와 분량 표 → 과정 순서를 따랐다. 출처(채널명·원본 링크)는 꼭 보여 준다(NF07).
     '이 레시피로 시작'은 새 페이지 만들기로 가서 이 레시피를 미리 골라 둔다. -->
<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import cookieNoResults from '@/assets/images/characters/cookie/no-results.png'
import LineIcon from '@/components/common/LineIcon.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import { recipesApi } from '@/api/recipes'
import { formatAmount } from '@/utils/version'
import { recipeBakeLines, recipeSource, safeSourceUrl, startRecipeLocation } from '@/utils/recipe'

const route = useRoute()
const router = useRouter()

const recipe = ref(null)
const loading = ref(true)
const notFound = ref(false)
const error = ref('')

const bakeLines = computed(() => recipeBakeLines(recipe.value?.bake))
const sourceUrl = computed(() => safeSourceUrl(recipe.value?.sourceUrl))
const crumbs = computed(() => [
  { label: '레시피 탐색', to: { name: 'explore' } },
  { label: '기본 레시피', to: { name: 'recipes', query: recipe.value?.menuId ? { menuId: String(recipe.value.menuId) } : {} } },
  { label: recipe.value?.title ?? '레시피' },
])

async function load(recipeId) {
  loading.value = true
  notFound.value = false
  error.value = ''
  recipe.value = null
  try {
    recipe.value = await recipesApi.get(recipeId)
  } catch (e) {
    if (e?.response?.status === 404) notFound.value = true
    else error.value = '레시피를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    loading.value = false
  }
}

watch(
  () => route.params.recipeId,
  (recipeId) => recipeId && load(recipeId),
  { immediate: true },
)

function startWithRecipe() {
  router.push(startRecipeLocation(recipe.value))
}
</script>

<template>
  <main class="recipe">
    <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>

    <div v-else-if="notFound" class="empty">
      <img class="empty__character" :src="cookieNoResults" alt="" />
      <p class="empty__title">레시피를 찾을 수 없어요.</p>
      <RouterLink class="text-link" :to="{ name: 'recipes' }">기본 레시피 둘러보기</RouterLink>
    </div>

    <p v-else-if="error" class="error" role="alert">{{ error }}</p>

    <template v-else-if="recipe">
      <PageHeading
        eyebrow="RECIPE NOTE · 기본 레시피"
        :crumbs="crumbs"
        :title="recipe.title"
        :lead="`출처 · ${recipeSource(recipe)}`"
      />

      <section class="summary" aria-label="레시피 요약">
        <p class="summary__tags">
          <TagPill>{{ recipe.menuName || '기타' }}</TagPill>
          <TagPill v-if="recipe.verified" tone="sage">팀 검수 완료</TagPill>
          <TagPill v-else tone="butter">팀 검수 전</TagPill>
        </p>
        <dl class="summary__facts">
          <div v-if="recipe.servings" class="summary__fact">
            <dt>분량</dt>
            <dd>{{ recipe.servings }}</dd>
          </div>
          <div class="summary__fact">
            <dt>굽기</dt>
            <dd>{{ bakeLines.length ? bakeLines.join(' · ') : '굽기 정보가 없어요. 시작한 뒤 직접 적어 주세요.' }}</dd>
          </div>
          <div class="summary__fact">
            <dt>출처</dt>
            <dd>
              {{ recipeSource(recipe) }}
              <a v-if="sourceUrl" class="text-link" :href="sourceUrl" target="_blank" rel="noopener noreferrer">
                원본 보기<span class="visually-hidden"> (새 창)</span>
              </a>
            </dd>
          </div>
        </dl>
        <div class="summary__actions">
          <PillButton @click="startWithRecipe">이 레시피로 시작</PillButton>
          <RouterLink class="back-link" :to="crumbs[1].to">
            <LineIcon name="arrow-left" :size="18" /> 다른 레시피 보기
          </RouterLink>
        </div>
        <p class="summary__note">
          시작하면 새 베이킹 페이지의 ver.1 기록에 재료·과정·굽기 조건이 미리 채워지고, 페이지에 이 레시피가 출처로 남아요.
        </p>
      </section>

      <div class="columns">
        <section class="panel" aria-labelledby="recipe-ingredients">
          <h2 id="recipe-ingredients" class="panel__title">재료와 분량</h2>
          <table v-if="recipe.ingredients.length" class="ingredients">
            <thead>
              <tr>
                <th scope="col">재료</th>
                <th scope="col">사용량</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, i) in recipe.ingredients" :key="i">
                <td>{{ item.name }}</td>
                <td>{{ formatAmount(item) }}</td>
              </tr>
            </tbody>
          </table>
          <p v-else class="muted">재료 정보가 없어요.</p>
        </section>

        <section class="panel" aria-labelledby="recipe-steps">
          <h2 id="recipe-steps" class="panel__title">만드는 과정</h2>
          <ol v-if="recipe.steps.length" class="steps">
            <li v-for="(step, i) in recipe.steps" :key="i" class="step">
              <TagPill class="step__no" aria-hidden="true">{{ i + 1 }}</TagPill>
              <span class="step__text">{{ step }}</span>
            </li>
          </ol>
          <p v-else class="muted">과정 정보가 없어요.</p>
        </section>
      </div>
    </template>
  </main>
</template>

<style scoped>
.recipe {
  display: flex;
  flex-direction: column;
  gap: 28px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 48px;
}

/* Figma Recipe summary: 태그 → 사실(바꾼 점처럼 라벨 + 값) → 주요 동작 → 안내 문구 */
.summary {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.summary__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
}

.summary__facts {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
}

.summary__fact {
  display: flex;
  gap: 16px;
  padding: 14px 16px;
  border-radius: var(--radius-12);
  background: var(--color-sage);
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.summary__fact dt {
  flex: none;
  width: 56px;
  font-weight: 700;
  color: var(--color-primary);
}

.summary__fact dd {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
}

.summary__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 20px;
}

.summary__note,
.muted {
  margin: 0;
  font-size: var(--text-small);
  line-height: 1.5;
  color: var(--color-muted);
}

.text-link,
.back-link {
  color: var(--color-primary);
  font-weight: 700;
  text-underline-offset: 3px;
}

.text-link {
  margin-left: 8px;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: var(--touch-min);
  font-size: var(--text-label);
  text-decoration: none;
}

.text-link:focus-visible,
.back-link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* Figma Ingredients and method: 두 칸 584 · 간격 32 */
.columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 32px;
  align-items: start;
}

.panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 21px 24px 24px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.panel__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 26px;
  font-weight: 700;
  line-height: 1.45;
}

.ingredients {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.ingredients th,
.ingredients td {
  width: 50%;
  padding: 12px;
  border-bottom: 1px solid var(--color-line);
  text-align: left;
  overflow-wrap: anywhere;
}

.ingredients th {
  font-weight: 700;
  color: var(--color-muted);
  background: var(--color-sage);
}

.steps {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.step {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.step__no {
  flex: none;
  min-width: 40px;
  justify-content: center;
}

.step__text {
  padding-top: 6px;
  overflow-wrap: anywhere;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 48px 16px;
  text-align: center;
}

.empty__character {
  width: 96px;
  height: auto;
}

.empty__title,
.status,
.error {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.empty__title {
  font-weight: 700;
}

.error {
  color: var(--color-red);
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

@media (max-width: 1199px) {
  .columns {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 767px) {
  .recipe {
    padding-top: 24px;
  }

  .summary,
  .panel {
    padding: 20px;
  }

  .summary__fact {
    flex-direction: column;
    gap: 2px;
  }

  .summary__actions > button {
    flex: 1 1 100%;
  }
}
</style>
