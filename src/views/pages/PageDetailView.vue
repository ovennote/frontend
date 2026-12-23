<!-- 베이킹 페이지 상세 + 관리(수정·삭제). Figma: v2 · series / 나의 초코칩 쿠키 연구 (1440 · 390)
     버전 기록은 OVENOTE-72에서 연결. '버전 나란히 비교'는 OVENOTE-102 비교 화면으로 간다.
     OVENOTE-169: 대시보드에 있던 목표 달성도 그래프·버전별 재료 배합 변화를 이 노트 안으로 옮김
     OVENOTE-69: 페이지 수정에서 대표 사진 바꾸기·기본 사진으로 (POST·DELETE /pages/{id}/cover/) -->
<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import mongsilRetry from '@/assets/images/characters/mongsil/retry.png'
import cookieNoResults from '@/assets/images/characters/cookie/no-results.png'
import IngredientChangeTable from '@/components/charts/IngredientChangeTable.vue'
import RatingGraph from '@/components/charts/RatingGraph.vue'
import BaseField from '@/components/common/BaseField.vue'
import LineIcon from '@/components/common/LineIcon.vue'
import NoteCard from '@/components/common/NoteCard.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import CoverPicker from '@/components/page/CoverPicker.vue'
import ForkAction from '@/components/page/ForkAction.vue'
import TagPill from '@/components/common/TagPill.vue'
import { pagesApi } from '@/api/pages'
import { followApi } from '@/api/follow'
import { recipeBookApi } from '@/api/recipeBook'
import { useAuthStore } from '@/stores/auth'
import { parseApiError } from '@/utils/apiErrors'
import { successBadge, versionTag } from '@/utils/badge'
import {
  PAGE_GOAL_MAX,
  PAGE_STATUS_OPTIONS,
  PAGE_TITLE_MAX,
  formatDate,
  pageChanges,
  statusLabel,
  validateGoal,
  validateTitle,
} from '@/utils/bakingPage'
import { followButton } from '@/utils/follow'
import { forkSource, forkTargetVersionId } from '@/utils/fork'
import { coverAction } from '@/utils/pageCover'
import { recipeSource } from '@/utils/recipe'
import { bookmarkButton } from '@/utils/recipeBook'
import { hasErrors } from '@/utils/validators'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const page = ref(null)
const loading = ref(true)
const notFound = ref(false)
const loadError = ref('')

const isOwner = computed(() => Boolean(page.value && auth.user && page.value.author.userId === auth.user.userId))
// 내 페이지면 '나의 연구실'로 돌아가는 링크, 남의 페이지면 작성자 표시만 (프로필 화면은 OVENOTE-57 이후)
const crumbs = computed(() => {
  if (!page.value) return []
  const parent = isOwner.value
    ? { label: '나의 연구실', to: { name: 'lab' } }
    : { label: `${page.value.author.nickname}님의 연구` }
  return [parent, { label: page.value.title }]
})

async function load(pageId) {
  loading.value = true
  notFound.value = false
  loadError.value = ''
  editing.value = false
  bookmarkError.value = ''
  follow.value = null
  followError.value = ''
  // 만들기 화면에서 대표 사진을 못 올리고 넘어왔으면 알려 준다 (OVENOTE-67)
  coverNotice.value = window.history.state?.notice ?? ''
  if (coverNotice.value) window.history.replaceState({ ...window.history.state, notice: undefined }, '') // 한 번만
  try {
    page.value = await pagesApi.getPage(pageId)
    if (!isOwner.value) loadFollow(page.value.author.userId)
  } catch (error) {
    page.value = null
    if (error?.response?.status === 404) notFound.value = true
    else loadError.value = '페이지를 불러오지 못했어요. 잠시 후 새로고침해 주세요.'
  } finally {
    loading.value = false
  }
}

// ---- 수정
const editing = ref(false)
const form = reactive({ title: '', goal: '', status: 'ing' })
const errors = reactive({ title: '', goal: '' })
const formMessage = ref('')
const savedMessage = ref('')
const saving = ref(false)
const coverNotice = ref('')

// 대표 사진: 고른 파일·지우기는 '저장'을 누를 때 반영한다
const cover = reactive({ file: null, preview: '', removed: false })
const coverPreviewUrl = computed(() => {
  if (cover.preview) return cover.preview
  if (cover.removed || !page.value?.hasCover) return ''
  return page.value.coverImageUrl
})

function resetCover() {
  if (cover.preview) URL.revokeObjectURL(cover.preview)
  Object.assign(cover, { file: null, preview: '', removed: false })
}
onBeforeUnmount(resetCover)

function onCoverPick(file) {
  resetCover()
  Object.assign(cover, { file, preview: URL.createObjectURL(file) })
}

function onCoverRemove() {
  resetCover()
  cover.removed = true
}

function startEdit() {
  Object.assign(form, { title: page.value.title, goal: page.value.goal, status: page.value.status })
  Object.assign(errors, { title: '', goal: '' })
  resetCover()
  formMessage.value = ''
  savedMessage.value = ''
  coverNotice.value = ''
  editing.value = true
}

function cancelEdit() {
  resetCover()
  editing.value = false
}

async function onSave() {
  formMessage.value = ''
  errors.title = validateTitle(form.title)
  errors.goal = validateGoal(form.goal)
  if (hasErrors(errors)) return

  const changes = pageChanges(page.value, form)
  const coverTodo = coverAction({ ...cover, hasCover: page.value.hasCover })
  if (!Object.keys(changes).length && !coverTodo) {
    cancelEdit()
    return
  }
  saving.value = true
  try {
    const pageId = page.value.pageId
    if (Object.keys(changes).length) page.value = await pagesApi.updatePage(pageId, changes)
    if (coverTodo) {
      if (coverTodo === 'upload') await pagesApi.uploadCover(pageId, cover.file)
      else await pagesApi.deleteCover(pageId)
      // 지우면 최근 기록 사진·메뉴 사진으로 돌아가므로 서버가 고른 커버를 다시 받는다
      page.value = await pagesApi.getPage(pageId)
    }
    resetCover()
    editing.value = false
    savedMessage.value = '페이지 정보를 저장했어요.'
  } catch (error) {
    const { fieldErrors, message } = parseApiError(error, ['title', 'goal', 'status', 'image'])
    if (fieldErrors.status) {
      formMessage.value = fieldErrors.status
      delete fieldErrors.status
    }
    if (fieldErrors.image) {
      formMessage.value = fieldErrors.image
      delete fieldErrors.image
    }
    Object.assign(errors, fieldErrors)
    if (message) formMessage.value = message
  } finally {
    saving.value = false
  }
}

// ---- 삭제
const deleting = ref(false)
const deleteError = ref('')

async function onDelete() {
  const versionCount = page.value.versions.length
  const warning = versionCount
    ? `'${page.value.title}' 페이지와 안에 있는 버전 ${versionCount}개가 모두 지워져요. 삭제할까요?`
    : `'${page.value.title}' 페이지를 삭제할까요?`
  if (!window.confirm(warning)) return

  deleting.value = true
  deleteError.value = ''
  try {
    await pagesApi.deletePage(page.value.pageId)
    router.replace({ name: 'lab' })
  } catch (error) {
    deleteError.value = parseApiError(error).message
    deleting.value = false
  }
}

// ---- 북마크 (남의 페이지만, OVENOTE-137). Figma: v2 · recipe 'Action / 북마크에 저장'
const bookmarking = ref(false)
const bookmarkError = ref('')
const bookmarkText = computed(() => bookmarkButton(page.value?.isBookmarked))

async function toggleBookmark() {
  if (!auth.isLoggedIn) {
    router.push({ name: 'login', query: { redirect: route.fullPath } })
    return
  }
  bookmarking.value = true
  bookmarkError.value = ''
  try {
    const pageId = page.value.pageId
    const state = page.value.isBookmarked
      ? await recipeBookApi.unbookmark(pageId)
      : await recipeBookApi.bookmark(pageId)
    page.value = { ...page.value, ...state }
  } catch (error) {
    bookmarkError.value = parseApiError(error).message || '북마크를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    bookmarking.value = false
  }
}

// ---- 작성자 팔로우 (남의 페이지만, OVENOTE-55). Figma: v2 · recipe 'Action / 민지의 오븐 팔로우'
const follow = ref(null) // { isFollowing, followerCount, followingCount }
const following = ref(false)
const followError = ref('')
const followText = computed(() => followButton(page.value?.author.nickname, follow.value?.isFollowing))

async function loadFollow(userId) {
  try {
    const state = await followApi.state(userId)
    // 그 사이 다른 페이지로 옮겼으면 버린다
    if (page.value?.author.userId === userId) follow.value = state
  } catch {
    // 상태를 못 읽어도 버튼은 '팔로우'로 둔다. 누르면 서버가 지금 상태를 알려 준다
    follow.value = { isFollowing: false, followerCount: 0, followingCount: 0 }
  }
}

async function toggleFollow() {
  if (!auth.isLoggedIn) {
    router.push({ name: 'login', query: { redirect: route.fullPath } })
    return
  }
  following.value = true
  followError.value = ''
  try {
    const userId = page.value.author.userId
    follow.value = follow.value?.isFollowing ? await followApi.unfollow(userId) : await followApi.follow(userId)
  } catch (error) {
    followError.value = parseApiError(error).message || '팔로우를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    following.value = false
  }
}

// 다른 페이지로 바로 이동해도(같은 컴포넌트 재사용) 다시 불러온다. 위의 상태를 모두 선언한 뒤에 실행
watch(() => route.params.pageId, (id) => id && load(id), { immediate: true })
</script>

<template>
  <main class="page">
    <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>

    <div v-else-if="notFound" class="missing">
      <img class="missing__character" :src="cookieNoResults" alt="" />
      <h1 class="missing__title">페이지를 찾을 수 없어요</h1>
      <p class="missing__lead">지워졌거나 아직 공개된 버전이 없는 페이지예요.</p>
      <RouterLink v-if="auth.isLoggedIn" class="missing__link" :to="{ name: 'lab' }">나의 연구실로 가기</RouterLink>
    </div>

    <p v-else-if="loadError" class="error" role="alert">{{ loadError }}</p>

    <template v-else-if="page">
      <PageHeading :crumbs="crumbs" :title="page.title" :lead="page.goal" />

      <div class="columns">
        <!-- 페이지 개요 / 수정 폼 -->
        <NoteCard
          v-if="editing"
          class="columns__main"
          tag="form"
          title="페이지 정보 수정"
          novalidate
          @submit.prevent="onSave"
        >
          <BaseField
            v-model="form.title"
            label="페이지 제목"
            required
            :error="errors.title"
            :maxlength="PAGE_TITLE_MAX"
            @input="errors.title = ''"
          />
          <BaseField
            v-model="form.goal"
            as="textarea"
            label="이번 베이킹의 목표"
            :error="errors.goal"
            :maxlength="PAGE_GOAL_MAX"
            @input="errors.goal = ''"
          />
          <BaseField v-model="form.status" as="select" label="진행 상태" :options="PAGE_STATUS_OPTIONS" />
          <CoverPicker
            :preview-url="coverPreviewUrl"
            :placeholder="page.menu.name"
            :can-remove="Boolean(cover.file) || (page.hasCover && !cover.removed)"
            :hint="
              cover.file || cover.removed
                ? '저장하면 바뀌어요.'
                : 'JPG·PNG, 10MB 이하. 안 고르면 최근 기록 사진이나 메뉴 사진을 써요.'
            "
            @pick="onCoverPick"
            @remove="onCoverRemove"
          />
          <p class="note">메뉴({{ page.menu.name }})는 만든 뒤에 바꿀 수 없어요.</p>
          <p v-if="formMessage" class="error" role="alert">{{ formMessage }}</p>
          <div class="actions">
            <PillButton variant="surface" :arrow="false" :disabled="saving" @click="cancelEdit">취소</PillButton>
            <PillButton type="submit" :loading="saving">저장</PillButton>
          </div>
        </NoteCard>

        <section v-else class="overview columns__main" aria-label="페이지 개요">
          <div class="overview__tags">
            <TagPill :tone="page.status === 'done' ? 'butter' : 'sage'">{{ statusLabel(page.status) }}</TagPill>
            <TagPill>{{ page.menu.name }}</TagPill>
            <TagPill>버전 {{ page.versions.length }}개</TagPill>
            <TagPill v-if="isOwner">내 페이지</TagPill>
            <TagPill v-if="successBadge(page)" class="pop" :tone="successBadge(page).tone">{{ successBadge(page).label }}</TagPill>
          </div>
          <div class="overview__photo">
            <img v-if="page.coverImageUrl" :src="page.coverImageUrl" alt="" />
            <span v-else class="overview__menu-mark" aria-hidden="true">{{ page.menu.name }}</span>
          </div>
          <p class="overview__meta">
            {{ formatDate(page.createdAt) }} 시작 ·
            <RouterLink class="overview__author" :to="{ name: 'user-profile', params: { userId: page.author.userId } }">
              {{ page.author.nickname }}
            </RouterLink>
          </p>
          <!-- 기본 레시피로 시작했으면 출처를 남긴다 (OVENOTE-143·144, NF07) -->
          <p v-if="page.baseRecipe" class="overview__meta">
            시작한 레시피 ·
            <RouterLink class="overview__recipe" :to="{ name: 'recipe-detail', params: { recipeId: page.baseRecipe.recipeId } }">
              {{ page.baseRecipe.title }}
            </RouterLink>
            ({{ recipeSource(page.baseRecipe) }})
          </p>
          <!-- 남의 버전에서 가져온 페이지면 출처를 남긴다 (OVENOTE-127). 원본을 볼 수 없으면 링크 없이 닉네임만 -->
          <p v-if="page.forkedFrom" class="overview__meta">
            가져온 레시피 ·
            <RouterLink
              v-if="page.forkedFrom.versionId"
              class="overview__recipe"
              :to="{ name: 'version-detail', params: { versionId: page.forkedFrom.versionId } }"
            >
              {{ forkSource(page.forkedFrom) }}
            </RouterLink>
            <span v-else>{{ forkSource(page.forkedFrom) }}</span>
          </p>
          <p v-if="savedMessage" class="saved" role="status">{{ savedMessage }}</p>
          <p v-if="coverNotice" class="error" role="alert">{{ coverNotice }}</p>
          <div v-if="isOwner" class="actions">
            <PillButton variant="surface" :arrow="false" @click="startEdit">페이지 수정</PillButton>
            <PillButton variant="surface" :arrow="false" :loading="deleting" @click="onDelete">페이지 삭제</PillButton>
          </div>
          <p v-if="deleteError" class="error" role="alert">{{ deleteError }}</p>
          <!-- Figma: v2 · recipe 'Recipe actions' — 가져오기가 위, 북마크·팔로우가 아래 -->
          <ForkAction
            v-if="!isOwner && forkTargetVersionId(page)"
            :version-id="forkTargetVersionId(page)"
            :author-nickname="page.author.nickname"
          />
          <div v-if="!isOwner" class="actions bookmark">
            <PillButton
              :variant="page.isBookmarked ? 'butter' : 'surface'"
              :arrow="false"
              :loading="bookmarking"
              :aria-pressed="page.isBookmarked"
              :aria-label="bookmarkText.ariaLabel"
              @click="toggleBookmark"
            >
              <span class="bookmark__label">
                <LineIcon name="bookmark" :size="20" />
                {{ bookmarkText.label }}
              </span>
            </PillButton>
            <PillButton
              v-if="follow"
              :variant="follow.isFollowing ? 'butter' : 'surface'"
              :arrow="false"
              :loading="following"
              :aria-pressed="follow.isFollowing"
              :aria-label="followText.ariaLabel"
              @click="toggleFollow"
            >
              <span class="bookmark__label">
                <LineIcon :name="follow.isFollowing ? 'check' : 'plus'" :size="20" />
                {{ followText.label }}
              </span>
            </PillButton>
            <span v-if="page.bookmarkCount" class="bookmark__count">{{ page.bookmarkCount }}명이 저장했어요</span>
          </div>
          <p v-if="bookmarkError" class="error" role="alert">{{ bookmarkError }}</p>
          <p v-if="followError" class="error" role="alert">{{ followError }}</p>
        </section>

        <NoteCard v-if="isOwner" class="columns__side" title="다음 한 번의 변화">
          <img class="side__character" :src="mongsilRetry" alt="다시 도전하는 몽실이" />
          <template v-if="page.versions.length">
            <p class="side__headline">한 번에 하나씩 바꿔 봐요</p>
            <p class="side__text">다른 조건은 유지해 변화의 효과를 확인해요.</p>
          </template>
          <template v-else>
            <p class="side__headline">첫 번째 버전을 남겨 볼까요?</p>
            <p class="side__text">재료와 굽기, 결과를 기록하면 다음에 바꿔 볼 점을 함께 찾아요.</p>
          </template>
          <PillButton @click="router.push({ name: 'version-create', params: { pageId: page.pageId } })">
            새 버전 기록하기
          </PillButton>
          <!-- 버전 나란히 비교 (OVENOTE-102): 버전이 2개 이상일 때 -->
          <PillButton
            variant="surface"
            :arrow="false"
            :disabled="page.versions.length < 2"
            :title="page.versions.length < 2 ? '버전이 2개 이상일 때 비교할 수 있어요' : undefined"
            @click="router.push({ name: 'page-compare', params: { pageId: page.pageId } })"
          >
            버전 나란히 비교
          </PillButton>
        </NoteCard>
      </div>

      <!-- 이 노트의 흐름 (OVENOTE-169): 버전별 별점 · 재료 배합 변화. 남이 보면 공개 버전만 -->
      <div v-if="page.versions.length" class="progress">
        <section class="progress__panel" aria-labelledby="goal-graph-title">
          <h2 id="goal-graph-title" class="progress__title">목표 달성도</h2>
          <RatingGraph :ratings="page.versions" />
        </section>
        <section class="progress__panel" aria-labelledby="mix-title">
          <h2 id="mix-title" class="progress__title">버전별 재료 배합 변화</h2>
          <IngredientChangeTable :changes="page.ingredientChanges" />
        </section>
      </div>

      <section class="versions" aria-labelledby="versions-title">
        <h2 id="versions-title" class="versions__title">차곡차곡 쌓인 버전</h2>
        <p v-if="!page.versions.length" class="versions__empty">아직 기록한 버전이 없어요.</p>
        <ul v-else class="versions__list">
          <!-- 최신 버전이 위로 -->
          <li v-for="(v, i) in [...page.versions].reverse()" :key="v.versionId" v-reveal="i">
            <RouterLink class="version" :to="{ name: 'version-detail', params: { versionId: v.versionId } }">
              <span class="version__thumb">
                <img v-if="v.thumbnailUrl" :src="v.thumbnailUrl" alt="" />
                <span v-else aria-hidden="true">ver.{{ v.versionNo }}</span>
              </span>
              <span class="version__body">
                <span class="version__tags">
                  <TagPill>ver.{{ v.versionNo }}</TagPill>
                  <TagPill v-if="versionTag(v)" :tone="versionTag(v).tone">{{ versionTag(v).label }}</TagPill>
                </span>
                <span v-if="v.goal" class="version__goal">{{ v.goal }}</span>
                <span class="version__meta">
                  <template v-if="v.rating">별점 {{ v.rating }}점 · </template>{{ v.isPublic ? '공개' : '비공개' }} ·
                  {{ formatDate(v.createdAt) }}
                </span>
              </span>
            </RouterLink>
          </li>
        </ul>
      </section>
    </template>
  </main>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 28px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 48px;
}

/* Desktop: 개요 760 · 다음 변화 416, 간격 24 */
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

.overview {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
  min-width: 0;
  padding: var(--space-24);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.overview__tags,
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.actions {
  gap: var(--space-12);
}

/* Figma Notebook photograph crop 712×250 */
.overview__photo {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 712 / 250;
  overflow: hidden;
  border-radius: var(--radius-12);
  background: var(--color-sage);
}

.overview__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.overview__menu-mark {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 40px;
  color: var(--color-primary);
}

.overview__meta,
.note,
.saved,
.status,
.error,
.side__text,
.versions__empty,
.version__meta {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.overview__meta,
.note,
.version__meta {
  color: var(--color-muted);
}

.overview__author {
  color: inherit;
  font-weight: 700;
  text-underline-offset: 3px;
}

.overview__recipe {
  color: var(--color-primary);
  font-weight: 700;
  text-underline-offset: 3px;
}

.version__meta {
  font-size: var(--text-small);
}

.bookmark {
  align-items: center;
}

.bookmark__label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.bookmark__count {
  font-size: var(--text-label);
  color: var(--color-muted);
}

.saved {
  color: var(--color-primary);
  font-weight: 700;
}

.error {
  color: var(--color-red);
}

.side__character {
  display: block;
  width: 80px;
  height: auto;
}

.side__headline {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 26px;
  line-height: 1.25;
}

.progress {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-24);
  align-items: start;
}

.progress__panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
  min-width: 0;
  padding: 24px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.progress__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 26px;
  line-height: 1.25;
}

@media (max-width: 1199px) {
  .progress {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 767px) {
  .progress__panel {
    padding: 20px;
  }
}

.versions {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

.versions__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 30px;
  line-height: 1.25;
}

.versions__empty {
  padding: var(--space-24);
  border: 1px dashed var(--color-line);
  border-radius: var(--radius-20);
  text-align: center;
}

.versions__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
  margin: 0;
  padding: 0;
  list-style: none;
}

.version {
  display: flex;
  align-items: center;
  gap: var(--space-16);
  padding: var(--space-16);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
  color: inherit;
  text-decoration: none;
  transition: border-color 0.15s;
}

.version:hover {
  border-color: var(--color-primary);
}

.version:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.version__thumb {
  display: grid;
  place-items: center;
  flex: none;
  width: 96px;
  height: 80px;
  overflow: hidden;
  border-radius: var(--radius-12);
  background: var(--color-peach);
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 20px;
  color: var(--color-primary);
}

.version__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.version__body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.version__tags {
  display: flex;
  gap: 6px;
}

.version__goal {
  overflow: hidden;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.missing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 48px 0;
  text-align: center;
}

.missing__character {
  width: 140px;
  height: auto;
}

.missing__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 36px;
  line-height: 1.25;
}

.missing__lead {
  margin: 0;
}

.missing__link {
  color: var(--color-primary);
  font-weight: 700;
}

@media (max-width: 1199px) {
  .columns {
    flex-direction: column;
    align-items: stretch;
  }

  .columns__main,
  .columns__side {
    flex: none;
  }
}

@media (max-width: 767px) {
  .actions > * {
    flex: 1 1 0;
  }
}
</style>
