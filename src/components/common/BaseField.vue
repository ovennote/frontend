<script setup>
// Figma: OVENOTE / Field / Notebook — 라벨 + 입력 영역(52px 이상, 크림 배경). 오류는 항목 아래에 표시
import { useId } from 'vue'

defineOptions({ inheritAttrs: false })

const model = defineModel({ type: String, default: '' })

defineProps({
  label: { type: String, required: true },
  required: { type: Boolean, default: false },
  error: { type: String, default: '' },
  hint: { type: String, default: '' },
})

const id = useId()
</script>

<template>
  <div class="field">
    <label class="field__label" :for="id">
      {{ label }}<span v-if="required" aria-hidden="true"> *</span>
    </label>
    <input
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
