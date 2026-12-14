<!-- 버전 하트·댓글. Figma: v2 · recipe 'Baking conversation' (이 레시피로 나눈 이야기 / 좋아요 32 · 댓글 8 /
     Field 댓글 남기기 / 버터노트 · 2시간 전). 하트·댓글은 버전 단위(API 명세 10장).
     로그인 없이도 읽을 수 있고, 하트·댓글 쓰기는 로그인으로 보낸다. 댓글 수정·삭제는 본인만 -->
<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import LineIcon from '@/components/common/LineIcon.vue'
import PillButton from '@/components/common/PillButton.vue'
import { feedApi } from '@/api/feed'
import { useAuthStore } from '@/stores/auth'
import { parseApiError } from '@/utils/apiErrors'
import { MAX_COMMENT_LENGTH, cleanComment, isEdited, relativeTime } from '@/utils/feed'

const PAGE_SIZE = 20

const props = defineProps({
  version: { type: Object, required: true },
})

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const isLiked = ref(Boolean(props.version.isLiked))
const likeCount = ref(props.version.likeCount ?? 0)
const comments = ref([])
const commentTotal = ref(props.version.commentCount ?? 0)
const page = ref(1)
const loading = ref(true)
const loadingMore = ref(false)
const loadError = ref('')
const actionError = ref('')

function goLogin() {
  router.push({ name: 'login', query: { redirect: route.fullPath } })
}

async function loadComments({ more = false } = {}) {
  const nextPage = more ? page.value + 1 : 1
  if (more) loadingMore.value = true
  else loading.value = true
  loadError.value = ''
  try {
    const data = await feedApi.listComments(props.version.versionId, {
      page: nextPage,
      size: PAGE_SIZE,
    })
    comments.value = more ? [...comments.value, ...data.items] : data.items
    commentTotal.value = data.total
    page.value = data.page
  } catch {
    loadError.value = '댓글을 불러오지 못했어요.'
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

// ---- 하트
const liking = ref(false)

async function toggleLike() {
  if (!auth.isLoggedIn) {
    goLogin()
    return
  }
  liking.value = true
  actionError.value = ''
  try {
    const id = props.version.versionId
    const state = isLiked.value ? await feedApi.unlike(id) : await feedApi.like(id)
    isLiked.value = state.isLiked
    likeCount.value = state.likeCount
  } catch (error) {
    actionError.value = parseApiError(error).message
  } finally {
    liking.value = false
  }
}

// ---- 댓글 쓰기
const draft = ref('')
const posting = ref(false)
const draftLength = computed(() => cleanComment(draft.value).length)

async function submitComment() {
  const content = cleanComment(draft.value)
  if (!content) return
  posting.value = true
  actionError.value = ''
  try {
    const comment = await feedApi.createComment(props.version.versionId, content)
    draft.value = ''
    // 오래된 순 목록이라 끝까지 불러온 상태일 때만 바로 붙인다. 아니면 개수만 늘린다
    if (comments.value.length >= commentTotal.value) comments.value = [...comments.value, comment]
    commentTotal.value += 1
  } catch (error) {
    const { fieldErrors, message } = parseApiError(error, ['content'])
    actionError.value = fieldErrors.content || message
  } finally {
    posting.value = false
  }
}

// ---- 내 댓글 고치기·지우기
const editingId = ref(null)
const editText = ref('')
const savingId = ref(null)

function startEdit(comment) {
  editingId.value = comment.commentId
  editText.value = comment.content
  actionError.value = ''
}

function cancelEdit() {
  editingId.value = null
  editText.value = ''
}

async function saveEdit(comment) {
  const content = cleanComment(editText.value)
  if (!content) return
  savingId.value = comment.commentId
  actionError.value = ''
  try {
    const updated = await feedApi.updateComment(comment.commentId, content)
    comments.value = comments.value.map((c) => (c.commentId === updated.commentId ? updated : c))
    cancelEdit()
  } catch (error) {
    const { fieldErrors, message } = parseApiError(error, ['content'])
    actionError.value = fieldErrors.content || message
  } finally {
    savingId.value = null
  }
}

async function removeComment(comment) {
  if (!window.confirm('이 댓글을 지울까요?')) return
  savingId.value = comment.commentId
  actionError.value = ''
  try {
    await feedApi.deleteComment(comment.commentId)
    comments.value = comments.value.filter((c) => c.commentId !== comment.commentId)
    commentTotal.value = Math.max(0, commentTotal.value - 1)
  } catch (error) {
    actionError.value = parseApiError(error).message
  } finally {
    savingId.value = null
  }
}

watch(
  () => props.version.versionId,
  () => {
    isLiked.value = Boolean(props.version.isLiked)
    likeCount.value = props.version.likeCount ?? 0
    commentTotal.value = props.version.commentCount ?? 0
    cancelEdit()
    draft.value = ''
    loadComments()
  },
  { immediate: true },
)
</script>

<template>
  <section class="talk" aria-labelledby="talk-title">
    <header class="talk__head">
      <h2 id="talk-title" class="talk__title">이 레시피로 나눈 이야기</h2>
      <div class="talk__stats">
        <button
          class="talk__like"
          :class="{ 'talk__like--on': isLiked }"
          type="button"
          :aria-pressed="isLiked"
          :aria-label="isLiked ? '하트 취소' : '하트 누르기'"
          :disabled="liking"
          @click="toggleLike"
        >
          <LineIcon name="heart" :size="22" />
        </button>
        <span>좋아요 {{ likeCount }}</span>
        <span aria-hidden="true">·</span>
        <span>댓글 {{ commentTotal }}</span>
      </div>
    </header>

    <form v-if="auth.isLoggedIn" class="write" @submit.prevent="submitComment">
      <label class="write__label" for="comment-draft">댓글 남기기</label>
      <textarea
        id="comment-draft"
        v-model="draft"
        class="write__input"
        rows="2"
        :maxlength="MAX_COMMENT_LENGTH"
        placeholder="궁금한 점이나 응원을 남겨 주세요."
      />
      <div class="write__foot">
        <span class="write__count">{{ draftLength }}/{{ MAX_COMMENT_LENGTH }}</span>
        <PillButton type="submit" :arrow="false" :loading="posting" :disabled="!draftLength">남기기</PillButton>
      </div>
    </form>
    <p v-else class="talk__login">
      <button type="button" class="talk__login-button" @click="goLogin">로그인</button>하면 하트와 댓글을 남길 수
      있어요.
    </p>

    <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>

    <p v-if="loading" class="status" role="status">댓글을 불러오는 중이에요…</p>
    <p v-else-if="loadError" class="error" role="alert">{{ loadError }}</p>
    <p v-else-if="!comments.length" class="status">아직 댓글이 없어요. 첫 이야기를 남겨 보세요.</p>
    <ul v-else class="comments">
      <li v-for="comment in comments" :key="comment.commentId" class="comment">
        <p class="comment__meta">
          <strong>{{ comment.author.nickname }}</strong>
          <span aria-hidden="true"> · </span>
          <time :datetime="comment.createdAt">{{ relativeTime(comment.createdAt) }}</time>
          <span v-if="isEdited(comment)" class="comment__edited"> (수정됨) </span>
        </p>

        <form v-if="editingId === comment.commentId" class="edit" @submit.prevent="saveEdit(comment)">
          <label class="visually-hidden" :for="`comment-edit-${comment.commentId}`">댓글 고치기</label>
          <textarea
            :id="`comment-edit-${comment.commentId}`"
            v-model="editText"
            class="write__input"
            rows="2"
            :maxlength="MAX_COMMENT_LENGTH"
          />
          <div class="comment__actions">
            <button
              class="text-button"
              type="submit"
              :disabled="savingId === comment.commentId || !cleanComment(editText)"
            >
              저장
            </button>
            <button class="text-button" type="button" @click="cancelEdit">취소</button>
          </div>
        </form>
        <template v-else>
          <p class="comment__content">{{ comment.content }}</p>
          <div v-if="comment.isMine" class="comment__actions">
            <button
              class="text-button"
              type="button"
              :disabled="savingId === comment.commentId"
              @click="startEdit(comment)"
            >
              고치기
            </button>
            <button
              class="text-button"
              type="button"
              :disabled="savingId === comment.commentId"
              @click="removeComment(comment)"
            >
              지우기
            </button>
          </div>
        </template>
      </li>
    </ul>

    <PillButton
      v-if="!loading && comments.length < commentTotal"
      class="talk__more"
      variant="surface"
      :arrow="false"
      :loading="loadingMore"
      @click="loadComments({ more: true })"
    >
      댓글 더 보기
    </PillButton>
  </section>
</template>

<style scoped>
/* Figma Baking conversation: 1200 폭, 안쪽 여백 25 */
.talk {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 25px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-28);
  background: var(--color-surface);
}

.talk__head {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.talk__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 34px;
  font-weight: 700;
  line-height: 1.3;
}

.talk__stats {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-body);
  color: var(--color-muted);
}

.talk__like {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--touch-min);
  height: var(--touch-min);
  margin-left: -10px;
  border: 0;
  border-radius: var(--radius-pill);
  background: none;
  color: var(--color-primary);
  cursor: pointer;
}

.talk__like--on :deep(path) {
  fill: var(--color-red);
  stroke: var(--color-red);
}

.talk__like:disabled {
  cursor: progress;
}

.talk__like:focus-visible,
.text-button:focus-visible,
.talk__login-button:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.write,
.edit {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.write__label {
  font-size: var(--text-label);
  font-weight: 700;
}

.write__input {
  width: 100%;
  min-height: 84px;
  padding: 14px 16px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-cream);
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-body);
  line-height: var(--leading-body);
  resize: vertical;
  box-sizing: border-box;
}

.write__input:focus {
  border-color: var(--color-primary);
  outline: none;
}

.write__foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}

.write__count {
  font-size: var(--text-small);
  color: var(--color-muted);
}

.talk__login {
  margin: 0;
  font-size: var(--text-body);
}

.talk__login-button {
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-primary);
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.comments {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.comment {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 0;
  border-top: 1px solid var(--color-line);
}

.comment__meta {
  margin: 0;
  font-size: var(--text-label);
  color: var(--color-muted);
}

.comment__meta strong {
  color: var(--color-ink);
}

.comment__edited {
  margin-left: 4px;
}

.comment__content {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.comment__actions {
  display: flex;
  gap: 4px;
}

.text-button {
  min-height: 36px;
  padding: 0 8px;
  border: 0;
  border-radius: var(--radius-12);
  background: none;
  color: var(--color-muted);
  font: inherit;
  font-size: var(--text-label);
  cursor: pointer;
}

.text-button:first-child {
  margin-left: -8px;
}

.text-button:hover:not(:disabled) {
  color: var(--color-primary);
}

.text-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.talk__more {
  align-self: center;
}

.status,
.error {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.status {
  color: var(--color-muted);
}

.error {
  color: var(--color-red);
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

@media (max-width: 767px) {
  .talk {
    padding: 20px;
    border-radius: var(--radius-20);
  }

  .talk__title {
    font-size: 28px;
  }
}
</style>
