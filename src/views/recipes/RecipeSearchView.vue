<!-- 기본 레시피 검색 (OVENOTE-144). API 명세 4-1 GET /recipes/?menuId&q
     Figma에 이 화면이 없어 레시피 탐색(v2 · explore)의 검색창·메뉴 칩·카드 형식을 따랐다.
     검색 상태는 주소(?menuId&q)에 남겨 뒤로 가기·새로고침에도 유지한다.
     메뉴 칩은 분류표(OVENOTE-173) 대분류 → 중분류 → 메뉴 순으로 좁힌다. 대분류·중분류는 화면에서만 고르고
     (레시피 API는 메뉴로만 거름) 메뉴가 골라져 있으면 그 메뉴의 자리에서 시작한다.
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
import { pagesApi } from '@/api/pages'
import { recipesApi } from '@/api/recipes'
import { MENU_CATEGORIES, UNGROUPED, groupsIn, menusIn } from '@/utils/menuTaxonomy'
import { prefersReducedMotion } from '@/utils/motion'
import { pageCount, parsePaging, rangeText, toPagingQuery } from '@/utils/paging'
import {
  RECIPE_QUERY_MAX,
  parseRecipeQuery,
  recipeEmptyText,
  recipeMeta,
  recipeResultsTitle,
  recipeSource,
  toRecipeQuery,
} from '@/utils/recipe'

const route = useRoute()
const router = useRouter()

const menus = ref([])
const state = computed(() => parseRecipeQuery(route.query))
const paging = computed(() => parsePaging(route.query))
const searchText = ref(state.value.q)
const selectedMenu = computed(() => menus.value.find((m) => String(m.menuId) === state.value.menuId))
const menuName = computed(() => selectedMenu.value?.name ?? '')

// 분류표 칩 (OVENOTE-173)
const pick = ref({ category: '', group: '' })
const categories = computed(() => MENU_CATEGORIES.filter((c) => menus.value.some((m) => m.category === c)))
const category = computed(() => selectedMenu.value?.category ?? pick.value.category)
const group = computed(() => (selectedMenu.value ? selectedMenu.value.group || UNGROUPED : pick.value.group))
const groupChoices = computed(() => groupsIn(menus.value, category.value))
const menuChoices = computed(() => (group.value ? menusIn(menus.value, category.value, group.value) : []))

function selectCategory(value) {
  if (value === category.value) return
  pick.value = { category: value, group: '' }
  if (state.value.menuId) update({ menuId: '' })
}

function selectGroup(value) {
  if (value === group.value) return
  pick.value = { category: category.value, group: value }
  if (state.value.menuId) update({ menuId: '' })
}

function selectMenu(menuId) {
  pick.value = { category: category.value, group: group.value }
  update({ menuId })
}

const items = ref([])
const total = ref(0)
const loading = ref(true)
const error = ref('')
const pages = computed(() => pageCount(total.value, paging.value.size))
const range = computed(() => rangeText({ ...paging.value, total: total.value }))
let request = 0 // 조건을 빠르게 바꿨을 때 마지막 요청만 반영

const title = computed(() => recipeResultsTitle({ menuName: menuName.value, q: state.value.q }))

async function load() {
  const current = ++request
  const { page, size } = paging.value
  loading.value = true
  error.value = ''
  try {
    const data = await recipesApi.list({ ...state.value, page, size })
    if (current !== request) return
    items.value = data.items
    total.value = data.total
  } catch (err) {
    if (current !== request) return
    // 주소의 쪽 번호가 범위를 넘으면 1쪽으로
    if (err?.response?.status === 404 && page > 1) {
      goPage(1, { replace: true })
      return
    }
    items.value = []
    error.value = '기본 레시피를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    if (current === request) loading.value = false
  }
}

// 검색·메뉴가 바뀌면 1쪽부터. 보는 개수는 그대로 둔다
function update(changes) {
  router.replace({
    name: 'recipes',
    query: { ...toRecipeQuery({ ...state.value, ...changes }), ...toPagingQuery({ page: 1, size: paging.value.size }) },
  })
}

// 쪽을 옮기면 뒤로 가기로 앞 쪽에 돌아올 수 있게 기록을 남긴다
function goPage(page, { replace = false } = {}) {
  const query = { ...toRecipeQuery(state.value), ...toPagingQuery({ page, size: paging.value.size }) }
  router[replace ? 'replace' : 'push']({ name: 'recipes', query })
}

function changeSize(size) {
  router.replace({ name: 'recipes', query: { ...toRecipeQuery(state.value), ...toPagingQuery({ page: 1, size }) } })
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

function onSearch() {
  update({ q: searchText.value })
}

function clearSearch() {
  searchText.value = ''
  update({ q: '' })
}

watch(
  () => route.query,
  () => {
    searchText.value = state.value.q
    load()
  },
)

onMounted(async () => {
  load()
  try {
    menus.value = await pagesApi.listMenus()
  } catch {
    // 메뉴 칩 없이도 검색은 된다
  }
})
</script>

<template>
  <main class="recipes">
    <PageHeading
      :crumbs="[{ label: '레시피 탐색', to: { name: 'explore' } }, { label: '기본 레시피' }]"
      title="어떤 레시피로 시작할까요?"
    />

    <form class="search" role="search" @submit.prevent="onSearch">
      <LineIcon name="search" :size="22" />
      <label class="visually-hidden" for="recipe-search">레시피 이름, 메뉴, 채널 검색</label>
      <input
        id="recipe-search"
        v-model="searchText"
        class="search__input"
        type="search"
        :maxlength="RECIPE_QUERY_MAX"
        placeholder="레시피 이름, 메뉴, 채널 검색"
        enterkeyhint="search"
      />
      <button v-if="state.q" class="search__clear" type="button" aria-label="검색어 지우기" @click="clearSearch">
        <LineIcon name="close" :size="18" />
      </button>
    </form>

    <div v-if="menus.length" class="tiers">
      <div class="tier" role="group" aria-labelledby="recipe-tier-category">
        <p id="recipe-tier-category" class="tier__label">분류</p>
        <div class="menus">
          <TagPill as="button" :pressed="!category" @click="selectCategory('')">전체</TagPill>
          <TagPill
            v-for="c in categories"
            :key="c"
            as="button"
            :pressed="category === c"
            @click="selectCategory(c)"
          >
            {{ c }}
          </TagPill>
        </div>
      </div>
      <div v-if="category" class="tier" role="group" aria-labelledby="recipe-tier-group">
        <p id="recipe-tier-group" class="tier__label">중분류</p>
        <div class="menus">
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
      <div v-if="group" class="tier" role="group" aria-labelledby="recipe-tier-menu">
        <p id="recipe-tier-menu" class="tier__label">메뉴</p>
        <div class="menus">
          <TagPill as="button" :pressed="!state.menuId" @click="selectMenu('')">{{ group }} 전체</TagPill>
          <TagPill
            v-for="menu in menuChoices"
            :key="menu.menuId"
            as="button"
            :pressed="state.menuId === String(menu.menuId)"
            @click="selectMenu(menu.menuId)"
          >
            {{ menu.name }}
          </TagPill>
        </div>
      </div>
    </div>

    <section class="results" aria-labelledby="recipe-results-title">
      <header ref="resultsHead" class="results__header">
        <div class="results__heading">
          <h2 id="recipe-results-title" class="results__title">{{ title }}</h2>
          <span v-if="!loading && !error" class="results__count">{{ range }}</span>
        </div>
        <PageSizePicker v-if="total > 0" :size="paging.size" @change="changeSize" />
      </header>

      <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>
      <p v-else-if="error" class="error" role="alert">{{ error }}</p>

      <div v-else-if="!items.length" class="empty">
        <img class="empty__character" :src="cookieNoResults" alt="" />
        <p class="empty__title">{{ recipeEmptyText(state) }}</p>
        <PillButton v-if="state.q || state.menuId" variant="surface" :arrow="false" @click="update({ menuId: '', q: '' })">
          전체 레시피 보기
        </PillButton>
      </div>

      <template v-else>
        <ul class="cards">
          <li v-for="(recipe, i) in items" :key="recipe.recipeId" v-reveal="i">
            <article class="card">
              <p class="card__tags">
                <TagPill>{{ recipe.menuName || '기타' }}</TagPill>
                <TagPill v-if="!recipe.verified" tone="butter">검수 전</TagPill>
              </p>
              <h3 class="card__title">
                <RouterLink class="card__link" :to="{ name: 'recipe-detail', params: { recipeId: recipe.recipeId } }">
                  {{ recipe.title }}
                </RouterLink>
              </h3>
              <p v-if="recipeMeta(recipe)" class="card__meta">{{ recipeMeta(recipe) }}</p>
              <hr class="card__rule" />
              <p class="card__source">출처 · {{ recipeSource(recipe) }}</p>
            </article>
          </li>
        </ul>

        <PaginationNav :page="paging.page" :count="pages" label="기본 레시피 페이지" @change="onPageChange" />
      </template>
    </section>
  </main>
</template>

<style scoped>
.recipes {
  display: flex;
  flex-direction: column;
  gap: 24px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 48px;
}

/* 레시피 탐색(Figma Action / 검색)과 같은 검색창 */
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

.search__clear:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.tiers {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tier {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  align-items: start;
  gap: 12px;
}

.tier__label {
  margin: 0;
  padding-top: 8px;
  color: var(--color-muted);
  font-size: var(--text-small);
  font-weight: 700;
}

.menus {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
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
  font-size: var(--text-label);
  color: var(--color-muted);
}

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

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 32px 16px;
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
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .recipes {
    padding-top: 24px;
  }

  .cards {
    grid-template-columns: minmax(0, 1fr);
  }

  /* 모바일: 단계 이름은 위로, 칩은 한 줄 가로 스크롤 (레시피 탐색과 같음) */
  .tier {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }

  .tier__label {
    padding-top: 0;
  }

  .menus {
    flex-wrap: nowrap;
    overflow-x: auto;
    margin: 0 calc(var(--gutter) * -1);
    padding: 0 var(--gutter) 4px;
    scrollbar-width: none;
  }

  .menus > * {
    flex: none;
  }
}
</style>
