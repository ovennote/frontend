<!-- 레시피 탐색(공개 피드). Figma: v2 · explore / all · following · filtered · filters open (1440 · 768 · 390)
     로그인 없이도 열린다. 필터·정렬·검색어는 주소(?type&sort&menu&symptom&q)에 남겨 새로고침·뒤로 가기에도 유지 -->
<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import cookieNoResults from '@/assets/images/characters/cookie/no-results.png'
import cookieWelcome from '@/assets/images/characters/cookie/welcome.png'
import LineIcon from '@/components/common/LineIcon.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import { feedApi } from '@/api/feed'
import { pagesApi } from '@/api/pages'
import { recipeBookApi } from '@/api/recipeBook'
import { useAuthStore } from '@/stores/auth'
import { parseApiError } from '@/utils/apiErrors'
import {
  FEED_SCOPES,
  FEED_SORTS,
  MAX_QUERY_LENGTH,
  applyBookmark,
  feedCard,
  feedEmptyState,
  parseFeedQuery,
  resultsTitle,
  symptomButtonLabel,
  symptomChoices,
  symptomIdsFor,
  symptomPanelTitle,
  toFeedQuery,
} from '@/utils/feed'
import { bookmarkButton } from '@/utils/recipeBook'

const PAGE_SIZE = 12

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const state = computed(() => parseFeedQuery(route.query))
const menus = ref([])
const allSymptoms = ref([])
const menuName = computed(() => menus.value.find((m) => m.menuId === state.value.menuId)?.name ?? '')
const symptomNames = computed(() => symptomChoices(allSymptoms.value, state.value.menuId))
// '전체 메뉴'면 증상이 수십 개라 처음엔 몇 개만 보여 주고 펼친다. 고른 증상은 항상 보인다
const SYMPTOM_PREVIEW = 12
const symptomsExpanded = ref(false)
const visibleSymptomNames = computed(() => {
  const names = symptomNames.value
  if (symptomsExpanded.value || names.length <= SYMPTOM_PREVIEW) return names
  const preview = names.slice(0, SYMPTOM_PREVIEW)
  return [...preview, ...state.value.symptoms.filter((s) => names.includes(s) && !preview.includes(s))]
})
const filtered = computed(() => Boolean(state.value.menuId || state.value.symptoms.length || state.value.q))

const items = ref([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const loadingMore = ref(false)
const error = ref('')
const notice = ref('')

const cards = computed(() => items.value.map((item) => ({ item, card: feedCard(item) })))
const empty = computed(() =>
  feedEmptyState({
    type: state.value.type,
    isLoggedIn: auth.isLoggedIn,
    filtered: filtered.value,
  }),
)
const title = computed(() =>
  resultsTitle({
    type: state.value.type,
    menuName: menuName.value,
    symptoms: state.value.symptoms,
    q: state.value.q,
  }),
)

// 증상 패널은 고른 증상이 있으면 처음부터 열어 둔다(Figma filtered)
const symptomsOpen = ref(state.value.symptoms.length > 0)
const searchText = ref(state.value.q)

let requestId = 0 // 필터를 빨리 바꿔도 마지막 요청 결과만 보이게

async function load({ more = false } = {}) {
  const id = ++requestId
  const current = state.value
  // 로그인 없이 '팔로잉'은 서버에 묻지 않고 로그인 안내를 보여 준다
  if (current.type === 'following' && !auth.isLoggedIn) {
    items.value = []
    total.value = 0
    loading.value = false
    return
  }
  const nextPage = more ? page.value + 1 : 1
  if (more) loadingMore.value = true
  else loading.value = true
  error.value = ''
  try {
    const data = await feedApi.list({
      type: current.type,
      sort: current.sort,
      menuId: current.menuId,
      symptomIds: symptomIdsFor(allSymptoms.value, current.symptoms, current.menuId),
      q: current.q,
      page: nextPage,
      size: PAGE_SIZE,
    })
    if (id !== requestId) return
    items.value = more ? [...items.value, ...data.items] : data.items
    total.value = data.total
    page.value = data.page
  } catch {
    if (id === requestId) error.value = '기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    if (id === requestId) {
      loading.value = false
      loadingMore.value = false
    }
  }
}

function update(patch) {
  notice.value = ''
  router.replace({ query: toFeedQuery({ ...state.value, ...patch }) })
}

function selectMenu(menuId) {
  if (menuId === state.value.menuId) return
  // 메뉴가 바뀌면 그 메뉴에 없는 증상은 뺀다
  const names = symptomChoices(allSymptoms.value, menuId)
  update({
    menuId,
    symptoms: state.value.symptoms.filter((s) => names.includes(s)),
  })
}

function toggleSymptom(name) {
  const symptoms = state.value.symptoms.includes(name)
    ? state.value.symptoms.filter((s) => s !== name)
    : [...state.value.symptoms, name]
  update({ symptoms })
}

function onSearch() {
  update({ q: searchText.value.trim().slice(0, MAX_QUERY_LENGTH) })
}

function clearSearch() {
  searchText.value = ''
  onSearch()
}

function resetFilters() {
  searchText.value = ''
  update({ menuId: null, symptoms: [], q: '' })
}

function goLogin() {
  router.push({ name: 'login', query: { redirect: route.fullPath } })
}

function onEmptyAction(action) {
  if (action === 'login') goLogin()
  else if (action === 'reset') resetFilters()
  else if (action === 'all') update({ type: 'all' })
}

// ---- 북마크 (페이지 단위, 내 글은 피드에 나오지 않는다)
const bookmarking = ref(new Set())

async function toggleBookmark(item) {
  if (!auth.isLoggedIn) {
    goLogin()
    return
  }
  if (bookmarking.value.has(item.pageId)) return
  bookmarking.value = new Set(bookmarking.value).add(item.pageId)
  notice.value = ''
  try {
    const result = item.isBookmarked
      ? await recipeBookApi.unbookmark(item.pageId)
      : await recipeBookApi.bookmark(item.pageId)
    items.value = applyBookmark(items.value, item.pageId, result.isBookmarked)
  } catch (err) {
    notice.value = parseApiError(err).message || '북마크를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    const next = new Set(bookmarking.value)
    next.delete(item.pageId)
    bookmarking.value = next
  }
}

watch(
  () => route.query,
  () => {
    searchText.value = state.value.q
    load()
  },
)

onMounted(async () => {
  // 메뉴·증상 목록은 필터 이름을 id로 바꾸는 데 필요해서 먼저 읽는다. 실패해도 피드는 보여 준다
  const [menuList, symptomList] = await Promise.allSettled([pagesApi.listMenus(), feedApi.listAllSymptoms()])
  if (menuList.status === 'fulfilled') menus.value = menuList.value
  if (symptomList.status === 'fulfilled') allSymptoms.value = symptomList.value
  load()
})
</script>

<template>
  <main class="explore">
    <PageHeading
      eyebrow="OVENOTE · 레시피 탐색"
      title="다른 오븐의 작은 시도들"
      lead="바꾼 점과 결과를 보며, 다음 베이킹의 힌트를 찾아요."
    />

    <form class="search" role="search" @submit.prevent="onSearch">
      <LineIcon name="search" :size="22" />
      <label class="visually-hidden" for="explore-search">레시피 또는 궁금한 증상 검색</label>
      <input
        id="explore-search"
        v-model="searchText"
        class="search__input"
        type="search"
        :maxlength="MAX_QUERY_LENGTH"
        placeholder="레시피 또는 궁금한 증상 검색"
        enterkeyhint="search"
      />
      <button
        v-if="state.q"
        class="search__clear"
        type="button"
        aria-label="검색어 지우기"
        @click="clearSearch"
      >
        <LineIcon name="close" :size="18" />
      </button>
    </form>

    <p class="recipes-link">
      처음부터 굽고 싶다면
      <RouterLink :to="{ name: 'recipes' }">기본 레시피 둘러보기</RouterLink>
    </p>

    <section class="controls" aria-label="피드 필터">
      <div class="controls__row" role="group" aria-label="보기 범위">
        <TagPill
          v-for="scope in FEED_SCOPES"
          :key="scope.value"
          as="button"
          :pressed="state.type === scope.value"
          @click="update({ type: scope.value })"
        >
          {{ scope.label }}
        </TagPill>
      </div>

      <div class="controls__row controls__menus" role="group" aria-label="메뉴">
        <TagPill as="button" :pressed="!state.menuId" @click="selectMenu(null)">전체 메뉴</TagPill>
        <TagPill
          v-for="menu in menus"
          :key="menu.menuId"
          as="button"
          :pressed="state.menuId === menu.menuId"
          @click="selectMenu(menu.menuId)"
        >
          {{ menu.name }}
        </TagPill>
      </div>

      <div class="refine">
        <button
          class="refine__toggle"
          type="button"
          :aria-expanded="symptomsOpen"
          aria-controls="symptom-panel"
          @click="symptomsOpen = !symptomsOpen"
        >
          {{ symptomButtonLabel(state.symptoms.length) }}
          <LineIcon name="chevron-down" :size="16" :class="{ 'refine__chevron--open': symptomsOpen }" />
        </button>
        <label class="refine__sort">
          <span class="visually-hidden">정렬</span>
          <select :value="state.sort" @change="update({ sort: $event.target.value })">
            <option v-for="sort in FEED_SORTS" :key="sort.value" :value="sort.value">
              {{ sort.label }}
            </option>
          </select>
          <LineIcon name="chevron-down" :size="16" />
        </label>
      </div>

      <div v-if="symptomsOpen" id="symptom-panel" class="symptoms">
        <p class="symptoms__title">{{ symptomPanelTitle(menuName) }}</p>
        <div v-if="symptomNames.length" class="symptoms__chips" role="group" :aria-label="symptomPanelTitle(menuName)">
          <TagPill
            v-for="name in visibleSymptomNames"
            :key="name"
            as="button"
            :pressed="state.symptoms.includes(name)"
            @click="toggleSymptom(name)"
          >
            {{ name }}
          </TagPill>
        </div>
        <p v-else class="symptoms__empty">증상 태그를 불러오지 못했어요.</p>
        <div class="symptoms__foot">
          <button
            v-if="symptomNames.length > SYMPTOM_PREVIEW"
            class="symptoms__action"
            type="button"
            :aria-expanded="symptomsExpanded"
            @click="symptomsExpanded = !symptomsExpanded"
          >
            {{ symptomsExpanded ? '증상 접기' : `증상 더 보기 (${symptomNames.length - SYMPTOM_PREVIEW})` }}
          </button>
          <button
            class="symptoms__action"
            type="button"
            @click="state.symptoms.length ? update({ symptoms: [] }) : (symptomsOpen = false)"
          >
            {{ state.symptoms.length ? '필터 초기화' : '필터 닫기' }}
          </button>
        </div>
      </div>
    </section>

    <section class="results" aria-labelledby="results-title">
      <header class="results__header">
        <h2 id="results-title" class="results__title">{{ title }}</h2>
        <span v-if="!loading && !error && !(state.type === 'following' && !auth.isLoggedIn)" class="results__count">
          {{ total }}개
        </span>
      </header>

      <p v-if="notice" class="error" role="alert">{{ notice }}</p>
      <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>
      <p v-else-if="error" class="error" role="alert">{{ error }}</p>

      <div v-else-if="!items.length" class="empty">
        <img class="empty__character" :src="cookieNoResults" alt="" />
        <p class="empty__title">{{ empty.title }}</p>
        <p v-if="empty.lead" class="empty__lead">{{ empty.lead }}</p>
        <PillButton v-if="empty.action === 'login'" variant="butter" @click="onEmptyAction('login')"
          >로그인하기</PillButton
        >
        <PillButton v-else-if="empty.action === 'reset'" variant="surface" @click="onEmptyAction('reset')"
          >필터 초기화</PillButton
        >
        <PillButton v-else-if="empty.action === 'all'" variant="surface" @click="onEmptyAction('all')"
          >전체 기록 보기</PillButton
        >
      </div>

      <template v-else>
        <ul class="cards">
          <li v-for="{ item, card } in cards" :key="item.versionId">
            <article class="card">
              <div class="card__photo">
                <img v-if="card.photo" :src="card.photo" alt="" loading="lazy" />
                <span v-else class="card__menu-mark" aria-hidden="true">{{ item.menuName }}</span>
                <TagPill v-if="item.overcomeBadge" class="card__badge" tone="butter">극복 완료</TagPill>
              </div>
              <div class="card__body">
                <p class="card__tags">
                  <TagPill>{{ card.version }}</TagPill>
                  <span class="card__symptoms">{{ card.symptoms || item.menuName }}</span>
                </p>
                <h3 class="card__title">
                  <RouterLink
                    class="card__link"
                    :to="{
                      name: 'version-detail',
                      params: { versionId: item.versionId },
                    }"
                  >
                    {{ item.pageTitle }}
                  </RouterLink>
                </h3>
                <dl class="card__facts">
                  <div v-if="card.change" class="card__fact">
                    <dt>바꾼 점</dt>
                    <dd>{{ card.change }}</dd>
                  </div>
                  <div v-if="card.result" class="card__fact">
                    <dt>결과</dt>
                    <dd>{{ card.result }}</dd>
                  </div>
                </dl>
                <hr class="card__rule" />
                <div class="card__footer">
                  <div class="card__author">
                    <RouterLink
                      class="card__nickname"
                      :to="{ name: 'user-profile', params: { userId: item.author.userId } }"
                    >
                      {{ item.author.nickname }}
                    </RouterLink>
                    <p class="card__meta">{{ card.meta }}</p>
                  </div>
                  <button
                    class="card__bookmark"
                    :class="{ 'card__bookmark--on': item.isBookmarked }"
                    type="button"
                    :aria-pressed="item.isBookmarked"
                    :aria-label="`${item.pageTitle} ${bookmarkButton(item.isBookmarked).ariaLabel}`"
                    :disabled="bookmarking.has(item.pageId)"
                    @click="toggleBookmark(item)"
                  >
                    <LineIcon name="bookmark" :size="24" />
                  </button>
                </div>
              </div>
            </article>
          </li>
        </ul>

        <aside class="guide">
          <img class="guide__character" :src="cookieWelcome" alt="" />
          <p class="guide__text">작은 변화 하나도 좋은 힌트가 돼요.<br />궁금한 기록을 열어 과정을 살펴보세요.</p>
        </aside>

        <PillButton
          v-if="items.length < total"
          class="results__more"
          variant="surface"
          :arrow="false"
          :loading="loadingMore"
          @click="load({ more: true })"
        >
          더 보기
        </PillButton>
        <p v-else class="results__end">여기까지 최근 기록을 모두 살펴봤어요.</p>
      </template>
    </section>
  </main>
</template>

<style scoped>
.explore {
  display: flex;
  flex-direction: column;
  gap: 24px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 40px var(--gutter) 48px;
}

/* Figma Action / 검색: 1200×57, 아이콘 22 */
.search {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 57px;
  padding: 0 17px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-muted);
}

.search:focus-within {
  border-color: var(--color-primary);
}

.search__input {
  flex: 1;
  min-width: 0;
  min-height: var(--touch-min);
  border: 0;
  background: transparent;
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-body);
  outline: none;
}

.search__input::placeholder {
  color: var(--color-muted);
}

.search__input::-webkit-search-cancel-button {
  display: none;
}

.search__clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--touch-min);
  height: var(--touch-min);
  border: 0;
  background: none;
  color: var(--color-muted);
  cursor: pointer;
}

.recipes-link {
  margin: -8px 0 0;
  font-size: var(--text-label);
  color: var(--color-muted);
}

.recipes-link a {
  margin-left: 4px;
  font-weight: 700;
  color: var(--color-primary);
  text-underline-offset: 3px;
}

.controls {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.controls__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.refine {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.refine__toggle,
.refine__sort {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: var(--touch-min);
  padding: 0 8px;
  border: 0;
  border-radius: var(--radius-12);
  background: none;
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-body);
  font-weight: 700;
  cursor: pointer;
}

.refine__toggle:focus-visible,
.refine__sort:focus-within,
.symptoms__action:focus-visible,
.card__bookmark:focus-visible,
.search__clear:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.refine__chevron--open {
  transform: rotate(180deg);
}

.refine__sort {
  position: relative;
}

.refine__sort select {
  appearance: none;
  padding-right: 4px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  outline: none;
}

/* Figma Symptoms panel: 안쪽 여백 17, 칩 간격 8 */
.symptoms {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 17px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.symptoms__title,
.symptoms__empty {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.symptoms__title {
  font-weight: 700;
}

.symptoms__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.symptoms__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
}

.symptoms__action {
  min-height: var(--touch-min);
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-muted);
  font: inherit;
  font-size: var(--text-label);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.results {
  display: flex;
  flex-direction: column;
  gap: var(--space-24);
}

.results__header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.results__title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
}

.results__count {
  flex: none;
  font-size: var(--text-label);
  color: var(--color-muted);
}

.results__more {
  align-self: center;
}

.results__end {
  margin: 0;
  text-align: center;
  font-size: var(--text-label);
  color: var(--color-muted);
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
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
  transition: transform 0.15s;
}

.card:hover {
  transform: translateY(-2px);
}

.card:focus-within {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* Figma Baking photograph 384×223 */
.card__photo {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 384 / 223;
  background: var(--color-sage);
}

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

/* Figma Record summary: 안쪽 여백 20 */
.card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 10px;
  padding: 20px;
}

.card__tags {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
}

.card__symptoms {
  min-width: 0;
  overflow: hidden;
  font-size: var(--text-small);
  color: var(--color-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.card__title {
  margin: 0;
  font-size: var(--text-h3);
  font-weight: 700;
  line-height: 1.5;
}

/* 카드 전체를 눌러도 기록이 열리게. 북마크 버튼은 그 위에 둔다 */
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

.card__facts {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
}

.card__fact {
  display: flex;
  gap: 10px;
  font-size: var(--text-label);
  line-height: var(--leading-body);
}

.card__fact dt {
  flex: none;
  font-weight: 700;
  color: var(--color-primary);
}

.card__fact dd {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card__rule {
  width: 100%;
  margin: auto 0 0;
  border: 0;
  border-top: 1px solid var(--color-line);
}

.card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.card__author {
  min-width: 0;
}

.card__nickname,
.card__meta {
  margin: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* 카드 전체를 덮는 제목 링크(::after) 위로 올려 따로 누를 수 있게 */
.card__nickname {
  position: relative;
  z-index: 1;
  display: block;
  color: inherit;
  font-size: var(--text-label);
  font-weight: 700;
  text-decoration: none;
}

.card__nickname:hover,
.card__nickname:focus-visible {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.card__meta {
  font-size: var(--text-small);
  color: var(--color-muted);
}

.card__bookmark {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: var(--touch-min);
  height: var(--touch-min);
  margin: -10px -10px -10px 0;
  border: 0;
  border-radius: var(--radius-12);
  background: none;
  color: var(--color-primary);
  cursor: pointer;
}

.card__bookmark--on :deep(path) {
  fill: var(--color-butter);
}

.card__bookmark:disabled {
  cursor: progress;
  opacity: 0.6;
}

/* Figma Compact guidance: 쿠키 캐릭터 48 + 안내 두 줄 */
.guide {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  border-radius: var(--radius-20);
  background: var(--color-sage);
}

.guide__character {
  width: 48px;
  height: auto;
  flex: none;
}

.guide__text {
  margin: 0;
  font-size: var(--text-label);
  line-height: var(--leading-body);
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

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

@media (max-width: 1199px) {
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .explore {
    padding-top: 28px;
  }

  .cards {
    grid-template-columns: minmax(0, 1fr);
  }

  /* 메뉴 칩이 많아 모바일에서는 가로로 밀어 본다 */
  .controls__menus {
    flex-wrap: nowrap;
    margin: 0 calc(var(--gutter) * -1);
    padding: 0 var(--gutter) 4px;
    overflow-x: auto;
    scrollbar-width: none;
  }
}
</style>
