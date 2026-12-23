<!-- 나의 연구실: 내 베이킹 페이지 목록. Figma: v2 · lab / 나의 연구실 (1440 · 768 · 390)
     사이드바의 '전체·진행 중·완료'는 목록 위 필터로 합쳤다. 아래 '최근 베이킹 기록'은 내 버전 최신 3개 (OVENOTE-197). -->
<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import cookieFirst from '@/assets/images/characters/cookie/first-record.png'
// 사진 시트를 배너 최대 폭(430px)의 2배로 줄인 WebP (OVENOTE-52·53, 2.7MB → 55KB)
import heroCookies from '@/assets/images/photo-cookie-sheet.webp'
import LineIcon from '@/components/common/LineIcon.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PageSummaryCard from '@/components/page/PageSummaryCard.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import { pagesApi } from '@/api/pages'
import { PAGE_FILTERS, statusLabel } from '@/utils/bakingPage'
import { RECENT_RECORD_COUNT, recentRecord } from '@/utils/lab'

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

// '최근 베이킹 기록': 목록과 따로 불러오고, 기록이 없거나 실패하면 구역째 숨긴다
const records = ref([])

async function loadRecords() {
  try {
    const data = await pagesApi.listMyVersions({ size: RECENT_RECORD_COUNT })
    records.value = data.items.map(recentRecord)
  } catch {
    records.value = []
  }
}

function goCreate() {
  router.push({ name: 'page-create' })
}

onMounted(() => {
  load()
  loadRecords()
})
</script>

<template>
  <main class="lab">
    <PageHeading title="나의 연구실" />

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
          <li v-for="(item, i) in items" :key="item.pageId" v-reveal="i">
            <PageSummaryCard :item="item" />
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

    <section v-if="records.length" class="records" aria-labelledby="records-title">
      <h2 id="records-title" class="records__title">
        <LineIcon name="sparkles" :size="18" />
        최근 베이킹 기록
      </h2>
      <ul class="records__list">
        <li v-for="r in records" :key="r.versionId">
          <RouterLink class="record" :to="r.to">
            <img v-if="r.photo" class="record__photo" :src="r.photo" alt="" />
            <span v-else class="record__photo record__photo--empty" aria-hidden="true" />
            <span class="record__date">{{ r.date }}</span>
            <span class="record__main">
              <span class="record__title" :title="r.title">{{ r.title }}</span>
              <TagPill class="record__ver">{{ r.ver }}</TagPill>
            </span>
            <span class="record__change">
              <span class="record__date record__date--inline">{{ r.date }} · </span>{{ r.change }}
            </span>
            <LineIcon class="record__chevron" name="chevron-right" :size="20" />
          </RouterLink>
        </li>
      </ul>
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

/* Figma Recent: 제목 + 1022×73 줄 3개 (사진 64×48 · 12.10 | 제목 · ver · 바꾼 점 · >) */
.records {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

.records__title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 26px;
  line-height: 1.35;
}

.records__list {
  margin: 0;
  padding: 9px 25px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
  list-style: none;
}

.records__list li + li {
  border-top: 1px solid var(--color-line);
}

.record {
  display: grid;
  grid-template-columns: 64px auto minmax(0, 220px) minmax(0, 1fr) 20px;
  align-items: center;
  gap: 20px;
  min-height: 72px;
  padding: 12px 0;
  color: inherit;
  text-decoration: none;
}

.record:hover .record__title {
  color: var(--color-primary);
}

.record:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
  border-radius: var(--radius-12);
}

.record__photo {
  width: 64px;
  height: 48px;
  object-fit: cover;
  border-radius: 10px;
}

.record__photo--empty {
  background: var(--color-peach);
}

.record__date {
  padding-right: 20px;
  border-right: 1px solid var(--color-line);
  color: var(--color-muted);
  font-size: var(--text-body);
}

.record__date--inline {
  display: none;
}

.record__main {
  display: flex;
  align-items: center;
  gap: 20px;
  min-width: 0;
}

.record__title {
  overflow: hidden;
  font-weight: 700;
  font-size: var(--text-body);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.record__ver {
  flex: none;
}

.record__change {
  overflow: hidden;
  font-size: var(--text-body);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.record__chevron {
  color: var(--color-muted);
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

  /* Figma Mobile Recent: 사진 52×44 · [제목 ver] / [12.10 · 바꾼 점] · > */
  .records__title {
    font-size: 22px;
  }

  .records__list {
    padding: 9px 17px;
  }

  .record {
    grid-template-columns: 52px minmax(0, 1fr) 20px;
    grid-template-rows: auto auto;
    column-gap: 12px;
    row-gap: 2px;
  }

  .record__photo {
    grid-row: 1 / 3;
    width: 52px;
    height: 44px;
  }

  .record__date {
    display: none;
  }

  .record__date--inline {
    display: inline;
    padding: 0;
    border: 0;
    font-size: inherit;
  }

  .record__main {
    gap: 8px;
  }

  .record__change {
    grid-column: 2;
    color: var(--color-muted);
    font-size: var(--text-small);
  }

  .record__chevron {
    grid-column: 3;
    grid-row: 1 / 3;
  }
}
</style>
