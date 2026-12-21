<!-- 대시보드: 내 베이킹 전체 현황 (OVENOTE-169)
     노트 하나의 목표 달성도 그래프·재료 배합 변화표는 노트(페이지) 상세로 옮기고, 여기서는 사용자 전반을 요약한다.
     통계 4장 · 최근 6개월 기록 · 이어서 구울 노트 · 자주 만난 증상 · 자주 바꾼 조건 · 받은 반응 · 레시피북 · 저장한 몽실이 대화
     처음 구성은 Figma: v2 · dashboard / 꾸준히 구운 만큼, 쌓인 변화 -->
<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import cookieFirst from '@/assets/images/characters/cookie/first-record.png'
import mongsilTalking from '@/assets/images/characters/mongsil/talking.png'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import { chatApi } from '@/api/chat'
import { dashboardApi } from '@/api/dashboard'
import { useAuthStore } from '@/stores/auth'
import {
  activityBars,
  activitySummary,
  changeHint,
  changeRows,
  continuePages,
  reactionItems,
  savedChatItems,
  savedChatMore,
  statCards,
  symptomRows,
} from '@/utils/dashboard'

const TITLE = '꾸준히 구운 만큼, 쌓인 변화'
const crumbs = [{ label: '대시보드' }]

const router = useRouter()
const auth = useAuthStore()

const data = ref(null)
const loading = ref(true)
const error = ref('')

const lead = computed(() => {
  const nickname = auth.user?.nickname
  return nickname ? `${nickname}님의 베이킹 전체를 한눈에 확인해요.` : '나의 베이킹 전체를 한눈에 확인해요.'
})
const overview = computed(() => data.value?.overview ?? null)
const cards = computed(() => statCards(data.value?.stats, overview.value))
const hasPages = computed(() => (data.value?.pages ?? []).length > 0)
const months = computed(() => activityBars(overview.value?.activity))
const monthsSummary = computed(() => activitySummary(overview.value?.activity))
const continues = computed(() => continuePages(data.value?.pages))
const symptoms = computed(() => symptomRows(overview.value?.symptoms))
const changes = computed(() => changeRows(overview.value?.changes))
const changesHint = computed(() => changeHint(overview.value?.changes))
const reactions = computed(() => reactionItems(overview.value?.reactions))
const book = computed(() => overview.value?.recipeBook ?? { count: 0, recent: [] })
const savedChats = computed(() => savedChatItems(data.value?.savedChats))
const savedMore = computed(() => savedChatMore(data.value?.savedChatCount, savedChats.value.length))

const unsavingId = ref(null)
const savedError = ref('')

// 저장 취소 → 저장한 대화 목록만 다시 받는다
async function unsaveChat(chat) {
  if (unsavingId.value) return
  if (!window.confirm(`'${chat.title}' 대화를 저장 목록에서 뺄까요? 다시 볼 수 없어요.`)) return
  unsavingId.value = chat.sessionId
  savedError.value = ''
  try {
    await chatApi.unsaveSession(chat.sessionId)
    const next = await dashboardApi.get()
    data.value = { ...data.value, savedChats: next.savedChats, savedChatCount: next.savedChatCount }
  } catch {
    savedError.value = '저장 목록에서 빼지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    unsavingId.value = null
  }
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    data.value = await dashboardApi.get()
  } catch {
    error.value = '대시보드를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <main class="dashboard">
    <PageHeading :crumbs="crumbs" :title="TITLE" :lead="lead" />

    <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>
    <div v-else-if="error" class="load-error">
      <p class="error" role="alert">{{ error }}</p>
      <PillButton variant="surface" :arrow="false" @click="load">다시 불러오기</PillButton>
    </div>
    <template v-else>
      <ul class="stats" aria-label="베이킹 통계">
        <li v-for="card in cards" :key="card.key" class="stat">
          <p class="stat__label">{{ card.label }}</p>
          <p class="stat__value">{{ card.value }}</p>
          <p class="stat__note">{{ card.note }}</p>
        </li>
      </ul>

      <div v-if="!hasPages" class="panel empty">
        <img class="empty__character" :src="cookieFirst" alt="" />
        <p class="empty__title">아직 베이킹 노트가 없어요.</p>
        <p class="empty__lead">노트를 만들고 기록을 남기면 나의 베이킹 흐름이 여기에 쌓여요.</p>
        <PillButton @click="router.push({ name: 'page-create' })">새 베이킹 노트</PillButton>
      </div>

      <div class="columns">
        <!-- 최근 6개월 기록 수 (막대) · 그 달 평균 별점 (막대 아래 숫자) -->
        <section class="panel" aria-labelledby="activity-title">
          <h2 id="activity-title" class="panel__title">최근 6개월 베이킹 기록</h2>
          <ol class="months" aria-describedby="activity-summary">
            <li v-for="m in months" :key="m.month" class="months__item" :title="m.ariaLabel">
              <span class="sr-only">{{ m.ariaLabel }}</span>
              <span class="months__count" aria-hidden="true">{{ m.count }}</span>
              <span
                class="months__bar"
                :class="{ 'months__bar--empty': !m.count }"
                :style="{ height: `${m.height}px` }"
                aria-hidden="true"
              />
              <span class="months__label" aria-hidden="true">{{ m.label }}</span>
              <span class="months__avg" aria-hidden="true">{{ m.average ? `★ ${m.average}` : '' }}</span>
            </li>
          </ol>
          <p id="activity-summary" class="panel__caption">
            {{ monthsSummary }} 막대 위는 기록 수, 아래 ★는 그 달 평균 별점이에요.
          </p>
        </section>

        <!-- 이어서 구울 노트: 진행 중 노트를 마지막으로 구운 순으로 -->
        <section class="panel" aria-labelledby="continue-title">
          <div class="panel__head">
            <h2 id="continue-title" class="panel__title">이어서 구울 노트</h2>
            <RouterLink class="panel__link" :to="{ name: 'lab' }">전체 노트</RouterLink>
          </div>
          <p v-if="!continues.length" class="panel__caption">
            {{ hasPages ? '진행 중인 노트가 없어요. 모두 완성했어요!' : '노트를 만들면 여기에 모여요.' }}
          </p>
          <ul v-else class="notes">
            <li v-for="note in continues" :key="note.pageId">
              <RouterLink class="note" :to="{ name: 'page-detail', params: { pageId: note.pageId } }">
                <span class="note__head">
                  <span class="note__title">{{ note.title }}</span>
                  <TagPill v-if="note.overcome" tone="butter">극복</TagPill>
                </span>
                <span class="note__meta">{{ note.menuName }} · {{ note.meta }}</span>
              </RouterLink>
            </li>
          </ul>
        </section>
      </div>

      <div class="columns columns--half">
        <!-- 자주 만난 증상: 고른 버전 수 가로 막대 -->
        <section class="panel" aria-labelledby="symptoms-title">
          <h2 id="symptoms-title" class="panel__title">자주 만난 증상</h2>
          <p v-if="!symptoms.length" class="panel__caption">기록에 증상을 고르면 자주 겪는 문제를 모아 보여 드려요.</p>
          <ul v-else class="bars">
            <li v-for="row in symptoms" :key="row.key" class="bars__row">
              <span class="bars__name">
                {{ row.name }}
                <span class="bars__sub">{{ row.menuName }}</span>
              </span>
              <span class="bars__track" aria-hidden="true">
                <span class="bars__fill" :style="{ width: `${row.percent}%` }" />
              </span>
              <span class="bars__value">
                {{ row.countLabel }}
                <TagPill v-if="row.resolved" tone="sage">극복</TagPill>
              </span>
            </li>
          </ul>
          <p v-if="symptoms.length" class="panel__caption">
            ‘극복’은 그 증상이 나온 노트의 가장 최근 기록에서 더 이상 보이지 않는 증상이에요.
          </p>
        </section>

        <!-- 내가 자주 바꾼 조건: 이웃한 두 기록 사이에 바꾼 횟수 -->
        <section class="panel" aria-labelledby="changes-title">
          <h2 id="changes-title" class="panel__title">내가 자주 바꾼 조건</h2>
          <ul v-if="changes.length" class="bars">
            <li v-for="row in changes" :key="row.key" class="bars__row">
              <span class="bars__name">{{ row.label }}</span>
              <span class="bars__track" aria-hidden="true">
                <span class="bars__fill" :style="{ width: `${row.percent}%` }" />
              </span>
              <span class="bars__value">{{ row.countLabel }}</span>
            </li>
          </ul>
          <p class="panel__caption">{{ changesHint }}</p>
        </section>
      </div>

      <div class="columns columns--half">
        <!-- 내 기록이 받은 반응 -->
        <section class="panel" aria-labelledby="reactions-title">
          <h2 id="reactions-title" class="panel__title">내 기록이 받은 반응</h2>
          <ul class="reactions">
            <li v-for="item in reactions" :key="item.key" class="reactions__item">
              <span class="reactions__value">{{ item.value }}</span>
              <span class="reactions__label">{{ item.label }}</span>
            </li>
          </ul>
          <p class="panel__caption">
            공개한 기록 {{ overview?.reactions?.publicVersionCount ?? 0 }}개 · 팔로잉
            {{ overview?.reactions?.followingCount ?? 0 }}명 · AI 분석을 받은 기록 {{ overview?.analyzedVersionCount ?? 0 }}개
          </p>
        </section>

        <!-- 나의 레시피북: 상단 메뉴 대신 여기서 들어간다 (OVENOTE-169) -->
        <section class="panel" aria-labelledby="book-title">
          <h2 id="book-title" class="panel__title">나의 레시피북</h2>
          <p class="panel__caption">
            완성한 내 레시피와, 다른 베이커에게서 담아 온 레시피 {{ book.count }}개가 모여 있어요.
          </p>
          <ul v-if="book.recent.length" class="notes">
            <li v-for="item in book.recent" :key="item.pageId">
              <RouterLink class="note" :to="{ name: 'page-detail', params: { pageId: item.pageId } }">
                <span class="note__title">{{ item.title }}</span>
                <span class="note__meta">{{ item.menu.name }} · {{ item.author.nickname }}님</span>
              </RouterLink>
            </li>
          </ul>
          <PillButton class="book__open" variant="surface" @click="router.push({ name: 'recipe-book' })">
            레시피 목록 보기
          </PillButton>
        </section>
      </div>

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

      <section class="message" aria-labelledby="message-title">
        <h2 id="message-title" class="message__title">기록이 쌓일수록 선명해져요</h2>
        <p class="message__lead">노트 하나의 별점 흐름과 재료 배합 변화는 각 노트를 열면 볼 수 있어요.</p>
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
  grid-template-columns: repeat(4, minmax(0, 1fr));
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



/* 차트 막대 색: 한 가지 색만 쓴다 (값마다 숫자를 같이 적음). 배경 #fffbf5 대비 3:1 이상 */
.dashboard {
  --chart-bar: #b97a35;
}

.columns--half {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

/* ---- 최근 6개월 기록 (세로 막대) */
.months {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  align-items: end;
  gap: 16px;
  min-height: 190px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.months__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.months__count {
  font-weight: 700;
  font-size: 16px;
  line-height: 22px;
  font-variant-numeric: tabular-nums;
}

.months__bar {
  display: block;
  width: min(100%, 56px);
  border-radius: 4px 4px 0 0;
  background: var(--chart-bar);
}

.months__bar--empty {
  background: var(--color-line);
}

.months__label {
  font-size: var(--text-label);
  line-height: 20px;
}

.months__avg {
  min-height: 18px;
  font-size: var(--text-small);
  line-height: 18px;
  color: var(--color-muted);
  white-space: nowrap;
}

/* ---- 노트 목록 (이어서 구울 노트 · 레시피북) */
.notes {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.note {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-cream);
  color: inherit;
  text-decoration: none;
  transition: border-color 0.15s;
}

.note:hover {
  border-color: var(--color-primary);
}

.note:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.note__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.note__title {
  font-weight: 700;
  overflow-wrap: anywhere;
}

.note__meta {
  font-size: var(--text-small);
  line-height: 1.45;
  color: var(--color-muted);
}

/* ---- 가로 막대 (자주 만난 증상 · 자주 바꾼 조건) */
/* 줄마다 막대 시작·끝이 맞도록 세 칸을 목록 전체가 함께 쓴다 */
.bars {
  display: grid;
  grid-template-columns: minmax(0, max-content) minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bars__row {
  display: contents;
}

.bars__name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 6px;
  font-weight: 500;
  word-break: keep-all;
}

.bars__sub {
  font-size: var(--text-small);
  font-weight: 400;
  color: var(--color-muted);
}

.bars__track {
  display: block;
  height: 12px;
  border-radius: 4px;
  background: var(--color-cream);
}

.bars__fill {
  display: block;
  height: 100%;
  min-width: 4px;
  border-radius: 4px;
  background: var(--chart-bar);
}

.bars__value {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-label);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.book__open {
  align-self: flex-start;
}

/* ---- 받은 반응 */
.reactions {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.reactions__item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 12px;
  border-radius: var(--radius-12);
  background: var(--color-cream);
  text-align: center;
}

.reactions__value {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 30px;
  line-height: 1.2;
  color: var(--color-primary);
}

.reactions__label {
  font-size: var(--text-small);
  line-height: 1.4;
  word-break: keep-all;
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
  .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .columns,
  .columns--half,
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

  .months {
    gap: 8px;
  }

  /* 좁은 화면: 줄마다 [이름 · 횟수] 아래에 막대 */
  .bars {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
  }

  .bars__row {
    display: grid;
    grid-template-areas:
      'name value'
      'track track';
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 6px 12px;
    align-items: center;
  }

  .bars__name {
    grid-area: name;
  }

  .bars__value {
    grid-area: value;
  }

  .bars__track {
    grid-area: track;
  }

  .reactions {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .panel {
    padding: 20px;
  }
}
</style>
