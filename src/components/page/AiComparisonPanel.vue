<!-- AI 비교 분석 (OVENOTE-159). API 명세 8-2 /pages/{pageId}/comparison/
     시리즈의 모든 버전(비공개 포함)을 AI가 한 번에 비교한다. 결과는 PageDetail.comparison으로 함께 온다.
     Figma 시안이 없어 버전 비교 화면의 panel 톤과 '나와 비슷한 실패' 카드 톤을 따랐다.
     GMS 크레딧이 들어서 화면을 열 때 자동으로 부르지 않고 버튼을 눌렀을 때만 부른다. -->
<script setup>
import { computed, ref, watch } from 'vue'

import mongsilAnalyzing from '@/assets/images/characters/mongsil/analyzing.png'
import mongsilComplete from '@/assets/images/characters/mongsil/analysis-complete.png'
import LineIcon from '@/components/common/LineIcon.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import { comparisonApi } from '@/api/comparison'
import { comparisonFailure, comparisonMeta, comparisonSections, hasPrivateVersion } from '@/utils/aiComparison'

const props = defineProps({
  page: { type: Object, required: true },
  isOwner: { type: Boolean, default: false },
})

const comparison = ref(props.page.comparison ?? null)
const requesting = ref(false)
const message = ref('')
const notice = ref('')
const savingVisibility = ref(false)
// 비공개 버전이 섞였을 때 고르는 결과 공개 여부. 기본은 '나만 보기'(비공개 글 내용이 실수로 공개되지 않게)
const choosePublic = ref(props.page.comparison?.isPublic ?? false)

const sections = computed(() => comparisonSections(comparison.value))
const meta = computed(() => comparisonMeta(comparison.value))
const needsChoice = computed(() => hasPrivateVersion(props.page.versions))
const canRequest = computed(() => props.isOwner && (!comparison.value || comparison.value.canRecompare))

async function request() {
  requesting.value = true
  message.value = ''
  notice.value = ''
  try {
    comparison.value = await comparisonApi.request(props.page.pageId, needsChoice.value ? choosePublic.value : undefined)
  } catch (e) {
    const failure = comparisonFailure(e)
    if (failure.comparison) comparison.value = failure.comparison
    notice.value = failure.notice ?? ''
    message.value = failure.message ?? ''
  } finally {
    requesting.value = false
  }
}

async function toggleVisibility(event) {
  const next = event.target.checked
  savingVisibility.value = true
  message.value = ''
  try {
    const data = await comparisonApi.setVisibility(props.page.pageId, next)
    comparison.value = { ...comparison.value, isPublic: data.isPublic }
  } catch {
    event.target.checked = !next
    message.value = '공개 여부를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    savingVisibility.value = false
  }
}

watch(
  () => props.page.pageId,
  () => {
    comparison.value = props.page.comparison ?? null
    choosePublic.value = props.page.comparison?.isPublic ?? false
    message.value = ''
    notice.value = ''
  },
)
</script>

<template>
  <section class="ai-compare" aria-labelledby="ai-compare-title">
    <header class="ai-compare__head">
      <img class="ai-compare__character" :src="requesting ? mongsilAnalyzing : mongsilComplete" alt="" />
      <div class="ai-compare__copy">
        <h2 id="ai-compare-title" class="ai-compare__title">
          <LineIcon name="sparkles" :size="24" />
          AI 비교 분석
        </h2>
        <p v-if="comparison" class="ai-compare__lead">
          {{ meta }}
          <TagPill v-if="isOwner" :tone="comparison.isPublic ? 'sage' : 'peach'">
            {{ comparison.isPublic ? '공개' : '나만 보기' }}
          </TagPill>
        </p>
        <p v-else class="ai-compare__lead">
          모든 버전을 한 번에 살펴보고, 어떤 변화가 효과 있었는지 알려 드려요.
        </p>
      </div>
    </header>

    <div v-if="canRequest && !requesting" class="ai-compare__request">
      <fieldset v-if="needsChoice" class="choice">
        <legend class="choice__legend">
          <LineIcon name="lock" :size="18" /> 비공개 버전도 함께 비교해요. 결과를 공개할까요?
        </legend>
        <label class="choice__option">
          <input v-model="choosePublic" type="radio" name="ai-compare-public" :value="true" />
          <span>결과 공개</span>
        </label>
        <label class="choice__option">
          <input v-model="choosePublic" type="radio" name="ai-compare-public" :value="false" />
          <span>나만 보기</span>
        </label>
      </fieldset>
      <p v-if="comparison?.canRecompare" class="status">새 버전이 생겼어요. 다시 비교하면 지난 결과를 덮어써요.</p>
      <PillButton @click="request">{{ comparison ? '새 버전까지 다시 비교' : 'AI 비교 분석 받기' }}</PillButton>
    </div>

    <p v-if="requesting" class="status" role="status">몽실이가 버전들을 비교하고 있어요… 10초쯤 걸려요.</p>
    <p v-if="notice" class="status" role="status">{{ notice }}</p>
    <p v-if="message" class="status status--error" role="alert">{{ message }}</p>

    <template v-if="comparison && !requesting">
      <ul class="ai-compare__sections">
        <li v-for="section in sections" :key="section.key" class="section" :class="`section--${section.key}`">
          <h3 class="section__title"><LineIcon :name="section.icon" :size="20" /> {{ section.title }}</h3>
          <ul v-if="section.items.length" class="section__items">
            <li v-for="(item, i) in section.items" :key="i">{{ item }}</li>
          </ul>
          <p v-else class="section__empty">{{ section.empty }}</p>
        </li>
      </ul>

      <footer class="ai-compare__foot">
        <p class="ai-compare__hint">
          AI가 기록을 바탕으로 정리한 내용이에요. 여러 값을 함께 바꾼 버전은 원인이 섞여 있을 수 있어요.
          <template v-if="isOwner && !comparison.canRecompare">새 버전을 기록하면 다시 비교할 수 있어요.</template>
        </p>
        <label v-if="isOwner" class="check">
          <input type="checkbox" :checked="comparison.isPublic" :disabled="savingVisibility" @change="toggleVisibility" />
          <span>다른 사람에게 결과 공개</span>
        </label>
      </footer>
    </template>
  </section>
</template>

<style scoped>
.ai-compare {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 26px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.ai-compare__head {
  display: flex;
  align-items: center;
  gap: 20px;
}

.ai-compare__character {
  flex: none;
  width: 72px;
  height: 72px;
  object-fit: contain;
}

.ai-compare__copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.ai-compare__title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-family: var(--font-display);
  font-size: 26px;
  font-weight: 700;
  line-height: 1.3;
}

.ai-compare__title .line-icon {
  color: var(--color-primary);
}

.ai-compare__lead {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.ai-compare__request {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}

.choice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 20px;
  margin: 0;
  padding: 14px 16px;
  border: 0;
  border-radius: var(--radius-12);
  background: var(--color-cream);
}

.choice__legend {
  display: flex;
  float: left;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 0;
  font-size: var(--text-label);
  font-weight: 700;
}

.choice__option,
.check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: var(--touch-min);
  font-size: var(--text-label);
  cursor: pointer;
}

.choice__option input,
.check input {
  width: 18px;
  height: 18px;
  accent-color: var(--color-primary);
}

.status {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-body);
}

.status--error {
  color: var(--color-red);
}

.ai-compare__sections {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: 18px;
  border-radius: var(--radius-12);
  background: var(--color-cream);
}

.section--effectiveChanges {
  background: var(--color-sage);
}

.section--nextSuggestion {
  background: var(--color-butter);
}

.section__title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: var(--text-body);
  font-weight: 700;
}

.section__title .line-icon {
  color: var(--color-primary);
}

.section__items {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding-left: 18px;
  font-size: var(--text-label);
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.section__empty {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-label);
}

.ai-compare__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
}

.ai-compare__hint {
  flex: 1;
  min-width: 240px;
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
}

@media (max-width: 1199px) {
  .ai-compare__sections {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 767px) {
  .ai-compare {
    padding: 20px;
  }

  .ai-compare__character {
    width: 56px;
    height: 56px;
  }

  .ai-compare__title {
    font-size: 22px;
  }

  .ai-compare__hint {
    min-width: 0;
    flex-basis: 100%;
  }
}
</style>
