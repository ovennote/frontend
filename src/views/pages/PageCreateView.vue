<!-- 새로운 베이킹 페이지 만들기. Figma: v2 · newseries / 새로운 베이킹 페이지 (1440 · 390)
     항목은 docs(API 명세 5장·ERD 7) 기준: 메뉴 · 제목 · 목표. 카테고리는 메뉴에 딸려 있어 따로 받지 않는다.
     시작할 레시피: 메뉴의 기본 레시피(API 명세 4-1)를 고르면 ver.1 작성 화면에 재료·과정·굽기를 채워 준다.
     레시피 상세의 '이 레시피로 시작'(?recipeId=)으로 오면 그 레시피와 메뉴를 미리 골라 둔다 (OVENOTE-144).
     고른 레시피는 페이지의 baseRecipeId로 저장된다 (OVENOTE-143).
     대표 사진(선택, OVENOTE-67): 페이지를 만든 뒤 POST /pages/{id}/cover/로 올린다. 못 올리면 페이지 상세에서 다시 올리게 안내
     몽실이 대화로 기록하러 왔으면 대화가 저장됐다고 알리고 대화에 나온 메뉴를 바로 고르게 한다 (OVENOTE-201) -->
<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import cookieFirst from '@/assets/images/characters/cookie/first-record.png'
import BaseField from '@/components/common/BaseField.vue'
import NoteCard from '@/components/common/NoteCard.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import CoverPicker from '@/components/page/CoverPicker.vue'
import MenuTogglePicker from '@/components/page/MenuTogglePicker.vue'
import { pagesApi } from '@/api/pages'
import { recipesApi } from '@/api/recipes'
import { parseApiError } from '@/utils/apiErrors'
import { chatMenuIdsFrom, chatSessionIdFrom } from '@/utils/chatDraft'
import { COVER_UPLOAD_FAILED } from '@/utils/pageCover'
import {
  PAGE_GOAL_MAX,
  PAGE_TITLE_MAX,
  defaultPageTitle,
  toCreatePayload,
  validatePageForm,
} from '@/utils/bakingPage'
import { recipeFieldHint, recipeMeta, recipeOptions, recipeSource, withPresetRecipe } from '@/utils/recipe'
import { hasErrors } from '@/utils/validators'

const route = useRoute()
const router = useRouter()

const menus = ref([])
const loading = ref(true)
const loadError = ref('')

const form = reactive({ menuId: '', title: '', goal: '', recipeId: '' })

// 몽실이 대화로 기록하러 왔으면(?next=write&chatSessionId=) 대화가 저장됐다고 알리고,
// 대화에 나온 메뉴 후보(?menuIds=)를 눌러 바로 고르게 한다 (OVENOTE-201)
const fromChat = computed(() => route.query.next === 'write' && chatSessionIdFrom(route.query) !== null)
const chatMenus = computed(() =>
  chatMenuIdsFrom(route.query)
    .map((id) => menus.value.find((m) => m.menuId === id))
    .filter(Boolean),
)
function pickChatMenu(menu) {
  form.menuId = String(menu.menuId)
  errors.menuId = ''
}
const errors = reactive({ menuId: '', title: '', goal: '' })
const formMessage = ref('')
const saving = ref(false)

const selectedMenu = computed(() => menus.value.find((m) => String(m.menuId) === form.menuId))

// 대표 사진(선택): 고른 파일은 페이지를 만든 뒤에 올린다
const coverFile = ref(null)
const coverPreview = ref('')

function clearCover() {
  if (coverPreview.value) URL.revokeObjectURL(coverPreview.value)
  coverPreview.value = ''
  coverFile.value = null
}
onBeforeUnmount(clearCover)

function onCoverPick(file) {
  clearCover()
  coverFile.value = file
  coverPreview.value = URL.createObjectURL(file)
}

// 시작할 레시피: 고른 메뉴의 기본 레시피
const recipes = ref([])
const recipesLoading = ref(false)
const recipesFailed = ref(false)
let recipeRequest = 0 // 메뉴를 빠르게 바꿨을 때 마지막 요청만 반영

// 레시피 상세에서 고르고 온 레시피. 메뉴가 없는 레시피(TheMealDB 일부)는 어느 메뉴에서도 고를 수 있게 목록에 더한다
const presetRecipe = ref(null)
let pendingRecipeId = '' // 메뉴의 레시피 목록이 오면 고를 레시피

const pickable = computed(() => withPresetRecipe(recipes.value, presetRecipe.value))
const recipeChoices = computed(() => recipeOptions(pickable.value))
const selectedRecipe = computed(() => pickable.value.find((r) => String(r.recipeId) === form.recipeId))
const recipeHint = computed(() =>
  recipeFieldHint({
    menuId: form.menuId,
    loading: recipesLoading.value,
    failed: recipesFailed.value,
    count: pickable.value.length,
  }),
)

async function loadRecipes(menuId) {
  const request = ++recipeRequest
  const want = pendingRecipeId || form.recipeId // 메뉴를 바꿔도 메뉴 없는 레시피는 그대로 둔다
  form.recipeId = ''
  recipes.value = []
  recipesFailed.value = false
  if (!menuId) return
  recipesLoading.value = true
  try {
    const data = await recipesApi.list({ menuId })
    if (request === recipeRequest) recipes.value = data.items
  } catch {
    if (request === recipeRequest) recipesFailed.value = true
  } finally {
    if (request === recipeRequest) {
      recipesLoading.value = false
      if (want && pickable.value.some((r) => String(r.recipeId) === want)) {
        form.recipeId = want
        pendingRecipeId = ''
      }
    }
  }
}

async function loadPresetRecipe(recipeId) {
  if (!/^\d+$/.test(String(recipeId ?? ''))) return
  try {
    const recipe = await recipesApi.get(recipeId)
    presetRecipe.value = recipe
    pendingRecipeId = String(recipe.recipeId)
    if (recipe.menuId && menus.value.some((m) => m.menuId === recipe.menuId)) {
      form.menuId = String(recipe.menuId) // → 메뉴 레시피 목록을 불러온 뒤 이 레시피를 고른다
    }
  } catch {
    // 못 불러오면 평소처럼 직접 고른다
  }
}

watch(
  () => form.menuId,
  (menuId) => loadRecipes(menuId),
)

// 제목을 직접 고치지 않았으면 메뉴에 맞춰 기본 제목을 채운다
watch(
  () => form.menuId,
  (_, oldId) => {
    const oldMenu = menus.value.find((m) => String(m.menuId) === oldId)
    const untouched = !form.title.trim() || form.title === defaultPageTitle(oldMenu?.name)
    if (untouched) form.title = defaultPageTitle(selectedMenu.value?.name)
  },
)

onMounted(async () => {
  try {
    menus.value = await pagesApi.listMenus()
  } catch {
    loadError.value = '메뉴 목록을 불러오지 못했어요. 잠시 후 새로고침해 주세요.'
  } finally {
    loading.value = false
  }
  if (!loadError.value && route.query.recipeId) await loadPresetRecipe(route.query.recipeId)
})

async function onSubmit() {
  formMessage.value = ''
  Object.assign(errors, validatePageForm(form))
  if (hasErrors(errors)) return

  saving.value = true
  try {
    const page = await pagesApi.createPage(toCreatePayload(form))
    if (coverFile.value) {
      try {
        await pagesApi.uploadCover(page.pageId, coverFile.value)
      } catch {
        // 페이지는 이미 만들어졌다. 다시 만들지 않게 상세로 가서 거기서 다시 올리게 한다
        router.replace({ name: 'page-detail', params: { pageId: page.pageId }, state: { notice: COVER_UPLOAD_FAILED } })
        return
      }
    }
    // 레시피를 골랐으면 그 레시피를 채운 ver.1 작성으로 간다
    // 챗봇의 '이 대화로 기록하기'에서 왔으면 대화도 이어 준다 (OVENOTE-165)
    const chatSessionId = route.query.next === 'write' ? chatSessionIdFrom(route.query) : null
    const chatQuery = chatSessionId ? { chatSessionId: String(chatSessionId) } : {}
    if (form.recipeId) {
      router.replace({
        name: 'version-create',
        params: { pageId: page.pageId },
        query: { recipeId: form.recipeId, ...chatQuery },
      })
      return
    }
    // '기록하기'에서 왔으면 만든 페이지의 첫 기록 작성으로 바로 간다
    if (route.query.next === 'write') {
      router.replace({ name: 'version-create', params: { pageId: page.pageId }, query: chatQuery })
      return
    }
    router.replace({ name: 'page-detail', params: { pageId: page.pageId } })
  } catch (error) {
    const { fieldErrors, message } = parseApiError(error, ['menuId', 'title', 'goal'])
    Object.assign(errors, fieldErrors)
    formMessage.value = message
  } finally {
    saving.value = false
  }
}

function onCancel() {
  router.push({ name: 'lab' })
}
</script>

<template>
  <main class="page">
    <PageHeading
      :crumbs="[{ label: '나의 연구실', to: { name: 'lab' } }, { label: '새로운 베이킹 페이지' }]"
      title="새로운 베이킹 페이지"
    />

    <div v-if="fromChat" class="chat-note">
      <p class="chat-note__text" role="status">
        몽실이와 나눈 대화를 저장했어요. 메뉴를 고르고 페이지를 만들면 바로 그 대화로 첫 기록을 시작해요.
      </p>
      <div v-if="chatMenus.length" class="chat-note__menus" role="group" aria-label="대화에 나온 메뉴">
        <span class="chat-note__label">대화에 나온 메뉴</span>
        <button
          v-for="m in chatMenus"
          :key="m.menuId"
          type="button"
          class="chat-note__menu"
          :aria-pressed="form.menuId === String(m.menuId)"
          @click="pickChatMenu(m)"
        >
          {{ m.name }}
        </button>
      </div>
    </div>

    <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>
    <p v-else-if="loadError" class="error" role="alert">{{ loadError }}</p>

    <div v-else class="columns">
      <NoteCard class="columns__main" tag="form" title="무엇을 구워볼까요?" novalidate @submit.prevent="onSubmit">
        <!-- 분류표 토글 목록 (OVENOTE-173): 대분류 › 중분류 › 메뉴 -->
        <MenuTogglePicker
          v-model="form.menuId"
          :menus="menus"
          required
          :error="errors.menuId"
          :hint="selectedMenu ? '만든 뒤에는 메뉴를 바꿀 수 없어요.' : ''"
          @change="errors.menuId = ''"
        />
        <BaseField
          v-model="form.title"
          label="페이지 제목"
          required
          :error="errors.title"
          placeholder="나의 마카롱 연구"
          :maxlength="PAGE_TITLE_MAX"
          @input="errors.title = ''"
        />
        <BaseField
          v-model="form.goal"
          as="textarea"
          label="이번 베이킹의 목표"
          :error="errors.goal"
          placeholder="가장자리는 바삭하고 가운데는 촉촉한 쿠키"
          :maxlength="PAGE_GOAL_MAX"
          hint="선택 항목이에요. 버전마다 목표를 따로 적을 수도 있어요."
          @input="errors.goal = ''"
        />
        <CoverPicker
          :preview-url="coverPreview"
          :placeholder="selectedMenu?.name ?? ''"
          :can-remove="Boolean(coverFile)"
          @pick="onCoverPick"
          @remove="clearCover"
        />
        <BaseField
          v-model="form.recipeId"
          as="select"
          label="시작할 레시피"
          :options="recipeChoices"
          :disabled="!form.menuId || recipesLoading || !pickable.length"
          :hint="recipeHint"
        />
        <p v-if="presetRecipe && !form.menuId" class="recipe-note" role="status">
          ‘{{ presetRecipe.title }}’로 시작하려면 먼저 메뉴를 골라 주세요.
        </p>
        <RouterLink class="recipe-browse" :to="{ name: 'recipes', query: form.menuId ? { menuId: form.menuId } : {} }">
          기본 레시피 자세히 둘러보기
        </RouterLink>
        <div v-if="selectedRecipe" class="recipe-preview" aria-live="polite">
          <p class="recipe-preview__title">{{ selectedRecipe.title }}</p>
          <p v-if="recipeMeta(selectedRecipe)" class="recipe-preview__meta">{{ recipeMeta(selectedRecipe) }}</p>
          <p class="recipe-preview__source">
            출처 · {{ recipeSource(selectedRecipe) }}
          </p>
        </div>

        <p v-if="formMessage" class="error" role="alert">{{ formMessage }}</p>

        <div class="actions">
          <PillButton variant="surface" :arrow="false" @click="onCancel">취소</PillButton>
          <PillButton type="submit" :loading="saving">페이지 만들기</PillButton>
        </div>
      </NoteCard>

      <NoteCard class="columns__side" title="새로운 노트의 시작">
        <img class="side__character" :src="cookieFirst" alt="첫 기록을 앞둔 쿠키" />
        <p class="side__headline">한 메뉴, 여러 번의 시도.</p>
        <p class="side__text">페이지 안에서 ver.1부터 차근차근 기록해요. 각 버전의 공개 여부는 버전마다 따로 정할 수 있어요.</p>
      </NoteCard>
    </div>
  </main>
</template>

<style scoped>
.chat-note {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 16px;
  border-radius: var(--radius-12);
  background: var(--color-sage);
  color: var(--color-ink);
  font-size: var(--text-label);
  line-height: 1.5;
}

.chat-note__text {
  margin: 0;
}

.chat-note__menus {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.chat-note__label {
  color: var(--color-muted);
}

.chat-note__menu {
  min-height: 36px;
  padding: 6px 14px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-surface);
  color: var(--color-ink);
  font: inherit;
  cursor: pointer;
}

.chat-note__menu:hover,
.chat-note__menu[aria-pressed='true'] {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.chat-note__menu[aria-pressed='true'] {
  background: var(--color-butter);
}

.chat-note__menu:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.page {
  display: flex;
  flex-direction: column;
  gap: 28px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 40px;
}

/* Desktop: 폼 760 · 안내 416, 간격 24 */
/* 760·416은 그리드로 나눈다. flex 비율(760 1 0)은 카드 안쪽 여백이 비율 밖에서 더해져 745·431이 됐다 */
.columns {
  display: grid;
  grid-template-columns: minmax(0, 760fr) minmax(0, 416fr);
  gap: var(--space-24);
  align-items: start;
}



.recipe-preview {
  display: flex;
  flex-direction: column;
  align-self: stretch;
  gap: 4px;
  margin-top: calc(var(--space-12) * -1);
  padding: 14px 16px;
  border-radius: var(--radius-12);
  background: var(--color-sage);
}

.recipe-preview p {
  margin: 0;
  font-size: var(--text-small);
  line-height: 1.5;
}

.recipe-preview__title {
  font-weight: 700;
  font-size: var(--text-body) !important;
}

.recipe-preview__source {
  color: var(--color-muted);
}

.recipe-note {
  margin: calc(var(--space-12) * -1) 0 0;
  font-size: var(--text-small);
  color: var(--color-primary);
}

.recipe-browse {
  align-self: flex-start;
  margin-top: calc(var(--space-12) * -1);
  font-size: var(--text-small);
  font-weight: 700;
  color: var(--color-primary);
  text-underline-offset: 3px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-12);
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

.side__text,
.status,
.error {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.error {
  color: var(--color-red);
}

@media (max-width: 1199px) {
  .columns {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 767px) {
  .actions > * {
    flex: 1 1 0;
  }
}
</style>
