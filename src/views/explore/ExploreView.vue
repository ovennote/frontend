<!-- 레시피 탐색(공개 피드). Figma: v2 · explore / all · following · filtered · filters open (1440 · 768 · 390)
     로그인 없이도 열린다. 필터·정렬·검색어는 주소(?type&sort&category&group&menu&symptom&q)에 남겨 새로고침·뒤로 가기에도 유지
     OVENOTE-167: 필터를 분류(제과·제빵) → 메뉴 → 증상 순서로 한 단계씩 보여 준다.
     전체 사용자·팔로잉은 상단 메뉴 '레시피 탐색'의 서브 메뉴에서 고른다(마우스를 올릴 수 없는 태블릿·모바일은 화면 안에서도).
     OVENOTE-183: '더 보기' 대신 페이지 번호. 한 줄 3개 × 10줄(30개)이 기본, 60·90개씩도. 주소 ?page&size -->
<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import cookieNoResults from '@/assets/images/characters/cookie/no-results.png'
import LineIcon from '@/components/common/LineIcon.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PageSizePicker from '@/components/common/PageSizePicker.vue'
import PaginationNav from '@/components/common/PaginationNav.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import { feedApi } from '@/api/feed'
import { pagesApi } from '@/api/pages'
import { recipeBookApi } from '@/api/recipeBook'
import { useAuthStore } from '@/stores/auth'
import { parseApiError } from '@/utils/apiErrors'
import { prefersReducedMotion } from '@/utils/motion'
import { pageCount, parsePaging, rangeText, toPagingQuery } from '@/utils/paging'
import { successBadge } from '@/utils/badge'
import {
  FEED_CATEGORIES,
  FEED_SCOPES,
  FEED_SORTS,
  MAX_QUERY_LENGTH,
  activeCategory,
  activeGroup,
  applyBookmark,
  changeCategory,
  changeGroup,
  feedCard,
  feedEmptyState,
  filterHint,
  filterPath,
  groupParam,
  groupsIn,
  menusIn,
  parseFeedQuery,
  resultsTitle,
  symptomChoices,
  symptomIdsFor,
  toFeedQuery,
} from '@/utils/feed'
import { bookmarkButton } from '@/utils/recipeBook'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const state = computed(() => parseFeedQuery(route.query))
const paging = computed(() => parsePaging(route.query))
const menus = ref([])
const allSymptoms = ref([])
const menuName = computed(() => menus.value.find((m) => m.menuId === state.value.menuId)?.name ?? '')
// 분류표 (OVENOTE-173): 대분류 → 중분류 → 메뉴 → 증상
const category = computed(() => activeCategory(state.value, menus.value))
const group = computed(() => activeGroup(state.value, menus.value))
const groupChoices = computed(() => groupsIn(menus.value, category.value))
const menuChoices = computed(() => (group.value ? menusIn(menus.value, category.value, group.value) : []))
// 증상은 메뉴를 고른 뒤에만. 예전 주소처럼 메뉴 없이 증상만 있으면 그 증상만 보여 줘 뺄 수 있게
const symptomNames = computed(() =>
  state.value.menuId ? symptomChoices(allSymptoms.value, state.value.menuId) : state.value.symptoms,
)
const path = computed(() =>
  filterPath({ category: category.value, group: group.value, menuName: menuName.value, symptoms: state.value.symptoms }),
)
const hint = computed(() =>
  filterHint({
    category: category.value,
    group: group.value,
    menuId: state.value.menuId,
    hasSymptoms: symptomNames.value.length > 0,
  }),
)
const filtered = computed(() =>
  Boolean(category.value || state.value.menuId || state.value.symptoms.length || state.value.q),
)

const items = ref([])
const total = ref(0)
const loading = ref(true)
const error = ref('')
const notice = ref('')

const cards = computed(() => items.value.map((item) => ({ item, card: feedCard(item) })))
const pages = computed(() => pageCount(total.value, paging.value.size))
const range = computed(() => rangeText({ ...paging.value, total: total.value }))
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
    category: category.value,
    group: group.value,
    menuName: menuName.value,
    symptoms: state.value.symptoms,
    q: state.value.q,
  }),
)

const searchText = ref(state.value.q)

let requestId = 0 // 필터를 빨리 바꿔도 마지막 요청 결과만 보이게

async function load() {
  const id = ++requestId
  const current = state.value
  const { page, size } = paging.value
  // 로그인 없이 '팔로잉'은 서버에 묻지 않고 로그인 안내를 보여 준다
  if (current.type === 'following' && !auth.isLoggedIn) {
    items.value = []
    total.value = 0
    loading.value = false
    return
  }
  loading.value = true
  error.value = ''
  try {
    const data = await feedApi.list({
      type: current.type,
      sort: current.sort,
      category: category.value,
      group: groupParam(group.value),
      menuId: current.menuId,
      symptomIds: symptomIdsFor(allSymptoms.value, current.symptoms, current.menuId),
      q: current.q,
      page,
      size,
    })
    if (id !== requestId) return
    items.value = data.items
    total.value = data.total
  } catch (err) {
    if (id !== requestId) return
    // 주소의 쪽 번호가 범위를 넘으면(글이 줄었거나 직접 고친 주소) 1쪽으로
    if (err?.response?.status === 404 && page > 1) {
      goPage(1, { replace: true })
      return
    }
    items.value = []
    error.value = '기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    if (id === requestId) loading.value = false
  }
}

// 필터·검색이 바뀌면 1쪽부터. 보는 개수는 그대로 둔다
function update(patch) {
  notice.value = ''
  router.replace({
    query: { ...toFeedQuery({ ...state.value, ...patch }), ...toPagingQuery({ page: 1, size: paging.value.size }) },
  })
}

// 쪽을 옮기면 뒤로 가기로 앞 쪽에 돌아올 수 있게 기록을 남긴다
function goPage(page, { replace = false } = {}) {
  const query = { ...toFeedQuery(state.value), ...toPagingQuery({ page, size: paging.value.size }) }
  router[replace ? 'replace' : 'push']({ query })
}

function changeSize(size) {
  router.replace({ query: { ...toFeedQuery(state.value), ...toPagingQuery({ page: 1, size }) } })
}

// 새 쪽을 다 불러오면 목록 머리로 올려 준다
const resultsHead = ref(null)
let scrollAfterLoad = false

function onPageChange(page) {
  scrollAfterLoad = true
  goPage(page)
}

watch(loading, async (now) => {
  if (now || !scrollAfterLoad) return
  scrollAfterLoad = false
  await nextTick()
  resultsHead.value?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
})

function selectCategory(value) {
  if (value === category.value) return
  update(changeCategory(state.value, value, menus.value))
}

function selectGroup(value) {
  if (value === group.value) return
  update({ category: category.value, ...changeGroup(state.value, value, menus.value) })
}

function selectMenu(menuId) {
  if (menuId === state.value.menuId) return
  // 메뉴가 바뀌면 그 메뉴에 없는 증상은 뺀다
  const names = menuId ? symptomChoices(allSymptoms.value, menuId) : []
  update({
    category: category.value,
    group: group.value,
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
  update({ category: '', group: '', menuId: null, symptoms: [], q: '' })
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
      title="다른 오븐의 작은 시도들"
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

    <!-- 필터: 분류 → 메뉴 → 증상 (OVENOTE-167) -->
    <section class="filters" aria-label="피드 필터">
      <div class="filters__top">
        <!-- 태블릿·모바일은 상단 서브 메뉴가 없어(마우스 올리기 불가) 화면 안에서 범위를 고른다 -->
        <div class="scope" role="group" aria-label="보기 범위">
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
        <p class="path" aria-live="polite">
          <span class="path__label">고른 필터</span>
          <template v-if="path.length">
            <template v-for="(step, i) in path" :key="step">
              <span v-if="i" class="path__sep" aria-hidden="true">›</span>
              <span class="path__step">{{ step }}</span>
            </template>
          </template>
          <span v-else class="path__step path__step--none">전체 기록</span>
          <button v-if="path.length" type="button" class="path__reset" @click="resetFilters">초기화</button>
        </p>
        <label class="sort">
          <span class="visually-hidden">정렬</span>
          <select :value="state.sort" @change="update({ sort: $event.target.value })">
            <option v-for="sort in FEED_SORTS" :key="sort.value" :value="sort.value">
              {{ sort.label }}
            </option>
          </select>
          <LineIcon name="chevron-down" :size="16" />
        </label>
      </div>

      <div class="tier" role="group" aria-labelledby="tier-category">
        <p id="tier-category" class="tier__label"><span class="tier__no" aria-hidden="true">1</span>분류</p>
        <div class="tier__chips">
          <TagPill
            v-for="c in FEED_CATEGORIES"
            :key="c.value"
            as="button"
            :pressed="category === c.value"
            @click="selectCategory(c.value)"
          >
            {{ c.label }}
          </TagPill>
        </div>
      </div>

      <div v-if="category" class="tier" role="group" aria-labelledby="tier-group">
        <p id="tier-group" class="tier__label"><span class="tier__no" aria-hidden="true">2</span>중분류</p>
        <div class="tier__chips tier__chips--scroll">
          <TagPill as="button" :pressed="!group" @click="selectGroup('')">{{ category }} 전체</TagPill>
          <TagPill
            v-for="name in groupChoices"
            :key="name"
            as="button"
            :pressed="group === name"
            @click="selectGroup(name)"
          >
            {{ name }}
          </TagPill>
        </div>
      </div>

      <div v-if="group" class="tier" role="group" aria-labelledby="tier-menu">
        <p id="tier-menu" class="tier__label"><span class="tier__no" aria-hidden="true">3</span>메뉴</p>
        <div class="tier__chips tier__chips--scroll">
          <TagPill as="button" :pressed="!state.menuId" @click="selectMenu(null)">{{ group }} 전체</TagPill>
          <TagPill
            v-for="menu in menuChoices"
            :key="menu.menuId"
            as="button"
            :pressed="state.menuId === menu.menuId"
            @click="selectMenu(menu.menuId)"
          >
            {{ menu.name }}
          </TagPill>
        </div>
      </div>

      <div v-if="symptomNames.length" class="tier" role="group" aria-labelledby="tier-symptom">
        <p id="tier-symptom" class="tier__label"><span class="tier__no" aria-hidden="true">4</span>증상</p>
        <div class="tier__chips">
          <TagPill
            v-for="name in symptomNames"
            :key="name"
            as="button"
            :pressed="state.symptoms.includes(name)"
            @click="toggleSymptom(name)"
          >
            {{ name }}
          </TagPill>
        </div>
      </div>

      <p v-if="hint" class="filters__hint">{{ hint }}</p>
    </section>

    <section class="results" aria-labelledby="results-title">
      <header ref="resultsHead" class="results__header">
        <div class="results__heading">
          <h2 id="results-title" class="results__title">{{ title }}</h2>
          <span v-if="!loading && !error && !(state.type === 'following' && !auth.isLoggedIn)" class="results__count">
            {{ range }}
          </span>
        </div>
        <PageSizePicker v-if="total > 0" :size="paging.size" @change="changeSize" />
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
          <li v-for="({ item, card }, i) in cards" :key="item.versionId" v-reveal="i">
            <article class="card">
              <div class="card__photo">
                <img v-if="card.photo" :src="card.photo" alt="" loading="lazy" />
                <span v-else class="card__menu-mark" aria-hidden="true">{{ item.menuName }}</span>
                <TagPill v-if="successBadge(item)" class="card__badge" :tone="successBadge(item).tone">
                  {{ successBadge(item).label }}
                </TagPill>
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

        <PaginationNav :page="paging.page" :count="pages" label="레시피 탐색 페이지" @change="onPageChange" />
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

/* 필터 (OVENOTE-167): 분류 → 메뉴 → 증상 한 줄씩 */
.filters {
  display: flex;
  flex-direction: column;
  padding: 8px 20px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.filters__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 8px 0 12px;
  border-bottom: 1px solid var(--color-line);
}

/* 데스크톱은 상단 서브 메뉴로 고른다 */
.scope {
  display: none;
  gap: 8px;
}

.path {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 0;
  font-size: var(--text-body);
}

.path__label {
  margin-right: 6px;
  color: var(--color-muted);
  font-size: var(--text-label);
}

.path__step {
  font-weight: 700;
}

.path__step--none {
  font-weight: 500;
  color: var(--color-muted);
}

.path__sep {
  color: var(--color-muted);
}

.path__reset {
  min-height: var(--touch-min);
  margin-left: 8px;
  padding: 0 4px;
  border: 0;
  background: none;
  color: var(--color-muted);
  font: inherit;
  font-size: var(--text-label);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.tier {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  padding: 14px 0;
}

.tier + .tier {
  border-top: 1px dashed var(--color-line);
}

.tier__label {
  display: inline-flex;
  flex: none;
  gap: 8px;
  align-items: center;
  width: 72px;
  min-height: 36px;
  margin: 0;
  font-size: var(--text-label);
  font-weight: 700;
}

.tier__no {
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--color-butter);
  font-size: 12px;
}

.tier__chips {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.filters__hint {
  margin: 0;
  padding: 12px 0 8px;
  color: var(--color-muted);
  font-size: var(--text-label);
}

.sort {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: var(--touch-min);
  padding: 0 8px;
  border-radius: var(--radius-12);
  font-size: var(--text-body);
  font-weight: 700;
  cursor: pointer;
}

.sort select {
  appearance: none;
  padding-right: 4px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  outline: none;
}

.sort:focus-within,
.path__reset:focus-visible,
.card__bookmark:focus-visible,
.search__clear:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.results {
  display: flex;
  flex-direction: column;
  gap: var(--space-24);
}

.results__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  scroll-margin-top: 96px; /* 쪽을 옮긴 뒤 위 메뉴(76px)에 가리지 않게 */
}

.results__heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
  min-width: 0;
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

  .scope {
    display: flex;
    flex-basis: 100%;
  }
}

@media (max-width: 767px) {
  .explore {
    padding-top: 28px;
  }

  .cards {
    grid-template-columns: minmax(0, 1fr);
  }

  .filters {
    padding: 4px 16px;
  }

  /* 좁으면 단계 이름을 위에, 칩을 아래에 */
  .tier {
    flex-direction: column;
    gap: 8px;
  }

  .tier__label {
    min-height: 0;
  }

  /* 메뉴 칩(제과 15개)은 가로로 밀어 본다 */
  .tier__chips--scroll {
    flex-wrap: nowrap;
    width: calc(100% + 32px);
    margin: 0 -16px;
    padding: 0 16px 4px;
    overflow-x: auto;
    scrollbar-width: none;
  }
}
</style>
