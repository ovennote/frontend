<!-- AI 베이킹 챗봇 (OVENOTE-109). Figma: v2 · chat / 몽실이와 함께 굽는 시간 (1440 · 390)
     왼쪽 '나의 베이킹 대화'(몽실이 말풍선 · 내 질문 · 빠른 질문 태그 · 질문 입력), 오른쪽 '함께 참고하는 기록'(참고할 페이지 · 최근 버전 · 오븐 메모).
     API 명세 14장: 답은 SSE로 글자가 흘러나오고, 질문·답은 답이 끝난 뒤 서버에 함께 저장된다.
     내 버전 화면에서 열면 ?versionId= 로 그 기록을 보며 이야기한다("굽는 중" 모드).
     OVENOTE-160: 메신저처럼 바꿈 — 몽실이(AI)는 왼쪽, 쿠키(나)는 오른쪽 프로필 사진 + 말풍선.
     대화창은 정해진 높이 안에서 스크롤하고, 맨 아래를 보고 있을 때만 새 글을 따라 내려간다.
     OVENOTE-163: 화면을 열면 늘 새 대화. 나가면 대화가 초기화되고, [대화 저장]을 누른 대화만 AI 요약으로 대시보드에 남는다.
     저장하지 않은 대화가 있으면 다른 화면으로 가거나 탭을 닫을 때 확인 창을 띄운다.
     OVENOTE-165: [이 대화로 기록하기] → 대화를 저장하고 참고하던 페이지의 새 기록(없으면 페이지 고르기)으로 넘어간다. -->
<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'

import cookieAvatar from '@/assets/images/characters/cookie/talking.png'
import mongsilAvatar from '@/assets/images/characters/mongsil/talking.png'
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
import { recordRoute } from '@/utils/chatDraft'
import {
  CHAT_CONTENT_MAX,
  CHAT_LEAVE_CONFIRM,
  CHAT_NOTICE,
  CHAT_RESET_CONFIRM,
  CHAT_RESET_NOTICE,
  QUICK_PROMPTS,
  chatGreeting,
  chatSaveStatus,
  hasUnsavedChat,
  isNearBottom,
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
const appliedPageId = ref('') // 지금 대화가 참고하는 페이지. 바꾸기를 취소하면 선택을 되돌린다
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

// 대화 저장 (OVENOTE-163)
const saving = ref(false)
const saveError = ref('')
const saved = ref(null) // 마지막 저장 결과 { title, summary, savedAt, ... }
const savedMessageCount = ref(0) // 저장할 때 화면에 있던 글 수

const askEl = ref(null)
const listEl = ref(null)
const atBottom = ref(true) // 대화창 맨 아래를 보고 있나. 위로 올려 읽는 중이면 새 글이 와도 끌어내리지 않는다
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
const unsaved = computed(() => hasUnsavedChat(messages.value.length, savedMessageCount.value))
const canSave = computed(() => !!sessionId.value && unsaved.value && !sending.value && !saving.value)
const canRecord = computed(() => !!sessionId.value && messages.value.length > 0 && !sending.value && !saving.value)
const recording = ref(false) // 기록하기로 넘어가려고 저장 중
const saveStatus = computed(() =>
  chatSaveStatus({
    messageCount: messages.value.length,
    savedMessageCount: savedMessageCount.value,
    saving: saving.value,
  }),
)

function resetConversation() {
  controller?.abort()
  sessionId.value = null
  messages.value = []
  sendError.value = ''
  atBottom.value = true
  saved.value = null
  savedMessageCount.value = 0
  saveError.value = ''
}

// 저장하지 않은 대화가 사라질 때 한 번 묻는다. 계속하면 true
function confirmDiscard(message = CHAT_LEAVE_CONFIRM) {
  return !unsaved.value || window.confirm(message)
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
    appliedPageId.value = selectedPageId.value
  } catch {
    refVersion.value = null
    refPicked.value = false
  }
}

async function load() {
  loading.value = true
  loadError.value = ''
  resetConversation()
  refVersion.value = null
  refPicked.value = false
  selectedPageId.value = ''
  appliedPageId.value = ''
  try {
    const [pageList, myOven] = await Promise.all([
      pagesApi.listMyPages({ size: PAGE_LIST_SIZE }),
      usersApi.getMyOven(),
    ])
    pages.value = pageList.items
    oven.value = myOven
    const fromRecord = Number(route.query.versionId)
    // 지난 대화는 불러오지 않는다: 화면을 열 때마다 새 대화 (OVENOTE-163)
    if (fromRecord) await useVersion(fromRecord, { picked: true })
  } catch (error) {
    loadError.value = parseApiError(error).message
  } finally {
    loading.value = false
  }
}

// 참고할 페이지를 바꾸면 그 페이지의 최근 버전을 보고 새 대화를 시작한다
async function onPageChange() {
  if (!confirmDiscard(CHAT_RESET_CONFIRM)) {
    selectedPageId.value = appliedPageId.value
    return
  }
  appliedPageId.value = selectedPageId.value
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
      appliedPageId.value = selectedPageId.value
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
  if (!confirmDiscard(CHAT_RESET_CONFIRM)) return
  resetConversation()
  notice.value = '새 대화를 시작했어요.'
  focusInput()
}

function useQuickPrompt(prompt) {
  draft.value = prompt.text
  draftError.value = ''
  nextTick(focusInput)
}

function onListScroll() {
  if (listEl.value) atBottom.value = isNearBottom(listEl.value)
}

// 대화창 안에서만 맨 아래로 (페이지 전체는 움직이지 않는다). force면 위를 읽는 중이어도 내린다
async function scrollToLatest({ force = false, smooth = false } = {}) {
  await nextTick()
  const el = listEl.value
  if (!el || (!force && !atBottom.value)) return
  el.scrollTo?.({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
  atBottom.value = true
}

async function send() {
  if (sending.value || saving.value) return
  const error = validateQuestion(draft.value)
  if (error) {
    draftError.value = error
    return
  }
  const content = draft.value.trim()
  sending.value = true
  sendError.value = ''
  saveError.value = ''
  notice.value = ''
  draft.value = ''

  messages.value.push({ key: `u${++keySeq}`, role: 'user', content, sources: [] })
  messages.value.push({ key: `a${++keySeq}`, role: 'assistant', content: '', sources: [], pending: true })
  const asked = messages.value.at(-2)
  const reply = messages.value.at(-1)
  scrollToLatest({ force: true, smooth: true }) // 내가 보낸 글은 늘 보이게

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
        scrollToLatest() // 답이 흘러나오는 동안 아래를 보고 있으면 따라간다
      },
    })
    reply.pending = false
    reply.sources = meta.sources ?? []
    scrollToLatest()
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

// AI가 대화를 요약해 저장 → 대시보드 '저장한 몽실이 대화'에 들어간다. 저장했으면 true
async function save() {
  if (!canSave.value) return !unsaved.value
  saving.value = true
  saveError.value = ''
  const count = messages.value.length
  try {
    saved.value = await chatApi.saveSession(sessionId.value)
    savedMessageCount.value = count
    return true
  } catch (err) {
    saveError.value = parseApiError(err).message
    return false
  } finally {
    saving.value = false
  }
}

// 이 대화로 기록하기 (OVENOTE-165): 먼저 저장(요약)해 두고 기록 화면으로. 저장했으니 나가기 확인 창은 뜨지 않는다
async function recordFromChat() {
  if (!canRecord.value) return
  recording.value = true
  try {
    if (!(await save())) return
    await router.push(recordRoute(appliedPageId.value, sessionId.value))
  } finally {
    recording.value = false
  }
}

// 다른 화면으로 갈 때 (로그아웃으로 나가는 경우는 묻지 않는다)
onBeforeRouteLeave(() => {
  if (!auth.isLoggedIn) return true
  return confirmDiscard()
})

// 같은 화면에서 주소의 기록(versionId)만 바뀌어도 대화가 새로 시작된다
onBeforeRouteUpdate((to, from) => {
  if (skipQueryReload || to.query.versionId === from.query.versionId) return true
  return confirmDiscard(CHAT_RESET_CONFIRM)
})

// 새로고침·탭 닫기: 브라우저 기본 확인 창 (문구는 브라우저가 정한다)
function onBeforeUnload(event) {
  if (!unsaved.value) return
  event.preventDefault()
  event.returnValue = ''
}

onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))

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
onBeforeUnmount(() => {
  controller?.abort()
  window.removeEventListener('beforeunload', onBeforeUnload)
})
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
        <!-- 나가면 초기화 안내 + 저장 (OVENOTE-163) -->
        <div class="keep" :class="{ 'keep--saved': saved && !unsaved }">
          <p class="keep__notice">
            <span class="keep__icon" aria-hidden="true">!</span>
            {{ CHAT_RESET_NOTICE }}
          </p>
          <div class="keep__row">
            <p class="keep__status" role="status">{{ saveStatus }}</p>
            <div class="keep__actions">
              <PillButton
                class="keep__save"
                variant="surface"
                :arrow="false"
                :loading="saving && !recording"
                :disabled="!canSave"
                @click="save"
              >
                {{ saved && !unsaved ? '저장됨' : '대화 저장' }}
              </PillButton>
              <PillButton
                class="keep__save"
                :arrow="false"
                :loading="recording"
                :disabled="!canRecord"
                @click="recordFromChat"
              >
                이 대화로 기록하기
              </PillButton>
            </div>
          </div>
          <p class="keep__hint">기록하기를 누르면 대화를 저장하고, 몽실이가 고른 바꿔 볼 값을 기록 화면에 함께 보여 줘요.</p>
          <p v-if="saveError" class="error" role="alert">{{ saveError }}</p>
        </div>

        <!-- 메신저형 대화창: 정해진 높이 안에서 스크롤 (OVENOTE-160) -->
        <div class="chat">
          <ol
            ref="listEl"
            class="messages"
            aria-live="polite"
            aria-label="대화 내용"
            tabindex="0"
            @scroll.passive="onListScroll"
          >
            <li class="msg msg--assistant">
              <span class="msg__avatar msg__avatar--assistant"><img :src="mongsilAvatar" alt="" /></span>
              <div class="msg__body">
                <p class="msg__name">몽실이</p>
                <p class="msg__bubble">{{ greeting }}</p>
              </div>
            </li>

            <li
              v-for="message in messages"
              :key="message.key"
              class="msg"
              :class="message.role === 'user' ? 'msg--user' : 'msg--assistant'"
            >
              <template v-if="message.role === 'user'">
                <span class="msg__avatar msg__avatar--user"><img :src="cookieAvatar" alt="" /></span>
                <div class="msg__body">
                  <p class="msg__name">{{ nickname || '나' }}</p>
                  <p class="msg__bubble"><span class="visually-hidden">나: </span>{{ message.content }}</p>
                </div>
              </template>
              <template v-else>
                <span class="msg__avatar msg__avatar--assistant"><img :src="mongsilAvatar" alt="" /></span>
                <div class="msg__body" :aria-busy="message.pending ? 'true' : 'false'">
                  <p class="msg__name">몽실이</p>
                  <p v-if="message.pending && !message.content" class="msg__bubble msg__bubble--waiting">
                    <span class="typing" aria-hidden="true"><span></span><span></span><span></span></span>
                    기록을 살펴보고 있어요
                  </p>
                  <p v-else class="msg__bubble" :class="{ 'msg__bubble--streaming': message.pending }">
                    <span class="visually-hidden">몽실이: </span>{{ message.content }}
                  </p>
                  <ul v-if="message.sources.length" class="sources" aria-label="참고한 자료">
                    <li v-for="source in message.sources" :key="source.id" class="sources__item">{{ source.title }}</li>
                  </ul>
                </div>
              </template>
            </li>
          </ol>

          <button
            v-if="!atBottom"
            type="button"
            class="chat__latest"
            @click="scrollToLatest({ force: true, smooth: true })"
          >
            최근 대화로 <span aria-hidden="true">↓</span>
          </button>
        </div>

        <!-- 저장한 요약 미리보기: 대시보드에 이렇게 남는다 -->
        <section v-if="saved" class="summary" aria-labelledby="summary-title">
          <p class="summary__label">저장한 요약</p>
          <h3 id="summary-title" class="summary__title">{{ saved.title }}</h3>
          <p class="summary__text">{{ saved.summary }}</p>
          <RouterLink class="summary__link" :to="{ name: 'dashboard' }">대시보드에서 보기</RouterLink>
        </section>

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

        <!-- 메신저처럼 입력칸 + 보내기 한 줄 (Enter로 보내기) -->
        <form ref="askEl" class="ask" novalidate @submit.prevent="send">
          <div class="ask__row">
            <div class="ask__field">
              <BaseField
                v-model="draft"
                label="질문 입력"
                :error="draftError"
                placeholder="지금 반죽이 손에 많이 묻어나요"
                :maxlength="CHAT_CONTENT_MAX"
                autocomplete="off"
                @input="draftError = ''"
              />
            </div>
            <PillButton class="ask__send" type="submit" :arrow="false" :loading="sending">보내기</PillButton>
          </div>
          <p v-if="sendError" class="error" role="alert">{{ sendError }}</p>
          <button v-if="messages.length && !sending && !saving" type="button" class="ask__new" @click="startNewConversation">
            새 대화 시작
          </button>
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

/* 메신저형 대화창 (OVENOTE-160): 정해진 높이 안에서만 스크롤 */
.chat {
  position: relative;
  width: 100%;
}

.messages {
  /* 화면 밖 읽기용 글(visually-hidden)이 대화창 밖으로 튀어나가 페이지를 늘리지 않게 */
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 18px;
  height: clamp(360px, 58vh, 560px);
  margin: 0;
  padding: 20px 18px;
  overflow-y: auto;
  overscroll-behavior: contain;
  list-style: none;
  border-radius: var(--radius-20);
  background: var(--color-cream);
  scrollbar-gutter: stable;
}

.messages:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.msg {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  max-width: 82%;
}

/* 몽실이(AI)는 왼쪽, 나(쿠키)는 오른쪽 */
.msg--assistant {
  align-self: flex-start;
}

.msg--user {
  flex-direction: row-reverse;
  align-self: flex-end;
}

/* 캐릭터 PNG는 전신이라 여백이 커서, 원 안에서 얼굴 쪽을 크게 보여 준다 */
.msg__avatar {
  display: block;
  flex: none;
  width: 48px;
  height: 48px;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 50%;
}

.msg__avatar img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  transform: scale(1.45) translateY(6%);
}

.msg__avatar--assistant {
  background: var(--color-butter);
}

.msg__avatar--user {
  background: var(--color-peach);
}

.msg__body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.msg--user .msg__body {
  align-items: flex-end;
}

.msg__name {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
  font-weight: 700;
}

/* 말풍선: 프로필 쪽 위 모서리만 덜 둥글게 */
.msg__bubble {
  margin: 0;
  padding: 12px 16px;
  border-radius: 4px 18px 18px 18px;
  background: var(--color-surface);
  box-shadow: 0 1px 0 var(--color-line);
  font-size: var(--text-body);
  line-height: var(--leading-body);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.msg--user .msg__bubble {
  border-radius: 18px 4px 18px 18px;
  background: var(--color-butter);
}

.msg__bubble--waiting {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--color-muted);
}

/* 답을 기다리는 동안 점 세 개 */
.typing {
  display: inline-flex;
  gap: 4px;
}

.typing span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-muted);
  animation: typing 1.2s infinite ease-in-out;
}

.typing span:nth-child(2) {
  animation-delay: 0.15s;
}

.typing span:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes typing {
  0%,
  60%,
  100% {
    opacity: 0.3;
    transform: translateY(0);
  }

  30% {
    opacity: 1;
    transform: translateY(-3px);
  }
}

/* 답이 흘러나오는 중: 끝에 깜빡이는 커서 */
.msg__bubble--streaming::after {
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
  .msg__bubble--streaming::after,
  .typing span {
    animation: none;
  }
}

/* 위로 올려 읽는 중일 때만 보이는 '최근 대화로' */
.chat__latest {
  position: absolute;
  bottom: 14px;
  left: 50%;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 36px;
  padding: 6px 14px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-label);
  font-weight: 700;
  box-shadow: 0 4px 12px rgb(0 0 0 / 8%);
  transform: translateX(-50%);
  cursor: pointer;
}

.chat__latest:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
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

/* 나가면 초기화 안내 + 저장 (OVENOTE-163) */
.keep {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  padding: 14px 16px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-peach);
}

.keep--saved {
  background: var(--color-sage);
}

.keep__notice {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin: 0;
  font-size: var(--text-label);
  font-weight: 700;
  line-height: 1.5;
  word-break: keep-all;
}

.keep__icon {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 20px;
  height: 20px;
  margin-top: 1px;
  border-radius: 50%;
  background: var(--color-ink);
  color: var(--color-surface);
  font-size: 13px;
  line-height: 1;
}

.keep__row {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}

.keep__status {
  margin: 0;
  color: var(--color-ink);
  font-size: var(--text-small);
  line-height: 1.5;
  word-break: keep-all;
}

.keep__actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}

.keep__hint {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
  line-height: 1.5;
  word-break: keep-all;
}

.keep__save {
  flex: none;
  height: 44px;
  padding: 0 20px;
}

.summary {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  padding: 16px 18px;
  border: 1px dashed var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-surface);
}

.summary__label {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
  font-weight: 700;
}

.summary__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.summary__text {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
  overflow-wrap: anywhere;
}

.summary__link {
  align-self: flex-start;
  color: var(--color-primary);
  font-size: var(--text-label);
  font-weight: 700;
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
.summary__link:focus-visible,
.side__link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.ask {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
}

/* 입력칸 + 보내기 한 줄. 라벨은 화면에서 숨기고 읽기 프로그램에만 */
.ask__row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  width: 100%;
}

.ask__field {
  flex: 1;
  min-width: 0;
}

.ask__field :deep(.field__label) {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.ask__send {
  flex: none;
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

  /* 좁은 화면에서는 말풍선 폭을 넓히려고 카드·대화창 여백을 줄인다 */
  .columns__main {
    padding: 16px;
  }

  .messages {
    height: clamp(320px, 60dvh, 520px);
    padding: 14px 10px;
    gap: 14px;
  }

  .msg {
    gap: 8px;
    max-width: 94%;
  }

  .msg__avatar {
    width: 36px;
    height: 36px;
  }

  .msg__bubble {
    padding: 10px 14px;
  }

  .keep {
    padding: 12px;
  }

  .keep__row {
    flex-direction: column;
    align-items: stretch;
  }

  .keep__actions {
    justify-content: stretch;
  }

  .keep__actions .keep__save {
    flex: 1;
  }
}
</style>
