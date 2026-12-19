<!-- 버전 상세의 'AI와 함께 돌아보기' (OVENOTE-91). API 명세 8-1
     Figma: v2 · request / 분석 전 · v2 · loading / 분석 중 · v2 · record / 초코칩 쿠키 ver.3 (분석 완료)
     되묻기(질문) 화면은 Figma에 없어 같은 카드 형식으로 만들었다.
     남의 글에서는 저장된 결과가 있을 때만 읽기 전용으로 보인다.
     '같은 실패를 극복한 기록' 카드(OVENOTE-120)는 Figma에 없어 결과 카드 아래에 같은 톤으로 붙였다. -->
<script setup>
import { computed, ref, watch } from 'vue'

import cookieSaved from '@/assets/images/characters/cookie/saved.png'
import mongsilSaved from '@/assets/images/characters/mongsil/saved.png'
import mongsilTalking from '@/assets/images/characters/mongsil/talking.png'
import LineIcon from '@/components/common/LineIcon.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import { analysisApi } from '@/api/analysis'
import {
  MAX_ANSWER_LENGTH,
  analysisErrorMessage,
  analysisPhotos,
  cleanAnswers,
  evidenceLines,
  existingAnalysisFrom,
  panelState,
  recommendationCards,
  requestPhotoHint,
} from '@/utils/analysis'

const props = defineProps({
  version: { type: Object, required: true },
})
// changed: 분석 결과가 바뀜 / answered: 답변이 추가 정보에 붙음(부모가 글을 다시 읽는다)
const emit = defineEmits(['changed', 'answered', 'write-next'])

const analysis = ref(props.version.analysis)
const stale = ref(Boolean(props.version.analysisStale))
const questions = ref([])
const answers = ref([])
const loading = ref(false)
const errorMessage = ref('')

watch(
  () => props.version,
  (v, old) => {
    analysis.value = v.analysis
    stale.value = Boolean(v.analysisStale)
    // 추천 카드로 다른 버전에 가면 이전 버전의 질문·오류를 지운다
    if (old && old.versionId !== v.versionId) {
      questions.value = []
      answers.value = []
      errorMessage.value = ''
    }
  },
)

const isMine = computed(() => Boolean(props.version.isMine))
const state = computed(() =>
  panelState({ isMine: isMine.value, analysis: analysis.value, questions: questions.value, loading: loading.value }),
)
const evidence = computed(() => evidenceLines(props.version, analysis.value))
const recommendations = computed(() => recommendationCards(analysis.value))
const photos = computed(() => analysisPhotos(analysis.value))
const photoHint = computed(() => requestPhotoHint(props.version))

function showResult(result) {
  analysis.value = result
  stale.value = false
  questions.value = []
  answers.value = []
  emit('changed', result)
}

async function onRequest() {
  loading.value = true
  errorMessage.value = ''
  try {
    const data = await analysisApi.request(props.version.versionId)
    if (data.type === 'question') {
      questions.value = data.questions
      answers.value = data.questions.map(() => '')
    } else {
      showResult(data)
    }
  } catch (error) {
    const existing = existingAnalysisFrom(error)
    if (existing) showResult(existing)
    else errorMessage.value = analysisErrorMessage(error)
  } finally {
    loading.value = false
  }
}

async function onAnswer() {
  const cleaned = cleanAnswers(answers.value)
  if (!cleaned) {
    errorMessage.value = '답변을 적어 주세요.'
    return
  }
  loading.value = true
  errorMessage.value = ''
  try {
    showResult(await analysisApi.answer(props.version.versionId, cleaned))
    emit('answered')
  } catch (error) {
    errorMessage.value = analysisErrorMessage(error)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section v-if="state !== 'hidden'" class="ai" :class="`ai--${state}`" aria-labelledby="ai-title" aria-live="polite">
    <!-- 분석 전 (v2 · request) -->
    <template v-if="state === 'idle'">
      <img class="ai__character" :src="cookieSaved" alt="" />
      <div class="ai__text">
        <h2 id="ai-title" class="ai__title">AI와 함께 돌아보기</h2>
        <p>지금 남긴 기록을 바탕으로 다음 시도의 힌트를 받아보세요.</p>
        <p class="muted">버튼을 누르면 AI 분석을 시작해요. 분석 결과는 이 기록에 저장돼요.</p>
        <p class="muted ai__photo-hint"><LineIcon name="image" :size="18" /> {{ photoHint }}</p>
        <PillButton @click="onRequest">AI 분석 요청하기</PillButton>
        <p v-if="errorMessage" class="ai__error" role="alert">{{ errorMessage }}</p>
      </div>
    </template>

    <!-- 분석 중 (v2 · loading) -->
    <template v-else-if="state === 'loading'">
      <img class="ai__character" :src="mongsilSaved" alt="" />
      <div class="ai__text" role="status">
        <h2 id="ai-title" class="ai__title">몽실이가 기록을 살펴보고 있어요</h2>
        <p>레시피와 굽기 조건, 남겨둔 결과를 함께 읽고 있어요.</p>
      </div>
    </template>

    <!-- 되묻기: 결과 대신 질문 1~3개 → 답하면 추가 정보에 붙고 바로 재분석 -->
    <template v-else-if="state === 'question'">
      <img class="ai__character" :src="mongsilTalking" alt="" />
      <form class="ai__text ai__form" @submit.prevent="onAnswer">
        <h2 id="ai-title" class="ai__title">하나만 더 알려 주세요</h2>
        <p class="muted">원인을 좁히려면 이 내용이 필요해요. 답변은 이 기록의 추가 정보에 함께 저장돼요.</p>
        <label v-for="(q, i) in questions" :key="i" class="ai__question">
          <span class="ai__question-text">{{ q }}</span>
          <textarea
            v-model="answers[i]"
            class="ai__answer"
            rows="2"
            :maxlength="MAX_ANSWER_LENGTH"
            placeholder="한 줄로 적어 주세요"
          ></textarea>
        </label>
        <PillButton type="submit">답하고 분석 받기</PillButton>
        <p v-if="errorMessage" class="ai__error" role="alert">{{ errorMessage }}</p>
      </form>
    </template>

    <!-- 분석 완료 (v2 · record) -->
    <div v-else class="result">
      <div class="result__head">
        <h2 id="ai-title" class="result__title">
          <LineIcon name="sparkles" :size="26" /> AI와 함께 돌아보기
        </h2>
        <p class="result__lead">이 기록을 기준으로 저장된 분석이에요.</p>
        <span class="result__status">
          <TagPill v-if="analysis.isGuess" tone="peach">추정</TagPill>
          <span class="status-pill"><LineIcon name="check-circle" :size="18" /> 분석 완료</span>
        </span>
      </div>

      <div v-if="isMine && stale" class="result__stale">
        <p>분석한 뒤에 기록을 고쳤어요. 고친 내용으로 다시 분석할 수 있어요.</p>
        <PillButton variant="surface" :arrow="false" @click="onRequest">다시 분석하기</PillButton>
      </div>
      <p v-if="errorMessage" class="ai__error" role="alert">{{ errorMessage }}</p>

      <div class="result__grid">
        <div class="result__block result__block--cause">
          <h3 class="result__label"><LineIcon name="search" :size="24" /> 예상 원인</h3>
          <p class="result__main">{{ analysis.cause }}</p>
          <p class="result__sub">AI 분석은 참고용이에요. 조건에 따라 원인이 다를 수 있어요.</p>
        </div>
        <div class="result__block result__block--evidence">
          <h3 class="result__label"><LineIcon name="file-text" :size="24" /> 판단 근거</h3>
          <ul v-if="evidence.length" class="result__list">
            <li v-for="(line, i) in evidence" :key="i" :class="{ 'result__main': i === 0, 'result__sub': i > 0 }">
              {{ line }}
            </li>
          </ul>
          <p v-else class="result__sub">기록 내용만으로 분석했어요.</p>
          <!-- AI가 함께 본 완성 사진 (OVENOTE-93). 없으면 숨김 -->
          <ul v-if="photos.length" class="result__photos" aria-label="AI가 함께 본 사진">
            <li v-for="(photo, i) in photos" :key="photo.imageId">
              <img :src="photo.url" :alt="`AI가 함께 본 완성 사진 ${i + 1}`" loading="lazy" />
            </li>
          </ul>
        </div>
        <div class="result__block result__block--next">
          <h3 class="result__label"><LineIcon name="lightbulb" :size="24" /> 다음 시도 제안</h3>
          <ul v-if="analysis.improvements.length" class="result__list">
            <li v-for="(item, i) in analysis.improvements" :key="i" class="result__main">{{ item }}</li>
          </ul>
          <p v-else class="result__main">크게 바꿀 점은 없어요. 같은 조건으로 한 번 더 확인해 보세요.</p>
          <p class="result__sub">한 번에 한 가지 조건을 바꾸면 비교하기 쉬워요.</p>
          <button v-if="isMine" type="button" class="result__link" @click="emit('write-next')">
            다음 기록 남기기 <LineIcon name="arrow-right" :size="18" />
          </button>
        </div>
      </div>

      <!-- 같은 실패를 극복한 남의 공개 기록 (없으면 숨김) -->
      <section v-if="recommendations.length" class="overcome" aria-labelledby="overcome-title">
        <div class="overcome__head">
          <h3 id="overcome-title" class="result__label"><LineIcon name="star" :size="24" /> 같은 실패를 극복한 기록</h3>
          <p class="result__sub">증상이 비슷했던 다른 베이커의 공개 기록이에요. 별 5개로 극복한 기록만 보여 드려요.</p>
        </div>
        <ul class="overcome__list">
          <li v-for="card in recommendations" :key="card.key" class="overcome__card">
            <div class="overcome__meta">
              <TagPill tone="sage">극복 완료</TagPill>
              <span v-if="card.menuName" class="overcome__menu">{{ card.menuName }}</span>
            </div>
            <RouterLink class="overcome__title" :to="card.to">
              <span v-if="card.versionLabel" class="overcome__ver">{{ card.versionLabel }}</span>
              {{ card.title }}
            </RouterLink>
            <p v-if="card.symptomText" class="result__sub">증상 · {{ card.symptomText }}</p>
            <p v-if="card.author" class="overcome__author">{{ card.author }}의 연구실</p>
            <RouterLink v-if="card.solvedTo" class="result__link overcome__solved" :to="card.solvedTo">
              극복한 버전 보기 <LineIcon name="arrow-right" :size="18" />
            </RouterLink>
            <p v-else-if="card.solvedHere" class="overcome__here">
              <LineIcon name="check-circle" :size="18" /> 이 버전에서 극복했어요
            </p>
          </li>
        </ul>
      </section>
    </div>
  </section>
</template>

<style scoped>
.ai {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 26px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-sage);
}

.ai--result {
  display: block;
  background: var(--color-surface);
}

.ai__character {
  width: 110px;
  height: auto;
}

.ai__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.ai__text p {
  margin: 0;
}

.ai__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 34px;
  line-height: 1.3;
}

.ai__question {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.ai__question-text {
  font-weight: 700;
}

.ai__answer {
  width: 100%;
  max-width: 640px;
  padding: 12px 14px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-surface);
  color: var(--color-ink);
  font: inherit;
  resize: vertical;
}

.ai__answer:focus-visible,
.result__link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.ai__error {
  margin: 0;
  color: var(--color-red);
}

.muted {
  color: var(--color-muted);
}

/* ---- 분석 완료 ---- */
.result {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.result__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--color-line);
}

.result__title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-family: var(--font-display);
  font-size: 28px;
  line-height: 1.35;
}

.result__lead {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
}

.result__status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px 7px 11px;
  border-radius: var(--radius-pill);
  background: var(--color-sage);
  color: var(--color-primary);
  font-size: var(--text-small);
  font-weight: 700;
}

.result__stale {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  padding: 14px 18px;
  border-radius: var(--radius-12);
  background: var(--color-cream);
}

.result__stale p {
  flex: 1;
  margin: 0;
}

/* Figma: 예상 원인 314 · 판단 근거 314 · 다음 시도 제안 440 (세로 구분선) */
.result__grid {
  display: grid;
  grid-template-columns: 314fr 314fr 440fr;
  gap: 24px;
}

.result__block {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.result__block--evidence {
  padding-left: 24px;
  border-left: 1px solid var(--color-line);
}

.result__block--next {
  padding: 20px 22px;
  border-radius: var(--radius-12);
  background: var(--color-butter);
}

.result__label {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 20px;
  line-height: 1.35;
}

.ai__photo-hint {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.result__photos {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}

.result__photos img {
  display: block;
  width: 72px;
  height: 72px;
  border: 1px solid var(--color-line);
  border-radius: 12px;
  object-fit: cover;
}

.result__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.result__main {
  margin: 0;
  font-weight: 700;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.result__sub {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.result__link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-primary);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

/* ---- 같은 실패를 극복한 기록 (OVENOTE-120) ---- */
.overcome {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-top: 20px;
  border-top: 1px solid var(--color-line);
}

.overcome__head {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.overcome__list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.overcome__card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 18px 20px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-cream);
}

.overcome__meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.overcome__menu,
.overcome__author {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
}

.overcome__title {
  color: var(--color-ink);
  font-weight: 700;
  line-height: 1.45;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.overcome__title:hover {
  text-decoration: underline;
}

.overcome__ver {
  margin-right: 4px;
  color: var(--color-primary);
}

.overcome__solved {
  margin-top: auto;
  text-decoration: none;
}

.overcome__here {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: auto 0 0;
  color: var(--color-primary);
  font-size: var(--text-small);
  font-weight: 700;
}

.overcome__title:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* Tablet: 다음 시도 제안이 위로, 원인·근거는 두 칸 */
@media (max-width: 1199px) {
  .result__grid {
    grid-template-columns: 1fr 1fr;
  }

  .overcome__list {
    grid-template-columns: 1fr 1fr;
  }

  .result__block--next {
    grid-column: 1 / -1;
    order: -1;
  }
}

@media (max-width: 767px) {
  .ai {
    flex-direction: column;
    align-items: flex-start;
    padding: 20px;
  }

  .ai__character {
    width: 88px;
  }

  .ai__title {
    font-size: 28px;
  }

  .result__title {
    font-size: 24px;
  }

  /* Figma Mobile: 제목 → 상태 → 안내 순서 */
  .result__status {
    order: 1;
    margin-left: 0;
  }

  .result__lead {
    order: 2;
  }

  .result__head {
    flex-direction: column;
    align-items: flex-start;
  }

  .result__grid,
  .overcome__list {
    grid-template-columns: 1fr;
  }

  .result__block--evidence {
    padding: 20px 0 0;
    border-top: 1px solid var(--color-line);
    border-left: 0;
  }
}
</style>
