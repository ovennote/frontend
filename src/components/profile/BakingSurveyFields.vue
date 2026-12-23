<!-- 베이킹 취향 설문 칸 (OVENOTE-191): 베이킹 경험(하나) + 관심 있는 베이킹(여러 개).
     온보딩 1단계와 프로필 '베이킹 취향' 카드가 함께 쓴다. 둘 다 고르지 않아도 된다 -->
<script setup>
import { computed } from 'vue'

import TagPill from '@/components/common/TagPill.vue'
import { EXPERIENCE_OPTIONS, interestChoices, toggleInterest } from '@/utils/bakingProfile'

const props = defineProps({
  menus: { type: Array, default: () => [] },
})
const experience = defineModel('experience', { type: String, default: '' })
const interests = defineModel('interests', { type: Array, default: () => [] })

const choices = computed(() => interestChoices(props.menus))

function pickExperience(value) {
  // 고른 걸 다시 누르면 선택을 푼다 (답하지 않음으로)
  experience.value = experience.value === value ? '' : value
}
</script>

<template>
  <div class="survey">
    <fieldset class="survey__group">
      <legend class="survey__legend">베이킹 경험</legend>
      <div class="levels">
        <button
          v-for="option in EXPERIENCE_OPTIONS"
          :key="option.value"
          type="button"
          class="level"
          :class="{ 'level--on': experience === option.value }"
          :aria-pressed="experience === option.value"
          @click="pickExperience(option.value)"
        >
          <span class="level__label">{{ option.label }}</span>
          <span class="level__hint">{{ option.hint }}</span>
        </button>
      </div>
    </fieldset>

    <fieldset class="survey__group">
      <legend class="survey__legend">관심 있는 베이킹 <span class="survey__optional">(여러 개 골라도 돼요)</span></legend>
      <p v-if="!choices.length" class="survey__empty">분류를 불러오지 못했어요. 나중에 내 베이킹 프로필에서 고를 수 있어요.</p>
      <div v-for="c in choices" :key="c.category" class="interests">
        <p class="interests__category">{{ c.category }}</p>
        <div class="interests__chips">
          <TagPill
            v-for="name in c.groups"
            :key="name"
            as="button"
            :class="{ pop: interests.includes(name) }"
            :pressed="interests.includes(name)"
            @click="interests = toggleInterest(interests, name)"
          >
            {{ name }}
          </TagPill>
        </div>
      </div>
    </fieldset>
  </div>
</template>

<style scoped>
.survey {
  display: flex;
  flex-direction: column;
  gap: var(--space-24);
}

.survey__group {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.survey__legend {
  padding: 0;
  margin-bottom: 12px;
  font-size: var(--text-label);
  font-weight: 700;
}

.survey__optional,
.survey__empty {
  color: var(--color-muted);
  font-weight: 400;
}

.survey__empty {
  margin: 0;
  font-size: var(--text-small);
}

/* 경험: 2×2 카드 (모바일 1열) */
.levels {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.level {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-height: 72px;
  padding: 14px 16px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-surface);
  color: var(--color-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color var(--dur-fast) var(--ease-out),
    background-color var(--dur-fast) var(--ease-out),
    transform var(--dur-fast) var(--ease-out);
}

.level:hover {
  border-color: var(--color-ink);
}

.level:active {
  transform: scale(0.98);
}

.level--on {
  border-color: var(--color-ink);
  background: var(--color-butter);
}

.level:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.level__label {
  font-size: var(--text-body);
  font-weight: 700;
}

.level__hint {
  color: var(--color-muted);
  font-size: var(--text-small);
  line-height: 1.45;
}

.level--on .level__hint {
  color: var(--color-ink);
}

.interests {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr);
  align-items: start;
  gap: 12px;
}

.interests__category {
  margin: 0;
  padding-top: 8px;
  color: var(--color-muted);
  font-size: var(--text-small);
  font-weight: 700;
}

.interests__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

@media (max-width: 767px) {
  .levels {
    grid-template-columns: minmax(0, 1fr);
  }

  .interests {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }

  .interests__category {
    padding-top: 0;
  }
}
</style>
