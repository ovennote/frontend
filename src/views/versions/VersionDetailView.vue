<!-- 버전(베이킹 기록) 상세. Figma: v2 · record / 초코칩 쿠키 ver.3 (분석 완료) · v2 · request / 기록 저장 · 분석 전
     (1440 · 768 · 390). 로그인 없이도 열린다(비공개는 본인만, 서버가 404).
     AI 분석 요청·결과는 AnalysisPanel(OVENOTE-91), 하트·댓글은 VersionConversation(OVENOTE-124). -->
<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import cookieNoResults from '@/assets/images/characters/cookie/no-results.png'
import LineIcon from '@/components/common/LineIcon.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import CelebrateBurst from '@/components/common/CelebrateBurst.vue'
import AnalysisPanel from '@/components/version/AnalysisPanel.vue'
import SimilarFailures from '@/components/version/SimilarFailures.vue'
import ForkAction from '@/components/page/ForkAction.vue'
import VersionConversation from '@/components/version/VersionConversation.vue'
import { versionsApi } from '@/api/versions'
import { parseApiError } from '@/utils/apiErrors'
import { formatDate } from '@/utils/bakingPage'
import { outcomeTag } from '@/utils/badge'
import { bakeFacts, formatAmount } from '@/utils/version'

const route = useRoute()
const router = useRouter()

const version = ref(null)
const loading = ref(true)
const notFound = ref(false)
const loadError = ref('')
const mainIndex = ref(0)

const SAVED_MESSAGES = { created: '기록을 저장했어요.', updated: '고친 내용을 저장했어요.' }
const savedMessage = ref('')
// 방금 쓴 기록이 성공(만족 또는 별 5개)이면 축하 조각을 한 번 터뜨린다 (OVENOTE-181)
const justCreated = ref(false)
const celebrate = computed(() => justCreated.value
  && (version.value?.outcome === 'success' || version.value?.rating === 5))

async function load(versionId) {
  loading.value = true
  notFound.value = false
  loadError.value = ''
  mainIndex.value = 0
  actionError.value = ''
  similarOpen.value = false
  try {
    version.value = await versionsApi.getVersion(versionId)
  } catch (error) {
    version.value = null
    if (error?.response?.status === 404) notFound.value = true
    else loadError.value = '기록을 불러오지 못했어요. 잠시 후 새로고침해 주세요.'
  } finally {
    loading.value = false
  }
}

const isMine = computed(() => Boolean(version.value?.isMine))
// 결과 (OVENOTE-180). '만족' 기록은 고칠 점이 없어 AI 돌아보기·비슷한 실패 찾기를 숨긴다
const outcome = computed(() => outcomeTag(version.value?.outcome))
const isSuccess = computed(() => version.value?.outcome === 'success')
const crumbs = computed(() => {
  const v = version.value
  if (!v) return []
  const pageCrumb = { label: v.pageTitle, to: { name: 'page-detail', params: { pageId: v.pageId } } }
  const parent = isMine.value
    ? { label: '나의 연구실', to: { name: 'lab' } }
    : { label: `${v.author.nickname}님의 연구` }
  return [parent, pageCrumb, { label: `ver.${v.versionNo}` }]
})
const mainImage = computed(() => version.value?.images[mainIndex.value] ?? null)
const facts = computed(() => bakeFacts(version.value))

// ---- 나와 비슷한 실패 (OVENOTE-171): 카드 대신 위쪽 버튼으로 열고, 열면 바로 찾는다
const similarOpen = ref(false)
const similarSection = ref(null)

async function toggleSimilar() {
  similarOpen.value = !similarOpen.value
  if (!similarOpen.value) return
  await nextTick()
  similarSection.value?.$el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// ---- 공개 범위 전환
const toggling = ref(false)
const actionError = ref('')

async function onToggleVisibility() {
  const next = !version.value.isPublic
  const message = next
    ? '이 기록을 공개할까요? 다른 베이커도 볼 수 있어요.'
    : '이 기록을 비공개로 바꿀까요? 나만 볼 수 있어요.'
  if (!window.confirm(message)) return
  toggling.value = true
  actionError.value = ''
  try {
    version.value.isPublic = await versionsApi.setVisibility(version.value.versionId, next)
  } catch (error) {
    actionError.value = parseApiError(error).message
  } finally {
    toggling.value = false
  }
}

// ---- 삭제
const deleting = ref(false)

async function onDelete() {
  if (!window.confirm(`ver.${version.value.versionNo} 기록을 지울까요? 사진도 함께 지워지고 되돌릴 수 없어요.`)) return
  deleting.value = true
  actionError.value = ''
  try {
    await versionsApi.deleteVersion(version.value.versionId)
    router.replace({ name: 'page-detail', params: { pageId: version.value.pageId } })
  } catch (error) {
    actionError.value = parseApiError(error).message
    deleting.value = false
  }
}

// 되묻기 답변이 추가 정보에 붙었으니 화면 깜빡임 없이 글만 다시 읽는다
async function onAnswered() {
  try {
    version.value = await versionsApi.getVersion(version.value.versionId)
  } catch {
    // 결과는 이미 보이고 있으니 추가 정보만 늦게 반영돼도 된다
  }
}

function onWriteNext() {
  router.push({ name: 'version-create', params: { pageId: version.value.pageId } })
}

watch(
  () => route.params.versionId,
  (id) => {
    if (!id) return
    // 저장 직후에만 한 번 안내하고, 주소에서는 지워 새로고침 때 다시 뜨지 않게 한다
    savedMessage.value = SAVED_MESSAGES[route.query.saved] ?? ''
    justCreated.value = route.query.saved === 'created'
    if (route.query.saved) router.replace({ query: {} })
    load(id)
  },
  { immediate: true },
)
</script>

<template>
  <main class="page">
    <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>

    <div v-else-if="notFound" class="missing">
      <img class="missing__character" :src="cookieNoResults" alt="" />
      <h1 class="missing__title">기록을 찾을 수 없어요</h1>
      <p class="missing__lead">지워졌거나 비공개로 바뀐 기록이에요.</p>
      <RouterLink class="missing__link" :to="{ name: 'lab' }">나의 연구실로 가기</RouterLink>
    </div>

    <p v-else-if="loadError" class="error" role="alert">{{ loadError }}</p>

    <template v-else-if="version">
      <div class="header">
        <PageHeading :crumbs="crumbs" :title="version.pageTitle" />
        <div class="header__tags">
          <TagPill tone="butter">ver.{{ version.versionNo }}</TagPill>
          <TagPill>{{ version.menu.name }}</TagPill>
        </div>
        <div v-if="isMine" class="header__actions">
          <RouterLink
            class="icon-link"
            :to="{ name: 'version-edit', params: { versionId: version.versionId } }"
            aria-label="이 기록 고치기"
            title="이 기록 고치기"
          >
            <LineIcon name="edit" :size="22" />
          </RouterLink>
          <PillButton @click="onWriteNext">다음 기록 남기기</PillButton>
        </div>
      </div>

      <p v-if="savedMessage" class="saved" role="status">
        {{ celebrate ? '성공한 기록을 남겼어요. 축하해요!' : savedMessage }}
        <CelebrateBurst v-if="celebrate" />
      </p>

      <div class="columns">
        <!-- Figma: Gallery (큰 사진 + 작은 사진) -->
        <section class="gallery" aria-label="완성 사진">
          <div class="gallery__main">
            <img v-if="mainImage" :src="mainImage.url" :alt="`ver.${version.versionNo} 완성 사진 ${mainIndex + 1}`" />
            <span v-else class="gallery__empty">
              <span class="gallery__menu" aria-hidden="true">{{ version.menu.name }}</span>
              사진 없이 남긴 기록이에요
            </span>
          </div>
          <ul v-if="version.images.length > 1" class="gallery__thumbs">
            <li v-for="(img, i) in version.images" :key="img.imageId">
              <button
                type="button"
                class="gallery__thumb"
                :class="{ 'gallery__thumb--on': i === mainIndex }"
                :aria-label="`사진 ${i + 1} 크게 보기`"
                :aria-pressed="i === mainIndex"
                @click="mainIndex = i"
              >
                <img :src="img.url" alt="" />
              </button>
            </li>
          </ul>
        </section>

        <!-- Figma: Record info -->
        <section class="info" aria-label="기록 내용">
          <h2 class="info__headline">{{ version.goal || `ver.${version.versionNo} 기록` }}</h2>
          <p class="info__meta">
            {{ formatDate(version.createdAt) }} · {{ version.isPublic ? '공개' : '비공개' }}
            <template v-if="!isMine">
              ·
              <RouterLink class="info__author" :to="{ name: 'user-profile', params: { userId: version.author.userId } }">
                {{ version.author.nickname }}
              </RouterLink>
            </template>
          </p>

          <dl class="kv">
            <div v-if="outcome" class="kv__row">
              <dt><TagPill tone="sage">결과</TagPill></dt>
              <dd class="kv__chips"><TagPill class="pop" :tone="outcome.tone">{{ outcome.label }}</TagPill></dd>
            </div>
            <div v-if="version.symptoms.length" class="kv__row">
              <dt><TagPill tone="sage">증상</TagPill></dt>
              <dd class="kv__chips">
                <TagPill v-for="s in version.symptoms" :key="s.symptomId">{{ s.name }}</TagPill>
              </dd>
            </div>
            <div v-if="version.rating" class="kv__row">
              <dt><TagPill tone="sage">별점</TagPill></dt>
              <dd class="stars" :aria-label="`5점 중 ${version.rating}점`">
                <LineIcon v-for="n in 5" :key="n" name="star" :size="20" :class="{ 'star--on': n <= version.rating }" />
                <span v-if="version.rating === 5 && !isSuccess" class="stars__badge">극복!</span>
              </dd>
            </div>
          </dl>

          <p v-if="version.symptomText" class="memo">{{ version.symptomText }}</p>
          <p v-if="version.additionalInfo" class="memo memo--extra">
            <strong>추가 정보</strong> {{ version.additionalInfo }}
          </p>

          <!-- 내 기록으로 할 수 있는 일 (OVENOTE-171): '비슷한 실패'·'몽실이에게 묻기' 카드를 버튼으로 모음 -->
          <div v-if="isMine" class="owner-actions" role="group" aria-label="이 기록으로 할 수 있는 일">
            <button
              v-if="!isSuccess"
              type="button"
              class="text-button text-button--accent"
              :aria-expanded="similarOpen"
              aria-controls="similar-section"
              @click="toggleSimilar"
            >
              <LineIcon name="search" :size="18" />
              {{ similarOpen ? '비슷한 실패 닫기' : '나와 비슷한 실패 찾기' }}
            </button>
            <RouterLink
              class="text-button text-button--accent"
              :to="{ name: 'ai-baking', query: { versionId: version.versionId } }"
            >
              <LineIcon name="sparkles" :size="18" /> 몽실이에게 묻기
            </RouterLink>
            <button type="button" class="text-button" :disabled="toggling" @click="onToggleVisibility">
              <LineIcon :name="version.isPublic ? 'lock' : 'globe'" :size="18" />
              {{ version.isPublic ? '비공개로 바꾸기' : '공개하기' }}
            </button>
            <button type="button" class="text-button" :disabled="deleting" @click="onDelete">
              <LineIcon name="trash" :size="18" /> 기록 지우기
            </button>
          </div>
          <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
        </section>
      </div>

      <!-- 이번에 구운 방법 (OVENOTE-171): 재료·과정·굽기와 환경을 접지 않고 AI 돌아보기 위에 -->
      <section class="recipe" aria-labelledby="recipe-title">
        <h2 id="recipe-title" class="recipe__title">이번에 구운 방법</h2>
        <div class="recipe__grid">
          <article class="recipe__card" aria-labelledby="recipe-ingredients">
            <h3 id="recipe-ingredients" class="recipe__label"><LineIcon name="package" :size="22" /> 재료</h3>
            <ul v-if="version.ingredients.length" class="ingredients">
              <li v-for="(item, i) in version.ingredients" :key="i">
                <span>{{ item.name }}</span><span class="ingredients__amount">{{ formatAmount(item) }}</span>
              </li>
            </ul>
            <p v-else class="muted">적은 재료가 없어요.</p>
          </article>
          <article class="recipe__card" aria-labelledby="recipe-steps">
            <h3 id="recipe-steps" class="recipe__label"><LineIcon name="clipboard" :size="22" /> 과정</h3>
            <ol v-if="version.steps.length" class="steps">
              <li v-for="(step, i) in version.steps" :key="i">{{ step }}</li>
            </ol>
            <p v-else class="muted">적은 과정이 없어요.</p>
          </article>
          <article class="recipe__card" aria-labelledby="recipe-bake">
            <h3 id="recipe-bake" class="recipe__label"><LineIcon name="oven" :size="22" /> 굽기와 환경</h3>
            <dl v-if="facts.length" class="facts">
              <div v-for="fact in facts" :key="fact.key" class="facts__row">
                <dt>{{ fact.label }}</dt>
                <dd>{{ fact.value }}</dd>
              </div>
            </dl>
            <p v-else class="muted">적은 굽기 정보가 없어요.</p>
          </article>
        </div>
      </section>

      <!-- Figma: v2 · publiccookie '이 작은 시도에서 시작해볼까요?' — 남의 공개 기록에서 내 레시피로 가져오기 -->
      <ForkAction
        v-if="!isMine && version.isPublic"
        layout="card"
        :version-id="version.versionId"
        :author-nickname="version.author.nickname"
      />

      <!-- Figma: AI와 함께 돌아보기 (분석 전 · 분석 중 · 분석 완료) -->
      <AnalysisPanel v-if="!isSuccess" :version="version" @answered="onAnswered" @write-next="onWriteNext" />

      <!-- 나와 비슷한 실패 (OVENOTE-157, API 명세 11장) — 내 기록에서, 위쪽 버튼을 눌렀을 때만 (OVENOTE-171) -->
      <SimilarFailures
        v-if="isMine && similarOpen && !isSuccess"
        id="similar-section"
        ref="similarSection"
        :version-id="version.versionId"
        auto-start
        @close="similarOpen = false"
      />

      <!-- Figma: v2 · recipe 'Baking conversation' (이 레시피로 나눈 이야기) -->
      <VersionConversation :version="version" />
    </template>
  </main>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--space-24);
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 48px;
}

.header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px 16px;
}

.header__tags {
  display: flex;
  gap: 8px;
  padding-bottom: 6px;
}

.header__actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: auto;
}

.icon-link {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border: 1px solid var(--color-line);
  border-radius: 50%;
  background: var(--color-surface);
  color: var(--color-ink);
}

.icon-link:focus-visible,
.text-button:focus-visible,
.gallery__thumb:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.saved {
  position: relative;
  animation: saved-in var(--dur-slow) var(--ease-spring) both;
  margin: 0;
  padding: 12px 16px;
  border-radius: var(--radius-12);
  background: var(--color-sage);
  color: var(--color-primary);
  font-weight: 700;
}

@keyframes saved-in {
  from {
    opacity: 0;
    transform: translateY(-8px) scale(0.98);
  }
}

/* Figma Columns: Gallery 600 · Record info 560, 간격 40 */
.columns {
  display: grid;
  grid-template-columns: 600fr 560fr;
  gap: 40px;
  align-items: start;
}

.gallery {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.gallery__main {
  display: grid;
  place-items: center;
  aspect-ratio: 600 / 330;
  overflow: hidden;
  border-radius: var(--radius-20);
  background: var(--color-peach);
}

.gallery__main img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.gallery__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: var(--color-muted);
}

.gallery__menu {
  font-family: var(--font-display);
  font-size: 40px;
  font-weight: 700;
  color: var(--color-primary);
}

.gallery__thumbs {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.gallery__thumb {
  display: block;
  width: 100%;
  aspect-ratio: 294 / 130;
  padding: 0;
  overflow: hidden;
  border: 2px solid transparent;
  border-radius: var(--radius-12);
  background: var(--color-peach);
  cursor: pointer;
}

.gallery__thumb--on {
  border-color: var(--color-primary);
}

.gallery__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.info {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.info__headline {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 38px;
  line-height: 1.25;
  word-break: keep-all;
  overflow-wrap: anywhere;
}

.info__meta,
.muted {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-body);
}

.info__author {
  color: inherit;
  font-weight: 700;
  text-underline-offset: 3px;
}

.kv {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
}

.kv__row {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}

.kv__row dt {
  flex: none;
}

.kv__row dd {
  margin: 0;
}

.kv__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.stars {
  display: flex;
  align-items: center;
  gap: 2px;
  min-height: 34px;
  color: var(--color-line);
}

.star--on {
  color: var(--color-primary);
}

.star--on :deep(path) {
  fill: var(--color-butter);
}

.stars__badge {
  margin-left: 8px;
  color: var(--color-primary);
  font-weight: 700;
}

.memo {
  margin: 0;
  padding: 4px 0 4px 17px;
  border-left: 3px solid var(--color-butter);
  font-size: 16px;
  line-height: var(--leading-body);
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.memo--extra {
  border-left-color: var(--color-sage);
  font-size: var(--text-body);
}

/* ---- 이번에 구운 방법 (OVENOTE-171) */
.recipe {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

.recipe__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 30px;
  line-height: 1.25;
}

.recipe__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) minmax(0, 1fr);
  gap: var(--space-16);
  align-items: start;
}

.recipe__card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 20px 22px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.recipe__label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 20px;
  line-height: 1.35;
}

.ingredients__amount {
  flex: none;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.facts {
  display: flex;
  flex-direction: column;
  margin: 0;
}

.facts__row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-line);
}

.facts__row:last-child,
.ingredients li:last-child {
  border-bottom: 0;
}

.facts dt {
  color: var(--color-muted);
}

.facts dd {
  margin: 0;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ingredients {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ingredients li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-line);
}

.steps {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding-left: 22px;
  line-height: var(--leading-body);
}

.owner-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.text-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: var(--touch-min);
  padding: 0 14px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-ink);
  font-size: var(--text-label);
  font-weight: 700;
  cursor: pointer;
}

.text-button {
  text-decoration: none;
}

/* 비슷한 실패 찾기 · 몽실이에게 묻기: 공개·지우기보다 한 단계 눈에 띄게 */
.text-button--accent {
  border-color: var(--color-butter);
  background: var(--color-butter);
}

.text-button:disabled {
  cursor: progress;
  opacity: 0.6;
}


.status,
.error {
  margin: 0;
  font-size: var(--text-body);
}

.error {
  color: var(--color-red);
}

.missing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 48px 0;
  text-align: center;
}

.missing__character {
  width: 140px;
  height: auto;
}

.missing__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 36px;
  line-height: 1.25;
}

.missing__lead {
  margin: 0;
}

.missing__link {
  color: var(--color-primary);
  font-weight: 700;
}

@media (max-width: 1199px) {
  .columns {
    grid-template-columns: 1fr;
    gap: 28px;
  }

  .recipe__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .recipe__card:nth-child(2) {
    grid-column: 1 / -1;
    order: 1;
  }
}

@media (max-width: 767px) {
  .header__actions {
    width: 100%;
    margin-left: 0;
  }

  .header__actions > :last-child {
    flex: 1;
  }

  .info__headline {
    font-size: 30px;
  }

  .recipe__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .recipe__card:nth-child(2) {
    order: 0;
  }

  .recipe__title {
    font-size: 26px;
  }
}

</style>
