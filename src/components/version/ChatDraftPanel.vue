<!-- 대화로 기록하기 (OVENOTE-165): 기록 작성 화면 옆에 '몽실이와 나눈 대화' 요약과 몽실이가 고른 바꿔 볼 값을 보여 준다.
     제안은 [적용]을 눌러야 입력칸에 들어간다(AI가 숫자를 잘못 뽑아도 기록이 바로 틀어지지 않게).
     OVENOTE-201: 대화로 페이지를 정한 안내(notice)와 [다른 대화 고르기](change)를 더했다.
     OVENOTE-203: 대화에 나온 만드는 순서(steps)를 보여 주고 [과정에 넣기](apply-steps)로 과정 칸에 넣는다. -->
<script setup>
import { computed } from 'vue'

import mongsilTalking from '@/assets/images/characters/mongsil/talking.png'
import { draftStatus, formatSuggestion, isStepsApplied, isSuggestionApplied, stepsButtonLabel } from '@/utils/chatDraft'

const props = defineProps({
  chat: { type: Object, default: null }, // { title, summary }
  form: { type: Object, required: true },
  suggestions: { type: Array, default: () => [] },
  baseVersionNo: { type: Number, default: null },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  notice: { type: String, default: '' },
  steps: { type: Array, default: () => [] }, // 대화에서 고른 만드는 순서
})
const emit = defineEmits(['apply', 'apply-all', 'retry', 'change', 'apply-steps'])

const stepsApplied = computed(() => isStepsApplied(props.form, props.steps))
const stepsLabel = computed(() => stepsButtonLabel(props.form, props.steps))

const rows = computed(() =>
  props.suggestions.map((s) => ({
    s,
    key: `${s.kind}:${s.field}`,
    text: formatSuggestion(s),
    applied: isSuggestionApplied(props.form, s),
  })),
)
const pending = computed(() => rows.value.filter((r) => !r.applied).length)
const status = computed(() =>
  draftStatus({
    loading: props.loading,
    error: props.error,
    suggestions: props.suggestions,
    baseVersionNo: props.baseVersionNo,
  }),
)
</script>

<template>
  <section class="card draft" aria-labelledby="draft-title">
    <div class="draft__head">
      <img class="draft__avatar" :src="mongsilTalking" alt="" />
      <div>
        <p class="draft__label">몽실이와 나눈 대화</p>
        <h2 id="draft-title" class="draft__title">{{ chat?.title || '대화에서 이어 쓰는 기록' }}</h2>
      </div>
    </div>
    <p v-if="notice" class="draft__notice" role="status">{{ notice }}</p>
    <p v-if="chat?.summary" class="draft__summary">{{ chat.summary }}</p>

    <h3 class="draft__sub">바꿔 볼 값</h3>
    <p class="draft__status" :class="{ 'draft__status--error': error }" role="status">{{ status }}</p>
    <button v-if="error" type="button" class="draft__link" @click="emit('retry')">다시 고르기</button>

    <ul v-if="rows.length" class="draft__list">
      <li v-for="row in rows" :key="row.key" class="suggest" :class="{ 'suggest--applied': row.applied }">
        <div class="suggest__body">
          <p class="suggest__label">{{ row.text.label }}</p>
          <p class="suggest__change">
            <span class="suggest__before">{{ row.text.before }}</span>
            <span aria-hidden="true">→</span>
            <span class="visually-hidden">에서</span>
            <strong>{{ row.text.after }}</strong>
          </p>
          <p v-if="row.s.reason" class="suggest__reason">{{ row.s.reason }}</p>
        </div>
        <button
          type="button"
          class="suggest__apply"
          :disabled="row.applied"
          :aria-label="row.applied ? `${row.text.label} 적용됨` : `${row.text.label} ${row.text.after}로 적용`"
          @click="emit('apply', row.s)"
        >
          {{ row.applied ? '적용됨' : '적용' }}
        </button>
      </li>
    </ul>
    <button v-if="pending > 1" type="button" class="draft__all" @click="emit('apply-all')">
      남은 {{ pending }}개 모두 적용
    </button>

    <template v-if="steps.length">
      <h3 class="draft__sub">만드는 순서</h3>
      <ol class="draft__steps">
        <li v-for="(step, i) in steps" :key="i">{{ step }}</li>
      </ol>
      <button
        type="button"
        class="draft__all draft__steps-apply"
        :class="{ 'draft__steps-apply--done': stepsApplied }"
        :disabled="stepsApplied"
        @click="emit('apply-steps')"
      >
        {{ stepsLabel }}
      </button>
    </template>

    <button type="button" class="draft__link" @click="emit('change')">다른 대화 고르기</button>
  </section>
</template>

<style scoped>
.draft {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.draft__head {
  display: flex;
  gap: 12px;
  align-items: center;
}

.draft__avatar {
  flex: none;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: var(--color-butter);
  object-fit: cover;
  object-position: 50% 20%;
}

.draft__label,
.draft__status {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
  line-height: 1.5;
  word-break: keep-all;
}

.draft__status--error {
  color: var(--color-red);
}

.draft__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.draft__notice {
  margin: 0;
  padding: 10px 14px;
  border-radius: var(--radius-12);
  background: var(--color-sage);
  font-size: var(--text-label);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.draft__summary {
  margin: 0;
  padding: 12px 14px;
  border-radius: var(--radius-12);
  background: var(--color-cream);
  font-size: var(--text-label);
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.draft__sub {
  margin: 4px 0 0;
  font-size: var(--text-body);
  font-weight: 700;
}

.draft__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.suggest {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-surface);
}

.suggest--applied {
  background: var(--color-sage);
}

.suggest__body {
  flex: 1;
  min-width: 0;
}

.suggest__label,
.suggest__change,
.suggest__reason {
  margin: 0;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.suggest__label {
  color: var(--color-muted);
  font-size: var(--text-small);
}

.suggest__change {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: baseline;
  font-size: var(--text-body);
}

.suggest__before {
  color: var(--color-muted);
  text-decoration: line-through;
}

.suggest__reason {
  font-size: var(--text-small);
}

.suggest__apply,
.draft__all {
  flex: none;
  min-height: 36px;
  padding: 0 14px;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--color-butter);
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-label);
  font-weight: 700;
  cursor: pointer;
}

.suggest__apply:disabled {
  background: transparent;
  color: var(--color-ink);
  cursor: default;
}

.draft__all {
  align-self: flex-start;
  min-height: var(--touch-min);
  border: 1px solid var(--color-line);
  background: var(--color-surface);
}

.draft__steps {
  margin: 0;
  padding: 12px 14px 12px 32px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-surface);
  font-size: var(--text-label);
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.draft__steps li + li {
  margin-top: 4px;
}

.draft__steps-apply {
  background: var(--color-butter);
  border-color: transparent;
}

.draft__steps-apply--done {
  background: var(--color-sage);
  cursor: default;
}

.draft__link {
  align-self: flex-start;
  min-height: var(--touch-min);
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-primary);
  font: inherit;
  font-size: var(--text-label);
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}

.suggest__apply:focus-visible,
.draft__all:focus-visible,
.draft__link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
