<!-- 나만의 레시피북: 완성 레시피 · 북마크 · AI 분석 이력. Figma: v2 · book / 나만의 레시피북 (1440 · 390)
     완성 레시피·북마크 탭 아래에는 '최근 AI 분석 노트'(최근 2개)를 보여 준다. -->
<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import cookieFirst from '@/assets/images/characters/cookie/first-record.png'
import LineIcon from '@/components/common/LineIcon.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import { recipeBookApi } from '@/api/recipeBook'
import {
  ANALYSES_TAB,
  RECENT_NOTES_SIZE,
  RECIPE_BOOK_TABS,
  analysisNote,
  emptyState,
  findTab,
  normalizeTab,
  recipeCard,
  tabLabel,
} from '@/utils/recipeBook'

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

const isAnalyses = computed(() => tab.value === ANALYSES_TAB)
const cards = computed(() =>
  isAnalyses.value ? [] : items.value.map((item) => ({ item, card: recipeCard(item) })),
)
const notes = computed(() =>
  isAnalyses.value ? items.value.map((item) => ({ item, note: analysisNote(item) })) : [],
)

// '최근 AI 분석 노트': 한 번만 불러 두고, 실패하면 영역을 숨긴다(본문 목록과 상관없는 덤 영역)
const recent = ref(null)
const recentNotes = computed(() => (recent.value?.items ?? []).map((item) => ({ item, note: analysisNote(item) })))

async function loadRecent() {
  if (recent.value) return
  try {
    recent.value = await recipeBookApi.analyses({ size: RECENT_NOTES_SIZE })
  } catch {
    recent.value = { items: [], total: 0 }
  }
}

// AI 분석 이력 탭으로 바로 들어오면 완성 레시피·북마크 개수를 따로 받아 온다
async function loadCounts() {
  if (counts.value) return
  try {
    const data = await recipeBookApi.list({ size: 1 })
    counts.value = { completedCount: data.completedCount, bookmarkCount: data.bookmarkCount }
  } catch {
    // 개수 없이 탭 이름만 보여 준다
  }
}

let requestId = 0 // 탭을 빨리 바꿔도 마지막 요청 결과만 보이게

async function load({ more = false } = {}) {
  const id = ++requestId
  const nextPage = more ? page.value + 1 : 1
  if (more) loadingMore.value = true
  else loading.value = true
  error.value = ''
  try {
    const data = isAnalyses.value
      ? await recipeBookApi.analyses({ page: nextPage, size: PAGE_SIZE })
      : await recipeBookApi.list({ tab: tab.value, page: nextPage, size: PAGE_SIZE })
    if (id !== requestId) return
    if (!isAnalyses.value) counts.value = { completedCount: data.completedCount, bookmarkCount: data.bookmarkCount }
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

watch(
  tab,
  () => {
    load()
    if (isAnalyses.value) loadCounts()
    else loadRecent()
  },
  { immediate: true },
)
</script>

<template>
  <main class="book">
    <PageHeading
      :crumbs="[{ label: '대시보드', to: { name: 'dashboard' } }, { label: '나만의 레시피북' }]"
      title="나만의 레시피북"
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
        <PillButton v-if="tab !== 'bookmarks'" variant="surface" @click="router.push({ name: 'lab' })">
          나의 연구실로 가기
        </PillButton>
      </div>

      <template v-else-if="isAnalyses">
        <ul class="notes">
          <li v-for="({ item, note }, i) in notes" :key="item.analysisId" v-reveal="i">
            <RouterLink class="note" :to="{ name: 'version-detail', params: { versionId: item.versionId } }">
              <div v-if="note.photo" class="note__photo">
                <img :src="note.photo" alt="" />
              </div>
              <div class="note__body">
                <p class="note__title">
                  <span>{{ note.title }}</span>
                  <TagPill v-if="note.isGuess" tone="butter">추정</TagPill>
                </p>
                <dl class="note__facts">
                  <div v-if="note.cause" class="note__fact">
                    <dt><TagPill>원인</TagPill></dt>
                    <dd>{{ note.cause }}</dd>
                  </div>
                  <div v-if="note.improvements.length" class="note__fact">
                    <dt><TagPill tone="sage">개선</TagPill></dt>
                    <dd>
                      <ul class="note__list">
                        <li v-for="(line, i) in note.improvements" :key="i">{{ line }}</li>
                      </ul>
                    </dd>
                  </div>
                </dl>
                <p class="note__meta">{{ note.meta }}</p>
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

      <template v-else>
        <ul class="cards">
          <li v-for="({ item, card }, i) in cards" :key="item.pageId" v-reveal="i">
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

    <!-- Figma '최근 AI 분석 노트': 분석이 하나도 없으면 영역을 숨긴다 -->
    <section v-if="!isAnalyses && recentNotes.length" class="recent" aria-labelledby="recent-title">
      <h2 id="recent-title" class="recent__title">최근 AI 분석 노트</h2>
      <ul class="recent__list">
        <li v-for="({ item, note }, i) in recentNotes" :key="item.analysisId" v-reveal="i">
          <RouterLink class="recent__item" :to="{ name: 'version-detail', params: { versionId: item.versionId } }">
            <span class="recent__heading">{{ note.heading }}</span>
            <span class="recent__meta">{{ note.meta }}</span>
          </RouterLink>
        </li>
      </ul>
      <button v-if="recent.total > recentNotes.length" type="button" class="recent__all" @click="selectTab(ANALYSES_TAB)">
        AI 분석 이력 모두 보기
      </button>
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

/* AI 분석 이력: 한 줄에 한 장, 사진은 있을 때만 왼쪽에 */
.notes {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.note {
  display: flex;
  gap: var(--space-24);
  padding: 22px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
  color: inherit;
  text-decoration: none;
  transition:
    border-color var(--dur-fast),
    transform var(--dur-base) var(--ease-out),
    box-shadow var(--dur-base) var(--ease-out);
}

.note:hover {
  border-color: var(--color-primary);
  transform: translateY(-3px);
  box-shadow: var(--shadow-lift);
}

.note:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.note__photo {
  position: relative;
  flex: none;
  width: 160px;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border-radius: var(--radius-12);
  background: var(--color-sage);
}

.note__photo img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.note__body {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 12px;
}

.note__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: var(--text-h3);
  font-weight: 700;
  line-height: 1.4;
}

.note__facts {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
}

.note__fact {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.note__fact dt {
  flex: none;
}

.note__facts dd {
  margin: 0;
  padding-top: 6px;
  font-size: var(--text-label);
  line-height: var(--leading-body);
  overflow-wrap: anywhere;
}

.note__list {
  margin: 0;
  padding-left: 18px;
}

.note__meta {
  margin: 0;
  font-size: var(--text-label);
  color: var(--color-muted);
}

/* Figma '최근 AI 분석 노트' 1200×217: 안쪽 여백 25, 제목 아래로 노트 2줄 */
.recent {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 25px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.recent__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 24px;
  line-height: 1.35;
}

.recent__list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.recent__item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: inherit;
  text-decoration: none;
}

.recent__item:hover .recent__heading {
  color: var(--color-primary);
}

.recent__item:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.recent__heading {
  font-size: var(--text-h3);
  font-weight: 700;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.recent__meta {
  font-size: var(--text-label);
  color: var(--color-muted);
}

.recent__all {
  align-self: flex-start;
  min-height: var(--touch-min);
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-primary);
  font: inherit;
  font-size: var(--text-label);
  font-weight: 700;
  cursor: pointer;
}

.recent__all:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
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

  .note {
    flex-direction: column;
    gap: 16px;
  }

  .note__photo {
    width: 100%;
    aspect-ratio: 16 / 9;
  }
}
</style>
