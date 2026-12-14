<!-- 나만의 레시피북: 완성 레시피 · 북마크. Figma: v2 · book / 나만의 레시피북 (1440 · 390)
     'AI 분석 이력' 탭과 '최근 AI 분석 노트'는 AI 분석 결과 저장(API 명세 8장)이 생긴 뒤에 붙인다. -->
<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import cookieFirst from '@/assets/images/characters/cookie/first-record.png'
import LineIcon from '@/components/common/LineIcon.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import { recipeBookApi } from '@/api/recipeBook'
import { RECIPE_BOOK_TABS, emptyState, findTab, normalizeTab, recipeCard, tabLabel } from '@/utils/recipeBook'

const PAGE_SIZE = 12

const route = useRoute()
const router = useRouter()

const tab = computed(() => normalizeTab(route.query.tab))
const currentTab = computed(() => findTab(tab.value))
const empty = computed(() => emptyState(tab.value))

const counts = ref(null)
const items = ref([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const loadingMore = ref(false)
const error = ref('')

const cards = computed(() => items.value.map((item) => ({ item, card: recipeCard(item) })))

let requestId = 0 // 탭을 빨리 바꿔도 마지막 요청 결과만 보이게

async function load({ more = false } = {}) {
  const id = ++requestId
  const nextPage = more ? page.value + 1 : 1
  if (more) loadingMore.value = true
  else loading.value = true
  error.value = ''
  try {
    const data = await recipeBookApi.list({ tab: tab.value, page: nextPage, size: PAGE_SIZE })
    if (id !== requestId) return
    counts.value = { completedCount: data.completedCount, bookmarkCount: data.bookmarkCount }
    items.value = more ? [...items.value, ...data.items] : data.items
    total.value = data.total
    page.value = data.page
  } catch {
    if (id === requestId) error.value = '레시피북을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    if (id === requestId) {
      loading.value = false
      loadingMore.value = false
    }
  }
}

// 고른 탭은 주소에 남겨서 새로고침·뒤로 가기에도 그대로 보이게
function selectTab(value) {
  if (value === tab.value) return
  router.replace({ query: { ...route.query, tab: value === RECIPE_BOOK_TABS[0].value ? undefined : value } })
}

watch(tab, () => load(), { immediate: true })
</script>

<template>
  <main class="book">
    <PageHeading
      :crumbs="[{ label: '나의 연구실', to: { name: 'lab' } }, { label: '나만의 레시피북' }]"
      title="나만의 레시피북"
      lead="다시 꺼내 굽고 싶은 순간을 모았어요."
    />

    <div class="book__tabs" role="group" aria-label="레시피북 보기">
      <TagPill
        v-for="t in RECIPE_BOOK_TABS"
        :key="t.value"
        as="button"
        :pressed="tab === t.value"
        @click="selectTab(t.value)"
      >
        {{ tabLabel(t, counts) }}
      </TagPill>
      <TagPill as="button" disabled title="AI 분석 결과가 저장되면 여기서 모아 볼 수 있어요">AI 분석 이력</TagPill>
      <RouterLink class="book__link-tag" :to="{ name: 'lab' }">내 페이지</RouterLink>
    </div>

    <section class="recipes" aria-labelledby="recipes-title">
      <h2 id="recipes-title" class="recipes__title">{{ currentTab.title }}</h2>

      <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>
      <p v-else-if="error" class="error" role="alert">{{ error }}</p>

      <div v-else-if="!items.length" class="empty">
        <img class="empty__character" :src="cookieFirst" alt="" />
        <p class="empty__title">{{ empty.title }}</p>
        <p class="empty__lead">{{ empty.lead }}</p>
        <PillButton v-if="tab === 'completed'" variant="surface" @click="router.push({ name: 'lab' })">
          나의 연구실로 가기
        </PillButton>
      </div>

      <template v-else>
        <ul class="cards">
          <li v-for="{ item, card } in cards" :key="item.pageId">
            <RouterLink class="card" :to="{ name: 'page-detail', params: { pageId: item.pageId } }">
              <div class="card__photo">
                <img v-if="card.photo" :src="card.photo" alt="" />
                <span v-else class="card__menu-mark" aria-hidden="true">{{ item.menu.name }}</span>
                <TagPill class="card__badge" :tone="card.badge.tone">{{ card.badge.label }}</TagPill>
              </div>
              <div class="card__body">
                <h3 class="card__title">{{ item.title }}</h3>
                <p v-if="tab === 'bookmarks'" class="card__author">{{ item.author.nickname }}님의 레시피</p>
                <p class="card__meta">
                  <LineIcon name="layers" :size="20" />
                  {{ card.meta }}
                </p>
                <template v-if="card.change || card.result">
                  <hr class="card__rule" />
                  <dl class="card__facts">
                    <div v-if="card.change" class="card__fact">
                      <dt><TagPill>바꾼 점</TagPill></dt>
                      <dd>{{ card.change }}</dd>
                    </div>
                    <div v-if="card.result" class="card__fact">
                      <dt><TagPill tone="sage">결과</TagPill></dt>
                      <dd>
                        <span class="visually-hidden">{{ card.resultVersion }} </span>{{ card.result }}
                      </dd>
                    </div>
                  </dl>
                </template>
              </div>
            </RouterLink>
          </li>
        </ul>
        <PillButton
          v-if="items.length < total"
          class="recipes__more"
          variant="surface"
          :arrow="false"
          :loading="loadingMore"
          @click="load({ more: true })"
        >
          더 보기
        </PillButton>
      </template>
    </section>
  </main>
</template>

<style scoped>
.book {
  display: flex;
  flex-direction: column;
  gap: 28px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 48px;
}

/* Figma Tags: 완성 레시피 · 북마크 · AI 분석 이력 · 내 페이지, 간격 8 */
.book__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.book__tabs :deep(button:disabled) {
  cursor: not-allowed;
  opacity: 0.55;
}

.book__link-tag {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch-min);
  padding: 0 16px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-ink);
  font-size: var(--text-label);
  font-weight: 700;
  text-decoration: none;
}

.book__link-tag:hover {
  border-color: var(--color-primary);
}

.book__link-tag:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.recipes {
  display: flex;
  flex-direction: column;
  gap: var(--space-24);
}

.recipes__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 30px;
  line-height: 1.25;
}

.recipes__more {
  align-self: center;
}

/* Figma Recipe grid: 384 폭 3열, 간격 24 */
.cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-24);
  margin: 0;
  padding: 0;
  list-style: none;
}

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
  transition: transform 0.15s;
}

.card:hover {
  transform: translateY(-2px);
}

.card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* Figma Photo 384×191 */
.card__photo {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 384 / 191;
  background: var(--color-sage);
}

/* 사진 원본 비율과 상관없이 카드 높이를 맞춘다 (aspect-ratio 상자를 사진이 늘리지 않게) */
.card__photo img {
  position: absolute;
  inset: 0;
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

.card__badge {
  position: absolute;
  top: 16px;
  left: 16px;
}

.card__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 18px 22px 22px;
}

.card__title {
  margin: 0;
  font-size: var(--text-h3);
  font-weight: 700;
  line-height: 1.4;
}

.card__author,
.card__meta {
  margin: 0;
  font-size: var(--text-label);
  line-height: var(--leading-body);
  color: var(--color-muted);
}

.card__meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.card__rule {
  width: 100%;
  margin: 4px 0;
  border: 0;
  border-top: 1px solid var(--color-line);
}

.card__facts {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
}

.card__fact {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.card__fact dt {
  flex: none;
}

.card__fact dd {
  margin: 0;
  padding-top: 6px;
  font-size: var(--text-label);
  line-height: var(--leading-body);
  overflow-wrap: anywhere;
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 40px var(--space-24);
  border: 1px dashed var(--color-line);
  border-radius: var(--radius-20);
  text-align: center;
}

.empty__character {
  width: 120px;
  height: auto;
}

.empty__title {
  margin: 0;
  font-size: var(--text-h3);
  font-weight: 700;
}

.empty__lead,
.status,
.error {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.empty .pill {
  margin-top: 8px;
}

.error {
  color: var(--color-red);
}

@media (max-width: 1199px) {
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .cards {
    grid-template-columns: minmax(0, 1fr);
  }

  .recipes__title {
    font-size: 26px;
  }
}
</style>
