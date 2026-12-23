<script setup>
// 페이지 대표 사진 고르기 (OVENOTE-67·69). Figma: newseries 'Field / 대표 사진 (선택)' — 프로필 사진 칸과 같은 모양
// 고른 파일은 바로 올리지 않고 부모에 넘긴다(만들기·저장을 누를 때 올림). 형식·크기는 여기서 먼저 확인한다
import { ref, useId } from 'vue'

import { COVER_HINT, COVER_IMAGE_TYPES, validateCoverImage } from '@/utils/pageCover'

defineProps({
  // 지금 보여 줄 사진(고른 파일의 미리보기 또는 저장된 커버). 없으면 메뉴 이름을 보여 준다
  previewUrl: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  // 직접 정한 커버(또는 고른 파일)가 있을 때 '기본 사진으로' 버튼
  canRemove: { type: Boolean, default: false },
  hint: { type: String, default: COVER_HINT },
})

const emit = defineEmits(['pick', 'remove'])

const id = useId()
const error = ref('')

function onChange(event) {
  const file = event.target.files?.[0] ?? null
  event.target.value = '' // 같은 파일을 다시 골라도 change가 나도록
  error.value = validateCoverImage(file)
  if (file && !error.value) emit('pick', file)
}

function onRemove() {
  error.value = ''
  emit('remove')
}
</script>

<template>
  <div class="cover">
    <span :id="`${id}-label`" class="cover__label">대표 사진</span>
    <div class="cover__row">
      <span class="cover__thumb" aria-hidden="true">
        <img v-if="previewUrl" :src="previewUrl" alt="" />
        <span v-else class="cover__placeholder">{{ placeholder }}</span>
      </span>
      <label class="cover__pick">
        사진 선택
        <input
          class="visually-hidden"
          type="file"
          :accept="COVER_IMAGE_TYPES.join(',')"
          :aria-labelledby="`${id}-label`"
          :aria-describedby="`${id}-msg`"
          @change="onChange"
        />
      </label>
      <button v-if="canRemove" type="button" class="cover__remove" @click="onRemove">기본 사진으로</button>
    </div>
    <p v-if="error" :id="`${id}-msg`" class="cover__error" role="alert">{{ error }}</p>
    <p v-else :id="`${id}-msg`" class="cover__hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
.cover {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.cover__label {
  font-size: var(--text-label);
  font-weight: 700;
  line-height: 1.45;
}

.cover__row {
  display: flex;
  align-items: center;
  gap: var(--space-16);
  flex-wrap: wrap;
}

.cover__thumb {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 72px;
  height: 52px;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-peach);
}

.cover__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover__placeholder {
  padding: 0 4px;
  font-size: var(--text-small);
  font-weight: 700;
  text-align: center;
  line-height: 1.2;
}

.cover__pick,
.cover__remove {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch-min);
  padding: 0 20px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-cream);
  color: inherit;
  font: inherit;
  font-size: var(--text-label);
  font-weight: 700;
  cursor: pointer;
}

.cover__remove {
  background: transparent;
}

.cover__pick:focus-within,
.cover__remove:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.cover__hint,
.cover__error {
  margin: 0;
  font-size: var(--text-small);
  line-height: var(--leading-body);
}

.cover__hint {
  color: var(--color-muted);
}

.cover__error {
  color: var(--color-red);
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
</style>
