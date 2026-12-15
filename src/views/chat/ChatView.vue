<!-- AI 베이킹 챗봇 (OVENOTE-109). Figma: v2 · chat / 몽실이와 함께 굽는 시간 (1440 · 390)
     왼쪽 '나의 베이킹 대화'(몽실이 말풍선 · 내 질문 · 빠른 질문 태그 · 질문 입력), 오른쪽 '함께 참고하는 기록'(참고할 페이지 · 최근 버전 · 오븐 메모).
     API 명세 14장: 답은 SSE로 글자가 흘러나오고, 질문·답은 답이 끝난 뒤 서버에 함께 저장된다.
     내 버전 화면에서 열면 ?versionId= 로 그 기록을 보며 이야기한다("굽는 중" 모드). -->
<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import mongsilTalking from '@/assets/images/characters/mongsil/talking.png'
import mongsilWelcome from '@/assets/images/characters/mongsil/welcome.png'
import BaseField from '@/components/common/BaseField.vue'
import NoteCard from '@/components/common/NoteCard.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import { chatApi } from '@/api/chat'
import { pagesApi } from '@/api/pages'
import { usersApi } from '@/api/users'
import { versionsApi } from '@/api/versions'
import { useAuthStore } from '@/stores/auth'
import { parseApiError } from '@/utils/apiErrors'
import {
  CHAT_CONTENT_MAX,
  CHAT_NOTICE,
  QUICK_PROMPTS,
  chatGreeting,
  ovenNoteLines,
  pageOptions,
  referenceLines,
  validateQuestion,
} from '@/utils/chat'

const PAGE_LIST_SIZE = 50 // 서버 최대

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const loading = ref(true)
const loadError = ref('')

const pages = ref([]) // 내 베이킹 페이지 (참고할 페이지 선택지)
const oven = ref(null)
const selectedPageId = ref('')
const refVersion = ref(null) // 함께 참고하는 버전(VersionDetail). 대화를 시작할 때 versionId로 보낸다
const refPicked = ref(false) // 기록 화면에서 골라 온 버전이면 true (아니면 페이지의 최근 버전)
const refLoading = ref(false)

const sessionId = ref(null) // 첫 질문을 보낼 때 만든다
const messages = ref([]) // [{ key, role, content, sources, pending }]
const draft = ref('')
const draftError = ref('')
const sendError = ref('')
const sending = ref(false)
const notice = ref('')

const askEl = ref(null)
const listEl = ref(null)
let controller = null
let keySeq = 0
let skipQueryReload = false // 페이지를 바꾸며 주소의 versionId를 지울 때는 다시 불러오지 않는다

const nickname = computed(() => auth.user?.nickname ?? '')
const greeting = computed(() => chatGreeting(nickname.value, refPicked.value ? refVersion.value : null))
const currentPage = computed(() =>
  refVersion.value ? { pageId: refVersion.value.pageId, title: refVersion.value.pageTitle } : null,
)
const options = computed(() => pageOptions(pages.value, currentPage.value))
const refLines = computed(() => referenceLines(refVersion.value, { picked: refPicked.value }))
const ovenLines = computed(() => ovenNoteLines(oven.value))
const selectedPage = computed(() => pages.value.find((p) => String(p.pageId) === selectedPageId.value))

function toMessage(item) {
  return { key: `m${item.messageId}`, role: item.role, content: item.content, sources: item.sources ?? [] }
}

function resetConversation() {
  controller?.abort()
  sessionId.value = null
  messages.value = []
  sendError.value = ''
}

// 버전 하나를 참고 기록으로. 볼 수 없으면(지워짐 등) 참고 없이
async function useVersion(versionId, { picked }) {
  if (!versionId) {
    refVersion.value = null
    return
  }
  try {
    const version = await versionsApi.getVersion(versionId)
    if (!version.isMine) throw new Error('NOT_MINE') // 챗봇은 내 기록만 본다
    refVersion.value = version
    refPicked.value = picked
    selectedPageId.value = String(version.pageId)
  } catch {
    refVersion.value = null
    refPicked.value = false
  }
}

// 지난 대화 이어 보기: 가장 최근 대화와 그 대화가 보던 기록
async function restoreLatest() {
  const { items } = await chatApi.listSessions({ size: 1 })
  const last = items[0]
  if (!last) return
  sessionId.value = last.sessionId
  messages.value = (await chatApi.listAllMessages(last.sessionId)).map(toMessage)
  await useVersion(last.versionId, { picked: true })
}

async function load() {
  loading.value = true
  loadError.value = ''
  resetConversation()
  refVersion.value = null
  refPicked.value = false
  selectedPageId.value = ''
  try {
    const [pageList, myOven] = await Promise.all([
      pagesApi.listMyPages({ size: PAGE_LIST_SIZE }),
      usersApi.getMyOven(),
    ])
    pages.value = pageList.items
    oven.value = myOven
    const fromRecord = Number(route.query.versionId)
    if (fromRecord) await useVersion(fromRecord, { picked: true })
    else await restoreLatest()
  } catch (error) {
    loadError.value = parseApiError(error).message
  } finally {
    loading.value = false
  }
}

// 참고할 페이지를 바꾸면 그 페이지의 최근 버전을 보고 새 대화를 시작한다
async function onPageChange() {
  const page = selectedPage.value
  const hadMessages = messages.value.length > 0
  resetConversation()
  refPicked.value = false
  if (route.query.versionId) {
    skipQueryReload = true
    router.replace({ name: 'ai-baking' }) // 주소의 기록과 달라졌다
  }
  if (!page) {
    refVersion.value = null
  } else {
    refLoading.value = true
    try {
      const detail = await pagesApi.getPage(page.pageId)
      await useVersion(detail.versions.at(-1)?.versionId ?? null, { picked: false })
      selectedPageId.value = String(page.pageId) // 버전이 없어도 고른 페이지는 그대로
    } catch (error) {
      sendError.value = parseApiError(error).message
    } finally {
      refLoading.value = false
    }
  }
  notice.value = hadMessages ? '참고할 기록이 바뀌어 새 대화를 시작했어요.' : ''
}

function focusInput() {
  const el = askEl.value?.querySelector('input')
  el?.focus()
  el?.setSelectionRange?.(el.value.length, el.value.length)
}

function startNewConversation() {
  resetConversation()
  notice.value = '새 대화를 시작했어요.'
  focusInput()
}

function useQuickPrompt(prompt) {
  draft.value = prompt.text
  draftError.value = ''
  nextTick(focusInput)
}

async function scrollToLatest() {
  await nextTick()
  listEl.value?.lastElementChild?.scrollIntoView?.({ block: 'nearest' })
}

async function send() {
  if (sending.value) return
  const error = validateQuestion(draft.value)
  if (error) {
    draftError.value = error
    return
  }
  const content = draft.value.trim()
  sending.value = true
  sendError.value = ''
  notice.value = ''
  draft.value = ''

  messages.value.push({ key: `u${++keySeq}`, role: 'user', content, sources: [] })
  messages.value.push({ key: `a${++keySeq}`, role: 'assistant', content: '', sources: [], pending: true })
  const asked = messages.value.at(-2)
  const reply = messages.value.at(-1)
  scrollToLatest()

  controller = new AbortController()
  try {
    if (!sessionId.value) {
      const session = await chatApi.createSession(refVersion.value?.versionId ?? null)
      sessionId.value = session.sessionId
    }
    const meta = await chatApi.sendMessage(sessionId.value, content, {
      signal: controller.signal,
      onDelta: (text) => {
        reply.content += text
      },
    })
    reply.pending = false
    reply.sources = meta.sources ?? []
  } catch (err) {
    if (err?.name === 'AbortError') return
    // 서버는 질문과 답을 저장하지 않았다 → 화면에서도 빼고 질문을 입력칸에 돌려준다
    messages.value = messages.value.filter((m) => m !== asked && m !== reply)
    draft.value = content
    if (err?.response?.data?.code === 'CHAT_SESSION_NOT_FOUND') sessionId.value = null
    sendError.value = parseApiError(err).message
  } finally {
    sending.value = false
    controller = null
  }
}

watch(
  () => route.query.versionId,
  () => {
    if (skipQueryReload) {
      skipQueryReload = false
      return
    }
    load()
  },
  { immediate: true },
)
onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <main class="page">
    <PageHeading
      :crumbs="[{ label: '나의 연구실', to: { name: 'lab' } }, { label: '몽실이와 함께 굽는 시간' }]"
      title="몽실이와 함께 굽는 시간"
      lead="만드는 중 궁금한 것도, 다음 실험의 방향도 함께 이야기해요."
    />

    <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>
    <p v-else-if="loadError" class="error" role="alert">{{ loadError }}</p>

    <div v-else class="columns">
      <NoteCard class="columns__main" title="나의 베이킹 대화">
        <ol ref="listEl" class="messages" aria-live="polite">
          <li class="bubble bubble--assistant bubble--welcome">
            <div class="bubble__body">
              <p class="bubble__name">몽실이</p>
              <p class="bubble__text">{{ greeting }}</p>
            </div>
            <img class="bubble__character" :src="mongsilWelcome" alt="" />
          </li>

          <li
            v-for="message in messages"
            :key="message.key"
            class="bubble"
            :class="message.role === 'user' ? 'bubble--user' : 'bubble--assistant'"
          >
            <p v-if="message.role === 'user'" class="bubble__text">
              <span class="visually-hidden">나: </span>{{ message.content }}
            </p>
            <div v-else class="bubble__body" :aria-busy="message.pending ? 'true' : 'false'">
              <p class="bubble__name">몽실이</p>
              <p v-if="message.pending && !message.content" class="bubble__text bubble__text--waiting">
                <img class="bubble__thinking" :src="mongsilTalking" alt="" />
                기록을 살펴보고 있어요…
              </p>
              <p v-else class="bubble__text" :class="{ 'bubble__text--streaming': message.pending }">
                {{ message.content }}
              </p>
              <ul v-if="message.sources.length" class="sources" aria-label="참고한 자료">
                <li v-for="source in message.sources" :key="source.id" class="sources__item">{{ source.title }}</li>
              </ul>
            </div>
          </li>
        </ol>

        <p v-if="notice" class="notice" role="status">{{ notice }}</p>

        <div class="quick" role="group" aria-label="빠른 질문">
          <button
            v-for="prompt in QUICK_PROMPTS"
            :key="prompt.label"
            type="button"
            class="quick__tag"
            @click="useQuickPrompt(prompt)"
          >
            {{ prompt.label }}
          </button>
        </div>

        <form ref="askEl" class="ask" novalidate @submit.prevent="send">
          <BaseField
            v-model="draft"
            label="질문 입력"
            :error="draftError"
            placeholder="지금 반죽이 손에 많이 묻어나요"
            :maxlength="CHAT_CONTENT_MAX"
            autocomplete="off"
            @input="draftError = ''"
          />
          <p v-if="sendError" class="error" role="alert">{{ sendError }}</p>
          <div class="ask__actions">
            <PillButton type="submit" :loading="sending">질문 보내기</PillButton>
            <button v-if="messages.length && !sending" type="button" class="ask__new" @click="startNewConversation">
              새 대화 시작
            </button>
          </div>
        </form>
      </NoteCard>

      <NoteCard class="columns__side" title="함께 참고하는 기록">
        <BaseField
          v-model="selectedPageId"
          as="select"
          label="참고할 베이킹 페이지"
          :options="options"
          :disabled="sending || refLoading"
          @change="onPageChange"
        />
        <div class="side__block">
          <p v-if="refLoading" class="side__muted" role="status">기록을 불러오는 중이에요…</p>
          <p v-else-if="refLines.length" class="side__lines">
            <template v-for="(line, i) in refLines" :key="line"><br v-if="i" />{{ line }}</template>
          </p>
          <p v-else-if="selectedPageId" class="side__muted">이 페이지에는 아직 기록이 없어요.</p>
          <p v-else class="side__muted">페이지를 고르면 최근 기록을 함께 참고해요.</p>
        </div>

        <h3 class="side__title">나의 오븐 메모</h3>
        <p v-if="ovenLines.length" class="side__lines">
          <template v-for="(line, i) in ovenLines" :key="line"><br v-if="i" />{{ line }}</template>
        </p>
        <p v-else class="side__muted">
          아직 오븐 메모가 없어요.
          <RouterLink class="side__link" :to="{ name: 'profile' }">오븐 메모 적기</RouterLink>
        </p>

        <p class="side__notice">{{ CHAT_NOTICE }}</p>
      </NoteCard>
    </div>
  </main>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 28px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 40px;
}

/* Desktop: 대화 760 · 참고 기록 416, 간격 24 */
.columns {
  display: flex;
  gap: var(--space-24);
  align-items: flex-start;
}

.columns__main {
  flex: 760 1 0;
}

.columns__side {
  flex: 416 1 0;
}

.messages {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bubble {
  display: flex;
  gap: var(--space-16);
  align-items: flex-start;
  min-width: 0;
  border-radius: var(--radius-20);
}

/* Figma 몽실이: 연한 크림 카드, 이름은 손글씨 */
.bubble--assistant {
  padding: 20px;
  background: var(--color-cream);
}

/* Figma 내 질문: 피치 배경, 왼쪽 정렬 넓은 말풍선 */
.bubble--user {
  padding: 25px;
  background: var(--color-peach);
}

.bubble__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
}

.bubble__name {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 24px;
  line-height: 1.35;
}

.bubble__text {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.bubble__text--waiting {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--color-muted);
}

.bubble__thinking {
  width: 32px;
  height: 32px;
}

/* 답이 흘러나오는 중: 끝에 깜빡이는 커서 */
.bubble__text--streaming::after {
  content: '';
  display: inline-block;
  width: 2px;
  height: 1em;
  margin-left: 2px;
  vertical-align: -2px;
  background: var(--color-primary);
  animation: caret 1s steps(1) infinite;
}

@keyframes caret {
  50% {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bubble__text--streaming::after {
    animation: none;
  }
}

.bubble__character {
  flex: none;
  width: 80px;
  height: 78px;
  object-fit: contain;
}

.sources {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.sources__item {
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: var(--color-sage);
  font-size: var(--text-small);
}

.notice {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-label);
}

/* Figma Tags: 128×36, 간격 8 */
.quick {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.quick__tag {
  min-width: 128px;
  min-height: 36px;
  padding: 8px 12px;
  border: 0;
  border-radius: var(--radius-12);
  background: var(--color-peach);
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-label);
  text-align: left;
  cursor: pointer;
}

.quick__tag:hover {
  background: var(--color-butter);
}

.quick__tag:focus-visible,
.ask__new:focus-visible,
.side__link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.ask {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
  width: 100%;
}

.ask__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-16);
}

.ask__new {
  min-height: var(--touch-min);
  padding: 0 4px;
  border: 0;
  background: none;
  color: var(--color-muted);
  font: inherit;
  font-size: var(--text-label);
  text-decoration: underline;
  cursor: pointer;
}

.side__block {
  width: 100%;
}

.side__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 24px;
  line-height: 1.35;
}

.side__lines,
.side__muted {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
  overflow-wrap: anywhere;
}

.side__muted {
  color: var(--color-muted);
}

.side__link {
  color: var(--color-primary);
  font-weight: 700;
}

.side__notice {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
  line-height: 1.55;
}

.status,
.error {
  margin: 0;
}

.error {
  color: var(--color-red);
  font-size: var(--text-label);
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

/* Tablet 이하: 한 줄로 쌓는다 (Figma 390: 대화 → 참고 기록, 내 베이킹 프로필과 같은 기준) */
@media (max-width: 1199px) {
  .columns {
    flex-direction: column;
    align-items: stretch;
  }
}

@media (max-width: 767px) {
  .page {
    gap: var(--space-24);
  }

  .bubble--assistant {
    padding: 16px;
  }

  .bubble--user {
    padding: 20px;
  }

  .bubble__character {
    width: 64px;
    height: 62px;
  }
}
</style>
