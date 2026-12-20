<!-- 버전 나란히 비교 (OVENOTE-102). API 명세 9장 GET /pages/{pageId}/compare/
     Figma: v2 · compare / 작은 변화, 나란히 비교하기 (1440 · 390)
     기준·비교 버전 두 개를 고르면 주소(?base&target)에 남기고, 서버가 준 바뀐 칸(diffFields)을 강조한다.
     Figma의 '목표 달성'(AI 점수)은 사용자 별점으로 바뀌어(명세 v0.2) '별점'·'별점 추이'로 보여 준다.
     아래에 시리즈 전체 AI 비교 분석(명세 8-2, OVENOTE-159)을 붙였다. -->
<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import cookieNoResults from '@/assets/images/characters/cookie/no-results.png'
import mongsilCompare from '@/assets/images/characters/mongsil/compare-records.png'
import BaseField from '@/components/common/BaseField.vue'
import LineIcon from '@/components/common/LineIcon.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import AiComparisonPanel from '@/components/page/AiComparisonPanel.vue'
import { pagesApi } from '@/api/pages'
import { useAuthStore } from '@/stores/auth'
import { formatDate } from '@/utils/bakingPage'
import { changeSummary, comparePair, compareRows, ratingBars, versionOptions } from '@/utils/compare'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const page = ref(null)
const compare = ref(null)
const loading = ref(true)
const comparing = ref(false)
const notFound = ref(false)
const error = ref('')
let requestNo = 0

// PageDetail에는 isMine이 없어 작성자와 로그인 사용자를 비교한다(페이지 상세와 같은 방식)
const isOwner = computed(() => Boolean(page.value && auth.user && page.value.author.userId === auth.user.userId))
const pair = computed(() => (page.value ? comparePair(page.value.versions, route.query) : null))
const crumbs = computed(() => {
  if (!page.value) return []
  const parent = isOwner.value
    ? { label: '나의 연구실', to: { name: 'lab' } }
    : { label: `${page.value.author.nickname}님의 연구` }
  return [parent, { label: page.value.title, to: { name: 'page-detail', params: { pageId: page.value.pageId } } }, { label: '나란히 비교' }]
})

const baseOptions = computed(() => versionOptions(page.value?.versions, pair.value?.target))
const targetOptions = computed(() => versionOptions(page.value?.versions, pair.value?.base))
const versions = computed(() => compare.value?.versions ?? [])
const rows = computed(() => compareRows(versions.value, compare.value?.diffFields))
const summary = computed(() => changeSummary(compare.value?.diffFields))
const bars = computed(() => ratingBars(compare.value?.ratings, versions.value.map((v) => v.versionId)))

const shortDate = (iso) => formatDate(iso).slice(5) // 12.06

function choose(side, value) {
  const next = { ...pair.value, [side]: Number(value) }
  router.replace({ query: { base: String(next.base), target: String(next.target) } })
}

async function loadPage(pageId) {
  loading.value = true
  notFound.value = false
  error.value = ''
  page.value = null
  compare.value = null
  try {
    page.value = await pagesApi.getPage(pageId)
  } catch (e) {
    if (e?.response?.status === 404) notFound.value = true
    else error.value = '페이지를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    loading.value = false
  }
}

async function loadCompare(p) {
  const no = ++requestNo
  comparing.value = true
  error.value = ''
  try {
    // 화면은 기준 → 비교 순서로 보여 준다(서버는 버전 번호 순)
    const data = await pagesApi.compareVersions(page.value.pageId, [p.base, p.target])
    if (no !== requestNo) return
    const byId = new Map(data.versions.map((v) => [v.versionId, v]))
    compare.value = { ...data, versions: [byId.get(p.base), byId.get(p.target)].filter(Boolean) }
  } catch {
    if (no === requestNo) error.value = '버전을 비교하지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    if (no === requestNo) comparing.value = false
  }
}

watch(
  () => route.params.pageId,
  (pageId) => pageId && loadPage(pageId),
  { immediate: true },
)

watch(
  () => pair.value && `${pair.value.base}-${pair.value.target}`,
  () => pair.value && loadCompare(pair.value),
)
</script>

<template>
  <main class="compare">
    <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>

    <div v-else-if="notFound" class="empty">
      <img class="empty__character" :src="cookieNoResults" alt="" />
      <p class="empty__title">페이지를 찾을 수 없어요.</p>
      <RouterLink class="text-link" :to="{ name: 'explore' }">레시피 탐색으로 가기</RouterLink>
    </div>

    <template v-else-if="page">
      <PageHeading
        :crumbs="crumbs"
        title="작은 변화, 나란히 비교하기"
        :lead="`‘${page.title}’의 버전을 비교해요.`"
      />

      <div v-if="!pair" class="empty">
        <img class="empty__character" :src="mongsilCompare" alt="" />
        <p class="empty__title">버전이 2개 이상일 때 비교할 수 있어요.</p>
        <RouterLink class="text-link" :to="{ name: 'page-detail', params: { pageId: page.pageId } }">
          페이지로 돌아가기
        </RouterLink>
      </div>

      <template v-else>
        <!-- Figma: Version selectors (기준 580 · 비교 604) -->
        <div class="selectors">
          <BaseField
            as="select"
            label="기준 버전"
            :model-value="String(pair.base)"
            :options="baseOptions"
            @update:model-value="choose('base', $event)"
          />
          <BaseField
            as="select"
            label="비교 버전"
            :model-value="String(pair.target)"
            :options="targetOptions"
            @update:model-value="choose('target', $event)"
          />
        </div>

        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <p v-else-if="comparing && !compare" class="status" role="status">비교하는 중이에요…</p>

        <div v-if="compare" class="result" :aria-busy="comparing">
          <!-- Figma: Version photos -->
          <div class="photos">
            <RouterLink
              v-for="v in versions"
              :key="v.versionId"
              class="photo"
              :to="{ name: 'version-detail', params: { versionId: v.versionId } }"
            >
              <img v-if="v.thumbnailUrl" :src="v.thumbnailUrl" :alt="`ver.${v.versionNo} 사진`" />
              <span v-else class="photo__empty">
                <strong>ver.{{ v.versionNo }}</strong>
                <span class="photo__empty-text">사진 없이 남긴 기록이에요</span>
              </span>
              <span class="photo__label">ver.{{ v.versionNo }} 기록 보기 <LineIcon name="arrow-right" :size="16" /></span>
            </RouterLink>
          </div>

          <!-- Figma: 무엇이 달라졌나요? -->
          <section class="panel" aria-labelledby="diff-title">
            <h2 id="diff-title" class="panel__title">무엇이 달라졌나요?</h2>
            <div class="table-wrap">
              <table class="diff">
                <thead>
                  <tr>
                    <th scope="col">비교 항목</th>
                    <th v-for="v in versions" :key="v.versionId" scope="col">
                      ver.{{ v.versionNo }}<span class="diff__date"> · {{ shortDate(v.createdAt) }}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in rows" :key="row.key" :class="{ 'diff__row--changed': row.changed }">
                    <th scope="row">{{ row.label }}</th>
                    <td>{{ row.values[0] }}</td>
                    <td :class="{ diff__changed: row.changed }">
                      <template v-if="row.changed">→ </template>{{ row.values[1] }}
                      <span v-if="row.changed" class="visually-hidden">(바뀜)</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <!-- Figma: 변경된 값을 강조했어요 -->
          <section class="message" aria-labelledby="message-title">
            <div class="message__text">
              <h2 id="message-title" class="panel__title">변경된 값을 강조했어요</h2>
              <p>{{ summary }}</p>
            </div>
            <img class="message__character" :src="mongsilCompare" alt="" />
          </section>

          <!-- Figma: 목표 달성도 추이 → 별점 추이 -->
          <section class="panel" aria-labelledby="rating-title">
            <h2 id="rating-title" class="panel__title">별점 추이</h2>
            <ol class="bars">
              <li v-for="bar in bars" :key="bar.key" class="bar" :class="{ 'bar--selected': bar.selected }">
                <span class="bar__value">{{ bar.text }}</span>
                <span class="bar__track" aria-hidden="true">
                  <span class="bar__fill" :style="{ height: `${bar.percent}%` }"></span>
                </span>
                <span class="bar__label">{{ bar.label }}<span v-if="bar.selected" class="visually-hidden"> (비교 중)</span></span>
              </li>
            </ol>
          </section>

          <!-- AI 비교 분석 (OVENOTE-159, 명세 8-2): 고른 두 버전이 아니라 시리즈의 모든 버전 -->
          <AiComparisonPanel v-if="isOwner || page.comparison" :page="page" :is-owner="isOwner" />

          <div v-if="isOwner" class="actions">
            <PillButton @click="router.push({ name: 'version-create', params: { pageId: page.pageId } })">
              다음 버전 기록하기
            </PillButton>
          </div>
        </div>
      </template>
    </template>

    <p v-else-if="error" class="error" role="alert">{{ error }}</p>
  </main>
</template>

<style scoped>
.compare {
  display: flex;
  flex-direction: column;
  gap: 28px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 48px;
}

.status,
.error {
  margin: 0;
}

.error {
  color: var(--color-red);
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 40px 0;
  text-align: center;
}

.empty__character {
  width: 120px;
  height: auto;
}

.empty__title {
  margin: 0;
  font-weight: 700;
}

.text-link {
  color: var(--color-primary);
  font-weight: 700;
  text-underline-offset: 3px;
}

/* Figma: 기준 580 · 비교 604, 간격 16 */
.selectors {
  display: grid;
  grid-template-columns: 580fr 604fr;
  gap: 16px;
}

.result {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

/* Figma: Version photos 592 × 250 두 장, 간격 16 */
.photos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.photo {
  position: relative;
  display: block;
  height: 250px;
  overflow: hidden;
  border-radius: var(--radius-20);
  background: var(--color-peach);
  color: var(--color-ink);
  text-decoration: none;
}

.photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.photo__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 100%;
  color: var(--color-muted);
  font-size: var(--text-small);
}

.photo__empty strong {
  color: var(--color-primary);
  font-family: var(--font-display);
  font-size: 28px;
}

.photo__label {
  position: absolute;
  right: 12px;
  bottom: 12px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-primary);
  font-size: var(--text-small);
  font-weight: 700;
}

.photo:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 3px;
}

.panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 25px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.panel__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 26px;
  font-weight: 700;
  line-height: 1.3;
}

.table-wrap {
  overflow-x: auto;
}

/* Figma: 세 칸 384 · 행 높이 47, 값이 바뀐 칸은 '→ 값' */
.diff {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.diff th,
.diff td {
  padding: 12px;
  border-bottom: 1px solid var(--color-line);
  text-align: left;
  vertical-align: top;
  overflow-wrap: anywhere;
}

.diff thead th {
  background: var(--color-sage);
  color: var(--color-muted);
  font-weight: 700;
}

.diff tbody th {
  font-weight: 700;
}

.diff__date {
  font-weight: 400;
}

.diff__row--changed {
  background: var(--color-cream);
}

.diff__changed {
  color: var(--color-primary);
  font-weight: 700;
  background: var(--color-butter);
}

/* Figma: 변경된 값을 강조했어요 (안내 + 몽실이 80) */
.message {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 20px;
  border-radius: var(--radius-20);
  background: var(--color-sage);
}

.message__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
}

.message__text p {
  margin: 0;
}

.message__character {
  width: 80px;
  height: auto;
}

/* Figma: 목표 달성도 추이 — 버전마다 같은 폭 막대, 값 → 막대 → 버전 */
.bars {
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  gap: 28px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
}

.bar__value {
  color: var(--color-ink);
  font-weight: 700;
}

.bar__track {
  display: flex;
  align-items: flex-end;
  height: 108px;
  border-radius: var(--radius-12);
  background: var(--color-cream);
  overflow: hidden;
}

.bar__fill {
  width: 100%;
  border-radius: var(--radius-12);
  background: var(--color-line);
}

.bar--selected .bar__fill {
  background: var(--color-butter);
}

.bar--selected .bar__label {
  color: var(--color-primary);
  font-weight: 700;
}

.actions {
  display: flex;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

@media (max-width: 767px) {
  .selectors {
    grid-template-columns: 1fr;
  }

  /* Figma 390: 사진 167 × 111 두 장 */
  .photo {
    height: 112px;
  }

  .photo__label {
    right: 6px;
    bottom: 6px;
    padding: 4px 8px;
  }

  .photo__empty strong {
    font-size: 20px;
  }

  .photo__empty {
    justify-content: flex-start;
    padding-top: 18px;
  }

  /* 작은 사진 칸에서는 '기록 보기' 라벨과 겹쳐 설명 문구를 숨긴다 */
  .photo__empty-text {
    display: none;
  }

  .panel {
    padding: 20px;
  }

  .panel__title {
    font-size: 22px;
  }

  .diff th,
  .diff td {
    padding: 10px 8px;
    font-size: var(--text-small);
  }

  .diff__date {
    display: block;
  }

  .bars {
    gap: 12px;
  }
}
</style>
