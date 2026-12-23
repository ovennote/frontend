<!-- 몽실이 대화 불러오기 (OVENOTE-201): 기록 작성 화면 옆에서 저장한 몽실이 대화를 골라
     대화 요약과 바꿔 볼 값을 채운다(ChatDraftPanel로 바뀜). 목록은 펼칠 때 한 번만 불러온다. -->
<script setup>
import { ref } from 'vue'

import mongsilTalking from '@/assets/images/characters/mongsil/talking.png'
import { chatApi } from '@/api/chat'
import { formatDate } from '@/utils/bakingPage'
import { chatPickSummary } from '@/utils/chatDraft'

const PICK_LIST_SIZE = 10 // 최근에 저장한 대화만

const emit = defineEmits(['pick'])

const open = ref(false)
const loading = ref(false)
const loaded = ref(false)
const error = ref('')
const items = ref([])
const total = ref(0)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await chatApi.listSessions({ saved: true, size: PICK_LIST_SIZE })
    items.value = data.items
    total.value = data.total
    loaded.value = true
  } catch {
    error.value = '저장한 대화를 불러오지 못했어요.'
  } finally {
    loading.value = false
  }
}

function toggle() {
  open.value = !open.value
  if (open.value && !loaded.value && !loading.value) load()
}
</script>

<template>
  <section class="card pick" aria-labelledby="chat-pick-title">
    <div class="pick__head">
      <img class="pick__avatar" :src="mongsilTalking" alt="" />
      <div>
        <h2 id="chat-pick-title" class="pick__title">몽실이 대화 불러오기</h2>
        <p class="pick__lead">저장한 대화를 고르면 요약과 바꿔 볼 값을 옆에 채워 줘요.</p>
      </div>
    </div>
    <button type="button" class="pick__toggle" :aria-expanded="open" aria-controls="chat-pick-list" @click="toggle">
      {{ open ? '접기' : '저장한 대화 보기' }}
    </button>

    <div v-if="open" id="chat-pick-list" class="pick__body">
      <p v-if="loading" class="pick__status" role="status">불러오는 중이에요…</p>
      <template v-else-if="error">
        <p class="pick__status pick__status--error" role="alert">{{ error }}</p>
        <button type="button" class="pick__link" @click="load">다시 불러오기</button>
      </template>
      <template v-else-if="!items.length">
        <p class="pick__status">아직 저장한 대화가 없어요. 몽실이와 이야기한 뒤 [대화 저장]을 눌러 주세요.</p>
        <RouterLink class="pick__link" :to="{ name: 'ai-baking' }">몽실이에게 물어보기</RouterLink>
      </template>
      <ul v-else class="pick__list">
        <li v-for="item in items" :key="item.sessionId">
          <button type="button" class="pick__item" @click="emit('pick', item)">
            <span class="pick__item-title">{{ item.title || '제목 없는 대화' }}</span>
            <span v-if="item.summary" class="pick__item-summary">{{ chatPickSummary(item.summary) }}</span>
            <span class="pick__item-date">{{ formatDate(item.savedAt) }} 저장</span>
          </button>
        </li>
      </ul>
      <p v-if="total > items.length" class="pick__status">최근에 저장한 대화 {{ items.length }}개만 보여요.</p>
    </div>
  </section>
</template>

<style scoped>
.pick {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pick__head {
  display: flex;
  gap: 12px;
  align-items: center;
}

.pick__avatar {
  flex: none;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: var(--color-butter);
  object-fit: cover;
  object-position: 50% 20%;
}

.pick__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
  line-height: 1.35;
}

.pick__lead,
.pick__status {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
  line-height: 1.5;
  word-break: keep-all;
}

.pick__status--error {
  color: var(--color-red);
}

.pick__toggle {
  align-self: flex-start;
  min-height: var(--touch-min);
  padding: 0 16px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-label);
  font-weight: 700;
  cursor: pointer;
}

.pick__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pick__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pick__item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-surface);
  color: var(--color-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color var(--dur-fast);
}

.pick__item:hover {
  border-color: var(--color-primary);
}

.pick__item-title {
  font-size: var(--text-body);
  font-weight: 700;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.pick__item-summary {
  font-size: var(--text-small);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.pick__item-date {
  color: var(--color-muted);
  font-size: var(--text-small);
}

.pick__link {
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
  display: inline-flex;
  align-items: center;
}

.pick__toggle:focus-visible,
.pick__item:focus-visible,
.pick__link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
</style>
