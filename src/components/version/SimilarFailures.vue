<!-- '나와 비슷한 실패' (OVENOTE-157). API 명세 11장 POST /versions/{id}/similar/ — 내 기록에서만 보인다.
     Figma 시안이 없어 '같은 실패를 극복한 기록'(AnalysisPanel) 카드 톤을 따랐다.
     찾기에 GMS 크레딧이 들 수 있어 화면을 열 때 자동으로 부르지 않고 '찾기'를 눌렀을 때만 부른다.
     OVENOTE-171: 기록 상세에서는 위쪽 '나와 비슷한 실패 찾기' 버튼을 눌러야 이 칸이 열리므로(auto-start)
     열리자마자 찾는다. 닫기를 누르면 'close'를 보낸다. -->
<script setup>
import { computed, onMounted, ref, watch } from 'vue'

import mongsilCompare from '@/assets/images/characters/mongsil/compare-records.png'
import LineIcon from '@/components/common/LineIcon.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import { searchApi } from '@/api/search'
import { SIMILAR_PAGE_SIZE, hasMore, resultsNote, similarCard } from '@/utils/similar'

const props = defineProps({
  versionId: { type: Number, required: true },
  autoStart: { type: Boolean, default: false },
})
const emit = defineEmits(['close'])

const state = ref('idle') // idle | loading | ready | error
const items = ref([])
const total = ref(0)
const page = ref(0)
const method = ref('meaning')
const overcomeOnly = ref(false)
const loadingMore = ref(false)
const moreError = ref('')

const cards = computed(() => items.value.map(similarCard))
const canLoadMore = computed(() => hasMore(items.value.length, total.value))
const note = computed(() => resultsNote({ total: total.value, method: method.value, overcomeOnly: overcomeOnly.value }))

async function fetchPage(nextPage) {
  return searchApi.similarToVersion(props.versionId, {
    overcomeOnly: overcomeOnly.value,
    page: nextPage,
    size: SIMILAR_PAGE_SIZE,
  })
}

async function search() {
  state.value = 'loading'
  moreError.value = ''
  try {
    const data = await fetchPage(1)
    items.value = data.items
    total.value = data.total
    method.value = data.method
    page.value = 1
    state.value = 'ready'
  } catch {
    state.value = 'error'
  }
}

async function loadMore() {
  loadingMore.value = true
  moreError.value = ''
  try {
    const data = await fetchPage(page.value + 1)
    const seen = new Set(items.value.map((i) => i.versionId))
    items.value = [...items.value, ...data.items.filter((i) => !seen.has(i.versionId))]
    total.value = data.total
    page.value += 1
  } catch {
    moreError.value = '더 불러오지 못했어요. 잠시 후 다시 눌러 주세요.'
  } finally {
    loadingMore.value = false
  }
}

// 이미 찾은 뒤 '극복한 기록만'을 바꾸면 바로 다시 찾는다
watch(overcomeOnly, () => {
  if (state.value === 'ready' || state.value === 'error') search()
})

// 다른 기록으로 옮겨 가면 처음 상태로
watch(
  () => props.versionId,
  () => {
    state.value = 'idle'
    items.value = []
    total.value = 0
    page.value = 0
    if (props.autoStart) search()
  },
)

onMounted(() => {
  if (props.autoStart) search()
})
</script>

<template>
  <section class="similar" aria-labelledby="similar-title">
    <header class="similar__head">
      <img class="similar__character" :src="mongsilCompare" alt="" />
      <div class="similar__copy">
        <h2 id="similar-title" class="similar__title">
          <LineIcon name="search" :size="24" />
          나와 비슷한 실패
        </h2>
        <p class="similar__lead">같은 메뉴에서 증상이 비슷했던 다른 베이커의 공개 기록을 찾아봐요.</p>
      </div>
      <div class="similar__controls">
        <label class="check">
          <input v-model="overcomeOnly" type="checkbox" :disabled="state === 'loading'" />
          <span>극복한 기록만</span>
        </label>
        <PillButton v-if="state === 'idle' && !autoStart" @click="search">비슷한 실패 찾기</PillButton>
        <button v-if="autoStart" type="button" class="similar__close" aria-label="나와 비슷한 실패 닫기" @click="emit('close')">
          <LineIcon name="close" :size="20" />
        </button>
      </div>
    </header>

    <p v-if="state === 'loading'" class="status" role="status">비슷한 실패를 찾는 중이에요…</p>
    <div v-else-if="state === 'error'" class="status status--error" role="alert">
      <span>비슷한 실패를 찾지 못했어요. 잠시 후 다시 시도해 주세요.</span>
      <PillButton variant="surface" :arrow="false" @click="search">다시 시도</PillButton>
    </div>

    <template v-else-if="state === 'ready'">
      <p class="status" role="status">{{ note }}</p>
      <ul v-if="cards.length" class="similar__list">
        <li v-for="card in cards" :key="card.key" class="card">
          <img v-if="card.photo" class="card__photo" :src="card.photo" alt="" />
          <div class="card__body">
            <p class="card__meta">
              <TagPill v-if="card.overcome" tone="sage">극복 완료</TagPill>
              <span class="card__menu">{{ card.menuName }}</span>
            </p>
            <RouterLink class="card__title" :to="card.to">
              <span v-if="card.versionLabel" class="card__ver">{{ card.versionLabel }}</span>
              {{ card.title }}
            </RouterLink>
            <p v-if="card.symptoms.length" class="card__sub">증상 · {{ card.symptoms.join(', ') }}</p>
            <p v-if="card.text" class="card__text">{{ card.text }}</p>
            <p v-if="card.author" class="card__sub">{{ card.author }}의 연구실</p>
            <RouterLink v-if="card.solvedTo" class="card__solved" :to="card.solvedTo">
              극복한 버전 보기 <LineIcon name="arrow-right" :size="18" />
            </RouterLink>
            <p v-else-if="card.solvedHere" class="card__here">
              <LineIcon name="check-circle" :size="18" /> 이 버전에서 극복했어요
            </p>
          </div>
        </li>
      </ul>
      <div v-if="canLoadMore || moreError" class="similar__more">
        <PillButton v-if="canLoadMore" variant="surface" :arrow="false" :loading="loadingMore" @click="loadMore">
          더 보기
        </PillButton>
        <p v-if="moreError" class="status status--error" role="alert">{{ moreError }}</p>
      </div>
    </template>
  </section>
</template>

<style scoped>
.similar {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 26px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.similar__head {
  display: flex;
  align-items: center;
  gap: 20px;
}

.similar__character {
  flex: none;
  width: 72px;
  height: 72px;
  object-fit: contain;
}

.similar__copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.similar__title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: var(--text-h3);
  font-weight: 700;
}

.similar__title .line-icon {
  color: var(--color-primary);
}

.similar__lead {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.similar__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 12px 16px;
}

.check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: var(--touch-min);
  font-size: var(--text-label);
  cursor: pointer;
}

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
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-12);
  color: var(--color-red);
}

.similar__list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-cream);
}

.card__photo {
  display: block;
  width: 100%;
  height: 120px;
  object-fit: cover;
}

.card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  padding: 16px 18px 18px;
}

.card__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  margin: 0;
}

.card__menu,
.card__sub {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
}

.card__title {
  color: var(--color-ink);
  font-weight: 700;
  line-height: 1.45;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.card__title:hover {
  text-decoration: underline;
}

.card__title:focus-visible,
.card__solved:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.card__ver {
  margin-right: 4px;
  color: var(--color-primary);
}

.card__text {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  font-size: var(--text-label);
  line-height: 1.6;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.card__solved {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: auto;
  color: var(--color-primary);
  font-size: var(--text-label);
  font-weight: 700;
  text-decoration: none;
}

.card__here {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: auto 0 0;
  color: var(--color-primary);
  font-size: var(--text-small);
  font-weight: 700;
}

.similar__more {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

@media (max-width: 1199px) {
  .similar__list {
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 767px) {
  .similar {
    padding: 20px;
  }

  .similar__head {
    flex-wrap: wrap;
  }

  .similar__character {
    width: 56px;
    height: 56px;
  }

  .similar__controls {
    flex-basis: 100%;
    justify-content: space-between;
  }

  .similar__list {
    grid-template-columns: 1fr;
  }
}
.similar__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-surface);
  color: var(--color-ink);
  cursor: pointer;
}

.similar__close:focus-visible {
  outline: 3px solid var(--color-butter);
  outline-offset: 2px;
}
</style>
