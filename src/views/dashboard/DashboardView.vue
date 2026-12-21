<!-- 대시보드. Figma: v2 · dashboard / 꾸준히 구운 만큼, 쌓인 변화 (1440 · 390)
     목표 달성도는 AI 점수가 아니라 버전마다 남긴 별점(docs AI 설계안·API 명세 v0.2). 페이지별 기록 줄을 누르면 그 페이지의 그래프·배합표로 바뀐다
     OVENOTE-163: 몽실이와 나눈 대화 중 저장한 것의 AI 요약(최근 3개)을 '저장한 몽실이 대화'로 보여 준다 -->
<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import cookieFirst from '@/assets/images/characters/cookie/first-record.png'
import mongsilTalking from '@/assets/images/characters/mongsil/talking.png'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import { chatApi } from '@/api/chat'
import { dashboardApi } from '@/api/dashboard'
import { useAuthStore } from '@/stores/auth'
import { ingredientTable, ratingBars, savedChatItems, savedChatMore, statCards } from '@/utils/dashboard'

const TITLE = '꾸준히 구운 만큼, 쌓인 변화'
const crumbs = [{ label: '나의 연구실', to: { name: 'lab' } }, { label: TITLE }]

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const data = ref(null)
const loading = ref(true) // 처음 불러올 때
const switching = ref(false) // 페이지를 바꿔 불러올 때 (이전 내용은 그대로 둔다)
const error = ref('')
const switchError = ref('')

const lead = computed(() => {
  const nickname = auth.user?.nickname
  return nickname ? `${nickname}님의 베이킹 데이터를 한눈에 확인해요.` : '나의 베이킹 데이터를 한눈에 확인해요.'
})
const cards = computed(() => statCards(data.value?.stats))
const pages = computed(() => data.value?.pages ?? [])
const focus = computed(() => data.value?.focus ?? null)
const bars = computed(() => ratingBars(focus.value?.ratings))
const table = computed(() => ingredientTable(focus.value?.ingredientChanges))
const savedChats = computed(() => savedChatItems(data.value?.savedChats))
const savedMore = computed(() => savedChatMore(data.value?.savedChatCount, savedChats.value.length))

const unsavingId = ref(null)
const savedError = ref('')

// 저장 취소 → 저장한 대화 목록만 다시 받는다 (그래프는 그대로)
async function unsaveChat(chat) {
  if (unsavingId.value) return
  if (!window.confirm(`'${chat.title}' 대화를 저장 목록에서 뺄까요? 다시 볼 수 없어요.`)) return
  unsavingId.value = chat.sessionId
  savedError.value = ''
  try {
    await chatApi.unsaveSession(chat.sessionId)
    const next = await dashboardApi.get({ pageId: focus.value?.pageId })
    data.value = { ...data.value, savedChats: next.savedChats, savedChatCount: next.savedChatCount }
  } catch {
    savedError.value = '저장 목록에서 빼지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    unsavingId.value = null
  }
}

function queryPageId() {
  const id = Number(route.query.pageId)
  return Number.isInteger(id) && id > 0 ? id : undefined
}

let requestId = 0 // 줄을 빠르게 바꿔 눌러도 마지막 요청 결과만 반영

async function load(pageId, { initial = false } = {}) {
  const id = ++requestId
  if (initial) loading.value = true
  else switching.value = true
  error.value = ''
  switchError.value = ''
  try {
    const next = await dashboardApi.get({ pageId })
    if (id !== requestId) return
    data.value = next
  } catch (e) {
    if (id !== requestId) return
    if (pageId && e?.response?.status === 404) {
      // 지워졌거나 남의 페이지 주소 → 기본(가장 최근에 구운 페이지)으로
      router.replace({ query: {} })
      return load(undefined, { initial })
    }
    if (initial || !data.value) error.value = '대시보드를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    else switchError.value = '이 페이지의 기록을 불러오지 못했어요. 다시 눌러 주세요.'
  } finally {
    if (id === requestId) {
      loading.value = false
      switching.value = false
    }
  }
}

function selectPage(pageId) {
  if (focus.value?.pageId === pageId && !switchError.value) return
  router.replace({ query: { pageId } }) // 새로고침해도 고른 페이지 유지
  load(pageId)
}

onMounted(() => load(queryPageId(), { initial: true }))
</script>

<template>
  <main class="dashboard">
    <PageHeading :crumbs="crumbs" :title="TITLE" :lead="lead" />

    <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>
    <div v-else-if="error" class="load-error">
      <p class="error" role="alert">{{ error }}</p>
      <PillButton variant="surface" :arrow="false" @click="load(queryPageId(), { initial: true })">다시 불러오기</PillButton>
    </div>

    <template v-else>
      <!-- Figma Baking statistics: 3장, 간격 16 -->
      <ul class="stats" aria-label="베이킹 통계">
        <li v-for="card in cards" :key="card.key" class="stat">
          <p class="stat__label">{{ card.label }}</p>
          <p class="stat__value">{{ card.value }}</p>
          <p class="stat__note">{{ card.note }}</p>
        </li>
      </ul>

      <div class="columns">
        <!-- Figma 초코칩 쿠키 · 목표 달성도 (760) -->
        <section class="panel goal" aria-labelledby="goal-title" :aria-busy="switching">
          <div class="panel__head">
            <h2 id="goal-title" class="panel__title">
              {{ focus ? `${focus.title} · 목표 달성도` : '목표 달성도' }}
            </h2>
            <RouterLink
              v-if="focus"
              class="panel__link"
              :to="{ name: 'page-detail', params: { pageId: focus.pageId } }"
            >
              페이지 보기
            </RouterLink>
          </div>
          <p v-if="focus?.goal" class="goal__target">목표 · {{ focus.goal }}</p>

          <div v-if="!focus" class="empty">
            <img class="empty__character" :src="cookieFirst" alt="" />
            <p class="empty__title">아직 베이킹 페이지가 없어요.</p>
            <p class="empty__lead">페이지를 만들고 버전을 기록하면 별점이 그래프로 쌓여요.</p>
            <PillButton @click="router.push({ name: 'page-create' })">새 베이킹 페이지</PillButton>
          </div>
          <div v-else-if="!bars.length" class="empty">
            <p class="empty__title">아직 기록한 버전이 없어요.</p>
            <PillButton @click="router.push({ name: 'version-create', params: { pageId: focus.pageId } })">
              첫 기록 남기기
            </PillButton>
          </div>
          <template v-else>
            <ol class="graph" :class="{ 'is-dim': switching }">
              <li v-for="bar in bars" :key="bar.versionId" class="graph__item">
                <RouterLink
                  class="graph__link"
                  :to="{ name: 'version-detail', params: { versionId: bar.versionId } }"
                  :aria-label="bar.ariaLabel"
                >
                  <span class="graph__score" aria-hidden="true">{{ bar.label }}</span>
                  <span
                    class="graph__bar"
                    :class="{ 'graph__bar--empty': bar.rating === null, 'graph__bar--overcome': bar.overcome }"
                    :style="{ height: `${bar.height}px` }"
                    aria-hidden="true"
                  />
                  <span class="graph__ver" aria-hidden="true">ver.{{ bar.versionNo }}</span>
                </RouterLink>
              </li>
            </ol>
            <p class="panel__caption">버전마다 남긴 별점(1~5)이에요. 별 5개를 받으면 극복 완료!</p>
          </template>
          <p v-if="switchError" class="error" role="alert">{{ switchError }}</p>
        </section>

        <!-- Figma 페이지별 기록 (416): 메뉴 · 버전 -->
        <section class="panel records" aria-labelledby="records-title">
          <h2 id="records-title" class="panel__title">페이지별 기록</h2>
          <p v-if="!pages.length" class="panel__caption">페이지를 만들면 여기에 모여요.</p>
          <div v-else class="table-wrap table-wrap--records">
            <table class="table">
              <thead>
                <tr>
                  <th scope="col">메뉴</th>
                  <th scope="col" class="num">버전</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in pages" :key="p.pageId" :class="{ 'is-selected': focus?.pageId === p.pageId }">
                  <td>
                    <button
                      type="button"
                      class="record"
                      :aria-pressed="focus?.pageId === p.pageId"
                      @click="selectPage(p.pageId)"
                    >
                      <span class="record__menu">
                        {{ p.menu.name }}
                        <TagPill v-if="p.overcome" class="record__badge" tone="butter">극복</TagPill>
                      </span>
                      <span v-if="p.title !== p.menu.name" class="record__title">{{ p.title }}</span>
                    </button>
                  </td>
                  <td class="num">{{ p.versionCount }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="pages.length > 1" class="panel__caption">줄을 누르면 그 페이지의 그래프와 배합표를 보여 줘요.</p>
        </section>
      </div>

      <!-- Figma 버전별 재료 배합 변화 (1200): 재료 · ver.2 · ver.3 -->
      <section v-if="focus" class="panel" aria-labelledby="mix-title" :aria-busy="switching">
        <h2 id="mix-title" class="panel__title">버전별 재료 배합 변화</h2>
        <p v-if="!table.rows.length" class="panel__caption">버전에 재료를 적으면 버전마다 어떻게 바뀌었는지 보여 드려요.</p>
        <template v-else>
          <div class="table-wrap" :class="{ 'is-dim': switching }">
            <table class="table table--mix">
              <thead>
                <tr>
                  <th scope="col">재료</th>
                  <th v-for="no in table.columns" :key="no" scope="col">ver.{{ no }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in table.rows" :key="row.name">
                  <th scope="row">{{ row.name }}</th>
                  <td v-for="(cell, i) in row.cells" :key="i" :class="{ 'is-changed': cell.changed }">
                    {{ cell.text }}<span v-if="cell.change" class="mix__change"> {{ cell.change }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="panel__caption">
            괄호 안은 바로 앞 버전과 비교한 변화예요.<template v-if="table.hidden">
              최근 {{ table.columns.length }}개 버전만 보여 줘요.</template
            >
          </p>
        </template>
      </section>

      <!-- 저장한 몽실이 대화 (OVENOTE-163): 챗봇 화면에서 [대화 저장]을 누른 대화의 AI 요약 -->
      <section class="panel chats" aria-labelledby="chats-title">
        <div class="panel__head">
          <h2 id="chats-title" class="panel__title">저장한 몽실이 대화</h2>
          <RouterLink class="panel__link" :to="{ name: 'ai-baking' }">몽실이와 이야기하기</RouterLink>
        </div>
        <div v-if="!savedChats.length" class="chats__empty">
          <img class="chats__character" :src="mongsilTalking" alt="" />
          <p class="panel__caption">
            몽실이와 나눈 대화는 화면을 나가면 사라져요. 남기고 싶은 대화는 [대화 저장]을 누르면 요약해서 여기에 모아 둘게요.
          </p>
        </div>
        <ul v-else class="chats__list">
          <li v-for="chat in savedChats" :key="chat.sessionId" class="chat-card">
            <h3 class="chat-card__title">{{ chat.title }}</h3>
            <p v-if="chat.summary" class="chat-card__summary">{{ chat.summary }}</p>
            <p class="chat-card__meta">{{ chat.meta }}</p>
            <div class="chat-card__actions">
              <RouterLink
                v-if="chat.versionId"
                class="chat-card__link"
                :to="{ name: 'version-detail', params: { versionId: chat.versionId } }"
              >
                함께 본 기록
              </RouterLink>
              <button
                type="button"
                class="chat-card__remove"
                :disabled="unsavingId === chat.sessionId"
                @click="unsaveChat(chat)"
              >
                {{ unsavingId === chat.sessionId ? '빼는 중…' : '저장 취소' }}
              </button>
            </div>
          </li>
        </ul>
        <p v-if="savedMore" class="panel__caption">{{ savedMore }}</p>
        <p v-if="savedError" class="error" role="alert">{{ savedError }}</p>
      </section>

      <!-- Figma 기록이 쌓일수록 선명해져요 -->
      <section class="message" aria-labelledby="message-title">
        <h2 id="message-title" class="message__title">기록이 쌓일수록 선명해져요</h2>
        <p class="message__lead">같은 조건을 유지한 시도를 함께 비교하면 다음 실험의 방향을 찾기 쉬워져요.</p>
      </section>
    </template>
  </main>
</template>

<style scoped>
/* Figma 1440: 콘텐츠 1200, 제목 아래 28 · 구역 간격 28 */
.dashboard {
  display: flex;
  flex-direction: column;
  gap: 28px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 48px;
}

/* ---- 통계 카드 (389 × 172, 안쪽 여백 25) */
.stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-16);
  margin: 0;
  padding: 0;
  list-style: none;
}

.stat {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.stat__label,
.stat__note {
  margin: 0;
  font-size: var(--text-label);
  line-height: 1.45;
}

.stat__label {
  font-weight: 700;
}

.stat__note {
  color: var(--color-muted);
}

.stat__value {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 44px;
  line-height: 50px;
  color: var(--color-primary);
}

/* ---- 2열: 760 : 416, 간격 24 */
.columns {
  display: grid;
  grid-template-columns: minmax(0, 760fr) minmax(0, 416fr);
  gap: var(--space-24);
  align-items: start;
}

.panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
  min-width: 0;
  padding: 24px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.panel__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-12);
}

.panel__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 26px;
  line-height: 1.25;
  word-break: keep-all;
  overflow-wrap: anywhere;
}

.panel__link {
  flex: none;
  font-size: var(--text-label);
  font-weight: 500;
}

.panel__caption {
  margin: 0;
  font-size: var(--text-small);
  line-height: 1.5;
  color: var(--color-muted);
  word-break: keep-all;
}

.goal__target {
  margin: -8px 0 0;
  font-size: var(--text-label);
  line-height: var(--leading-body);
  word-break: keep-all;
}

/* ---- 목표 달성도 그래프 (712 × 166, 막대 최대 108) */
.graph {
  display: flex;
  align-items: flex-end;
  gap: 28px;
  min-height: 166px;
  margin: 0;
  padding: 0 0 4px;
  overflow-x: auto;
  list-style: none;
}

.graph__item {
  flex: 1 1 0;
  min-width: 56px;
  max-width: 220px;
}

.graph__link {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  color: inherit;
  text-align: center;
  text-decoration: none;
  border-radius: var(--radius-12);
}

.graph__link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.graph__score {
  font-weight: 700;
  font-size: 16px;
  line-height: 22px;
}

.graph__bar {
  display: block;
  border-radius: var(--radius-12) var(--radius-12) 4px 4px;
  background: var(--color-peach);
  transition: background 0.15s;
}

.graph__link:hover .graph__bar {
  background: var(--color-butter);
}

.graph__bar--overcome {
  background: var(--color-butter);
}

.graph__bar--empty {
  border: 1px dashed var(--color-line);
  background: transparent;
}

.graph__ver {
  font-size: var(--text-label);
  line-height: 20px;
  color: var(--color-muted);
}

/* ---- 표 (머리글 46 · 줄 47, 칸 안쪽 12) */
.table-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
}

.table-wrap--records {
  max-height: 380px;
  overflow-y: auto;
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-body);
  line-height: 23px;
}

.table th,
.table td {
  padding: 12px;
  border-bottom: 1px solid var(--color-line);
  text-align: left;
  vertical-align: middle;
}

.table tbody tr:last-child > * {
  border-bottom: 0;
}

.table thead th {
  position: sticky;
  top: 0;
  background: var(--color-peach);
  font-size: var(--text-label);
  font-weight: 700;
  line-height: 22px;
}

.table tbody th {
  font-weight: 700;
}

.table .num {
  width: 30%;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

/* 1440: 재료 · ver · ver 세 칸 같은 폭 (384) */
.table--mix th,
.table--mix td {
  width: 33.33%;
}

.mix__change {
  white-space: nowrap;
}

.table--mix .is-changed {
  font-weight: 700;
  color: var(--color-primary);
}

.records tr.is-selected > * {
  background: var(--color-sage);
}

.record {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  width: 100%;
  min-height: var(--touch-min);
  justify-content: center;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.record:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 4px;
  border-radius: 4px;
}

.record__menu {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-weight: 500;
}

.record__title {
  font-size: var(--text-small);
  line-height: 1.4;
  color: var(--color-muted);
  word-break: keep-all;
  overflow-wrap: anywhere;
}

.record:hover .record__menu {
  text-decoration: underline;
}

.is-dim {
  opacity: 0.5;
  transition: opacity 0.15s;
}

/* ---- 빈 상태 */
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 24px;
  border: 1px dashed var(--color-line);
  border-radius: var(--radius-20);
  text-align: center;
}

.empty__character {
  width: 96px;
  height: auto;
}

.empty__title {
  margin: 0;
  font-size: var(--text-h3);
  font-weight: 700;
}

.empty__lead {
  margin: 0 0 8px;
  font-size: var(--text-body);
  line-height: var(--leading-body);
  word-break: keep-all;
}

/* ---- 저장한 몽실이 대화 (OVENOTE-163): 카드 3열, 좁으면 한 줄씩 */
.chats__empty {
  display: flex;
  gap: var(--space-16);
  align-items: center;
}

.chats__character {
  flex: none;
  width: 72px;
  height: 72px;
  object-fit: contain;
}

.chats__list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-16);
  margin: 0;
  padding: 0;
  list-style: none;
}

.chat-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 18px;
  border-radius: var(--radius-12);
  background: var(--color-cream);
}

.chat-card__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 20px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.chat-card__summary {
  flex: 1;
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
  overflow-wrap: anywhere;
}

.chat-card__meta {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
}

.chat-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  align-items: center;
}

.chat-card__link {
  color: var(--color-primary);
  font-size: var(--text-label);
  font-weight: 700;
}

.chat-card__remove {
  min-height: var(--touch-min);
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-muted);
  font: inherit;
  font-size: var(--text-label);
  text-decoration: underline;
  cursor: pointer;
}

.chat-card__remove:disabled {
  cursor: default;
  opacity: 0.6;
}

.chat-card__link:focus-visible,
.chat-card__remove:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* ---- 하단 메시지 (안쪽 20) */
.message {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 20px;
  border-radius: var(--radius-20);
  background: var(--color-sage);
}

.message__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 26px;
  line-height: 33px;
}

.message__lead {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
  word-break: keep-all;
}

.status,
.error {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.error {
  color: var(--color-red);
}

.load-error {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-12);
}

@media (max-width: 1199px) {
  .columns,
  .chats__list {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* Figma 390: 통계 카드 111 폭 3열(안쪽 13, 설명 숨김), 그래프 막대 90 · 간격 16 */
@media (max-width: 767px) {
  .stats {
    gap: 8px;
  }

  .stat {
    gap: 8px;
    padding: 16px 13px;
  }

  .stat__label {
    font-size: var(--text-small);
  }

  .stat__value {
    font-size: 36px;
    line-height: 43px;
  }

  .stat__note {
    display: none;
  }

  .graph {
    gap: 16px;
  }

  .panel {
    padding: 20px;
  }

  /* Figma 390: 칸이 좁아 변화량은 다음 줄로 */
  .mix__change {
    display: block;
  }
}
</style>
