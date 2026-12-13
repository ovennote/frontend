<!-- 나의 연구실: 내 베이킹 페이지 목록. Figma: v2 · lab / 나의 연구실 (1440 · 768 · 390)
     사이드바의 '전체·진행 중·완료'는 목록 위 필터로 합쳤고, '최근 베이킹 기록'은 버전 화면(OVENOTE-72) 이후에 붙인다. -->
<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import cookieFirst from '@/assets/images/characters/cookie/first-record.png'
import heroCookies from '@/assets/images/photo-cookie.png'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import { pagesApi } from '@/api/pages'
import { PAGE_FILTERS, formatDate, statusLabel } from '@/utils/bakingPage'

const PAGE_SIZE = 12

const router = useRouter()

const filter = ref('')
const items = ref([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const loadingMore = ref(false)
const error = ref('')

let requestId = 0 // 탭을 빨리 바꿔도 마지막 요청 결과만 보이게

async function load({ more = false } = {}) {
  const id = ++requestId
  const nextPage = more ? page.value + 1 : 1
  if (more) loadingMore.value = true
  else loading.value = true
  error.value = ''
  try {
    const data = await pagesApi.listMyPages({ page: nextPage, size: PAGE_SIZE, status: filter.value })
    if (id !== requestId) return
    items.value = more ? [...items.value, ...data.items] : data.items
    total.value = data.total
    page.value = data.page
  } catch {
    if (id === requestId) error.value = '페이지 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    if (id === requestId) {
      loading.value = false
      loadingMore.value = false
    }
  }
}

function selectFilter(value) {
  if (filter.value === value) return
  filter.value = value
  load()
}

function goCreate() {
  router.push({ name: 'page-create' })
}

onMounted(load)
</script>

<template>
  <main class="lab">
    <PageHeading eyebrow="MY LAB" title="나의 연구실" lead="같은 메뉴의 시도를 페이지 하나에 모아 두고, 버전마다 바뀐 점을 기록해요." />

    <section class="banner" aria-labelledby="banner-title">
      <div class="banner__copy">
        <h2 id="banner-title" class="banner__headline">작은 시도를 모아,<br />나만의 레시피로.</h2>
        <p class="banner__lead">오늘의 변화가 다음 베이킹의 힌트가 돼요.</p>
        <PillButton @click="goCreate">새 베이킹 페이지</PillButton>
      </div>
      <img class="banner__photo" :src="heroCookies" alt="" />
    </section>

    <section class="pages" aria-labelledby="pages-title">
      <div class="pages__head">
        <h2 id="pages-title" class="pages__title">나의 베이킹 페이지</h2>
        <div class="pages__filters" role="group" aria-label="진행 상태로 보기">
          <TagPill
            v-for="f in PAGE_FILTERS"
            :key="f.value"
            as="button"
            :pressed="filter === f.value"
            @click="selectFilter(f.value)"
          >
            {{ f.label }}
          </TagPill>
        </div>
      </div>

      <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>
      <p v-else-if="error" class="error" role="alert">{{ error }}</p>

      <div v-else-if="!items.length" class="empty">
        <img class="empty__character" :src="cookieFirst" alt="" />
        <p class="empty__title">{{ filter ? `${statusLabel(filter)}인 페이지가 없어요.` : '아직 베이킹 페이지가 없어요.' }}</p>
        <p v-if="!filter" class="empty__lead">구워 보고 싶은 메뉴로 첫 페이지를 만들어 보세요.</p>
      </div>

      <template v-else>
        <ul class="cards">
          <li v-for="item in items" :key="item.pageId">
            <RouterLink class="card" :to="{ name: 'page-detail', params: { pageId: item.pageId } }">
              <div class="card__photo">
                <img v-if="item.coverImageUrl" :src="item.coverImageUrl" alt="" />
                <span v-else class="card__menu-mark" aria-hidden="true">{{ item.menu.name }}</span>
                <TagPill class="card__status" :tone="item.status === 'done' ? 'butter' : 'sage'">
                  {{ statusLabel(item.status) }}
                </TagPill>
              </div>
              <div class="card__body">
                <h3 class="card__title">{{ item.title }}</h3>
                <p class="card__meta">{{ item.menu.name }} · 버전 {{ item.versionCount }}개</p>
                <p v-if="item.goal" class="card__goal">{{ item.goal }}</p>
                <p class="card__date">{{ formatDate(item.createdAt) }} 시작</p>
              </div>
            </RouterLink>
          </li>
        </ul>
        <PillButton
          v-if="items.length < total"
          class="pages__more"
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
.lab {
  display: flex;
  flex-direction: column;
  gap: 40px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 48px;
}

/* Figma Banner 1072×296: 문구 + 노트 사진 */
.banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-24);
  padding: 40px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-28);
  background: var(--color-peach);
}

.banner__copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-16);
}

.banner__headline {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 36px;
  line-height: 1.25;
}

.banner__lead {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.banner__photo {
  width: min(430px, 45%);
  aspect-ratio: 430 / 220;
  object-fit: cover;
  border-radius: var(--radius-20);
  transform: rotate(-1.5deg);
}

.pages {
  display: flex;
  flex-direction: column;
  gap: var(--space-24);
}

.pages__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-16) 28px;
}

.pages__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 30px;
  line-height: 1.25;
}

.pages__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pages__more {
  align-self: center;
}

/* Figma Cards: 341 폭 3열, 간격 24 */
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

.card__status {
  position: absolute;
  top: 14px;
  left: 14px;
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

.error {
  color: var(--color-red);
}

@media (max-width: 1199px) {
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .banner {
    flex-direction: column;
    align-items: stretch;
    padding: var(--space-24);
  }

  .banner__headline {
    font-size: 28px;
  }

  .banner__photo {
    width: 100%;
  }

  .cards {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
