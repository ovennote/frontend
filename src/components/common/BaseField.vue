<script setup>
// Figma: OVENOTE / Field / Notebook — 라벨 + 입력 영역(52px 이상, 크림 배경). 오류는 항목 아래에 표시
// as: 'input'(기본) | 'select'(options 필요) | 'textarea'
import { useId } from 'vue'

defineOptions({ inheritAttrs: false })

const model = defineModel({ type: String, default: '' })

defineProps({
  label: { type: String, required: true },
  required: { type: Boolean, default: false },
  error: { type: String, default: '' },
  hint: { type: String, default: '' },
  as: { type: String, default: 'input', validator: (v) => ['input', 'select', 'textarea'].includes(v) },
  // select용: [{ value, label }]
  options: { type: Array, default: () => [] },
})

const id = useId()
</script>

<template>
  <div class="field">
    <label class="field__label" :for="id">
      {{ label }}<span v-if="required" aria-hidden="true"> *</span>
    </label>
    <select
      v-if="as === 'select'"
      :id="id"
      v-model="model"
      class="field__input field__input--select"
      :class="{ 'field__input--error': error }"
      :aria-invalid="Boolean(error)"
      :aria-describedby="error || hint ? `${id}-msg` : undefined"
      :required="required"
      v-bind="$attrs"
    >
      <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
    </select>
    <textarea
      v-else-if="as === 'textarea'"
      :id="id"
      v-model="model"
      class="field__input field__input--textarea"
      :class="{ 'field__input--error': error }"
      :aria-invalid="Boolean(error)"
      :aria-describedby="error || hint ? `${id}-msg` : undefined"
      :required="required"
      v-bind="$attrs"
    />
    <input
      v-else
      :id="id"
      v-model="model"
      class="field__input"
      :class="{ 'field__input--error': error }"
      :aria-invalid="Boolean(error)"
      :aria-describedby="error || hint ? `${id}-msg` : undefined"
      :required="required"
      v-bind="$attrs"
    />
    <p v-if="error" :id="`${id}-msg`" class="field__message field__message--error" role="alert">
      {{ error }}
    </p>
    <p v-else-if="hint" :id="`${id}-msg`" class="field__message">{{ hint }}</p>
  </div>
</template>

<style scoped>
.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.field__label {
  font-size: var(--text-label);
  font-weight: 700;
  line-height: 1.45;
}

.field__input {
  width: 100%;
  min-height: 52px;
  padding: 16px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-cream);
  font-size: var(--text-body);
  line-height: 1.45;
}

/* 기본 화살표 대신 같은 색의 화살표를 오른쪽 16px에 */
.field__input--select {
  appearance: none;
  padding-right: 44px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%23422919' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 16px center;
  cursor: pointer;
}

.field__input--textarea {
  min-height: 96px;
  resize: vertical;
}

.field__input::placeholder {
  color: var(--color-ink);
  opacity: 0.55;
}

.field__input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.field__input--error {
  border-color: var(--color-red);
}

.field__message {
  margin: 0;
  font-size: var(--text-small);
  line-height: var(--leading-body);
  color: var(--color-muted);
}

.field__message--error {
  color: var(--color-red);
}
</style>
