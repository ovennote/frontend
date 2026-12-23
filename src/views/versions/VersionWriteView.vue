<!-- 버전(베이킹 기록) 작성·수정. Figma: v2 · write1 / 레시피 → write2 / 굽기와 환경 → write / 새 기록 · 결과 남기기
     (1440 · 768 · 390). 항목은 docs(API 명세 6장 VersionRequest) 기준.
     Figma의 '이전 기록에서 바꾼 점'·'오븐·환경 메모'는 API에 칸이 없어 아직 받지 않는다.
     새 기록의 2단계에 처음 들어오면 기온·습도를 기상청 값으로 채운다(OVENOTE-73). AI 분석 요청은 분석 기능에서 연결한다.
     OVENOTE-165: 챗봇에서 '이 대화로 기록하기'로 오면(?chatSessionId=) 대화 요약을 추가 정보에 채우고,
     몽실이가 고른 바꿔 볼 값을 옆에 보여 준다. 제안은 [적용]을 눌러야 칸에 들어간다.
     OVENOTE-201: 새 기록이면 옆의 '몽실이 대화 불러오기'로 저장한 대화를 골라 같은 내용을 채울 수 있다.
     대화로 페이지를 만들었거나(?chatPage=new) 있던 페이지에 이어 쓰면(?chatPage=continue) 그 안내를 보여 준다.
     OVENOTE-203: 대화에 나온 만드는 순서는 [과정에 넣기]로 과정 칸에 넣는다(다른 과정이 있으면 확인). -->
<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'

import cookieWelcome from '@/assets/images/characters/cookie/welcome.png'
import cookieNoResults from '@/assets/images/characters/cookie/no-results.png'
import mongsilAnalyzing from '@/assets/images/characters/mongsil/analyzing.png'
import BaseField from '@/components/common/BaseField.vue'
import LineIcon from '@/components/common/LineIcon.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import ChatDraftPanel from '@/components/version/ChatDraftPanel.vue'
import ChatPickPanel from '@/components/version/ChatPickPanel.vue'
import { chatApi } from '@/api/chat'
import { pagesApi } from '@/api/pages'
import { usersApi } from '@/api/users'
import { versionsApi } from '@/api/versions'
import { recipesApi } from '@/api/recipes'
import { weatherApi } from '@/api/weather'
import { useAuthStore } from '@/stores/auth'
import { parseApiError } from '@/utils/apiErrors'
import {
  applySteps,
  applySuggestion,
  chatMemo,
  chatPageNotice,
  chatSessionIdFrom,
  isSuggestionApplied,
} from '@/utils/chatDraft'
import { forkStartNote } from '@/utils/fork'
import { fromRecipe, recipeStartNote } from '@/utils/recipe'
import { hasErrors } from '@/utils/validators'
import {
  MAX_IMAGES,
  REST_TYPE_OPTIONS,
  VERSION_GOAL_MAX,
  VERSION_TEXT_MAX,
  WRITE_STEPS,
  carryOverFrom,
  emptyIngredient,
  emptyVersionForm,
  filledIngredients,
  formatBake,
  formatEnvironment,
  fromVersion,
  hasOtherSymptom,
  mapVersionErrors,
  nextVersionNo,
  ordinal,
  memoField,
  OUTCOMES,
  toVersionPayload,
  validateImageFile,
  validateStep,
} from '@/utils/version'
import { environmentNote, formatBaseTime, loadCurrentWeather, weatherErrorMessage, weatherToForm } from '@/utils/weather'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const isEdit = computed(() => route.name === 'version-edit')

const page = ref(null)
const version = ref(null) // 수정할 버전
const symptoms = ref([])
const oven = ref(null)
const carriedFrom = ref(null) // 이어 쓴 이전 버전 번호
const recipeNote = ref('') // 기본 레시피로 시작한 ver.1 안내
const loading = ref(true)
const loadProblem = ref('') // notFound | forbidden | error

// 대화로 기록하기 (OVENOTE-165)
const chat = ref(null) // { sessionId, title, summary }
const chatNotice = ref('') // 대화로 페이지를 만들었는지·이어 쓰는지 (OVENOTE-201)
const draft = reactive({ loading: false, error: '', suggestions: [], steps: [], baseVersionNo: null })
let draftRequest = 0

const form = reactive(emptyVersionForm())
const errors = reactive({})
const step = ref(1)
const formMessage = ref('')
const saving = ref(false)
let savedSnapshot = ''
let leaving = false

// 날씨 자동 입력 상태: idle | loading | filled | failed
const weather = reactive({ state: 'idle', message: '', baseTime: '', usedDefaultLocation: false })
let envTouched = false // 사용자가 기온·습도를 직접 건드림 → 늦게 온 자동 값으로 덮어쓰지 않는다
let weatherRequest = 0 // 마지막 요청만 반영 (화면을 옮기거나 다시 불러온 경우)

const versionNo = computed(() => (isEdit.value ? version.value?.versionNo : nextVersionNo(page.value?.versions)))
const title = computed(() =>
  isEdit.value ? `ver.${versionNo.value} 기록을 고쳐요` : `${ordinal(versionNo.value)} 베이킹을 기록해요`,
)
const crumbs = computed(() => {
  if (!page.value) return []
  const base = [
    { label: '나의 연구실', to: { name: 'lab' } },
    { label: page.value.title, to: { name: 'page-detail', params: { pageId: page.value.pageId } } },
  ]
  if (!isEdit.value) return [...base, { label: '새 기록' }]
  return [
    ...base,
    { label: `ver.${versionNo.value}`, to: { name: 'version-detail', params: { versionId: version.value.versionId } } },
    { label: '수정' },
  ]
})

const isDirty = () => JSON.stringify(form) !== savedSnapshot

function resetForm(values) {
  Object.assign(form, emptyVersionForm(), values)
  for (const key of Object.keys(errors)) delete errors[key]
  savedSnapshot = JSON.stringify(form)
}

function resetWeather() {
  weatherRequest += 1
  Object.assign(weather, { state: 'idle', message: '', baseTime: '', usedDefaultLocation: false })
  envTouched = false
}

// 새 페이지에서 '시작할 레시피'를 골랐으면(?recipeId=) 재료·과정·굽기를 채운다. 못 불러오면 빈 기록으로
async function startingRecipe() {
  const recipeId = route.query.recipeId
  if (!recipeId) return {}
  try {
    const recipe = await recipesApi.get(recipeId)
    recipeNote.value = recipeStartNote(recipe)
    return fromRecipe(recipe)
  } catch {
    recipeNote.value = '고른 기본 레시피를 불러오지 못해 빈 기록으로 시작해요.'
    return {}
  }
}

// 남의 버전에서 가져온 페이지(OVENOTE-127)의 ver.1: 원본의 재료·과정·굽기만 채운다(증상·사진·별점은 X).
// 원본이 비공개로 바뀌었거나 지워졌으면(versionId=null·404) 빈 기록으로
async function forkedRecipe(forkedFrom) {
  try {
    if (!forkedFrom.versionId) throw new Error('원본을 볼 수 없음')
    const original = await versionsApi.getVersion(forkedFrom.versionId)
    recipeNote.value = forkStartNote(forkedFrom, true)
    return fromRecipe(original)
  } catch {
    recipeNote.value = forkStartNote(forkedFrom, false)
    return {}
  }
}

// 챗봇에서 왔으면 대화 요약을 '추가 정보'에 채우고(작성 중으로 보지 않음), 바꿔 볼 값 제안을 받는다.
// 대화를 못 불러오면(지워짐·남의 대화) 그냥 빈 기록으로
async function startFromChat() {
  const sessionId = chatSessionIdFrom(route.query)
  if (!sessionId) return
  try {
    chat.value = await chatApi.getSession(sessionId)
  } catch {
    return
  }
  chatNotice.value = chatPageNotice(route.query.chatPage, page.value)
  const memo = chatMemo(chat.value.summary)
  if (memo && !form.additionalInfo) {
    form.additionalInfo = memo
    savedSnapshot = JSON.stringify(form)
  }
  loadDraft()
}

// 몽실이 대화 불러오기 (OVENOTE-201): 저장한 대화를 고르면 챗봇에서 온 것처럼 요약·제안을 채운다.
// 사용자가 고른 것이라 작성 중으로 본다(나가면 확인 창)
function onPickChat(session) {
  chat.value = session
  const memo = chatMemo(session.summary)
  if (memo && !form.additionalInfo.trim()) form.additionalInfo = memo
  loadDraft()
}

// 다른 대화 고르기: 대화 요약을 그대로 둔 '추가 정보'는 비운다(직접 고친 글은 그대로)
function onChangeChat() {
  if (chat.value && form.additionalInfo === chatMemo(chat.value.summary)) form.additionalInfo = ''
  chat.value = null
  chatNotice.value = ''
  draftRequest += 1
  Object.assign(draft, { loading: false, error: '', suggestions: [], steps: [], baseVersionNo: null })
}

async function loadDraft() {
  if (!chat.value) return
  const request = ++draftRequest
  Object.assign(draft, { loading: true, error: '' })
  try {
    const data = await chatApi.recordDraft(chat.value.sessionId, page.value.pageId)
    if (request !== draftRequest) return
    Object.assign(draft, { suggestions: data.suggestions, steps: data.steps ?? [], baseVersionNo: data.baseVersionNo })
  } catch (error) {
    if (request !== draftRequest) return
    draft.error = parseApiError(error).message
  } finally {
    if (request === draftRequest) draft.loading = false
  }
}

function onApplySuggestion(suggestion) {
  errors[applySuggestion(form, suggestion)] = ''
}

// 대화의 만드는 순서 → 과정 칸 (이미 다른 과정이 있으면 바꿀지 묻는다)
function onApplySteps() {
  if (applySteps(form, draft.steps, (message) => window.confirm(message))) errors.steps = ''
}

function onApplyAll() {
  for (const s of draft.suggestions) if (!isSuggestionApplied(form, s)) onApplySuggestion(s)
}

async function load() {
  resetWeather()
  loading.value = true
  loadProblem.value = ''
  step.value = 1
  carriedFrom.value = null
  recipeNote.value = ''
  chat.value = null
  chatNotice.value = ''
  Object.assign(draft, { loading: false, error: '', suggestions: [], steps: [], baseVersionNo: null })
  try {
    if (isEdit.value) {
      version.value = await versionsApi.getVersion(route.params.versionId)
      if (!version.value.isMine) {
        loadProblem.value = 'forbidden'
        return
      }
      page.value = await pagesApi.getPage(version.value.pageId)
      resetForm(fromVersion(version.value))
    } else {
      version.value = null
      page.value = await pagesApi.getPage(route.params.pageId)
      if (page.value.author.userId !== auth.user?.userId) {
        loadProblem.value = 'forbidden'
        return
      }
      // 이전 기록이 있으면 레시피·굽기 조건을 이어받아 '바꾼 부분만' 고치게 한다 (Figma: 이번에는 무엇을 바꿔볼까요?)
      const last = page.value.versions.at(-1)
      if (last) {
        resetForm(carryOverFrom(await versionsApi.getVersion(last.versionId)))
        carriedFrom.value = last.versionNo
      } else {
        const preset = page.value.forkedFrom ? await forkedRecipe(page.value.forkedFrom) : await startingRecipe()
        resetForm({ goal: page.value.goal ?? '', ...preset })
      }
      await startFromChat()
    }
    const [symptomList, myOven] = await Promise.all([
      versionsApi.listSymptoms(page.value.menu.menuId),
      usersApi.getMyOven().catch(() => null),
    ])
    symptoms.value = symptomList
    oven.value = myOven
  } catch (error) {
    loadProblem.value = error?.response?.status === 404 ? 'notFound' : 'error'
  } finally {
    loading.value = false
  }
}

// ---- 단계 이동
async function focusFirstError() {
  await nextTick()
  document.querySelector('.write-form [aria-invalid="true"]')?.focus()
}

const otherSymptomSelected = computed(() => hasOtherSymptom(symptoms.value, form.symptomIds))
// 결과 3단계 (OVENOTE-180): 결과에 따라 증상 태그 필수 여부·메모 칸이 달라진다
const memo = computed(() => memoField(form.outcome, otherSymptomSelected.value))
const outcomeNote = computed(() => OUTCOMES.find((o) => o.value === form.outcome)?.description ?? '')

function setOutcome(value) {
  form.outcome = value
  errors.outcome = ''
  errors.symptomIds = ''
  errors.symptomText = ''
}

function checkStep(no) {
  const result = validateStep(no, form, { otherSelected: otherSymptomSelected.value })
  Object.assign(errors, result)
  return !hasErrors(result)
}

function goTo(no) {
  step.value = no
  formMessage.value = ''
  window.scrollTo({ top: 0 })
}

function onNext() {
  if (!checkStep(step.value)) {
    focusFirstError()
    return
  }
  goTo(step.value + 1)
}

// 이미 지나온 단계로만 바로 이동 (앞 단계는 '다음'으로 검사하며 간다)
function onStepClick(no) {
  if (no < step.value) goTo(no)
}

function onExit() {
  router.push({ name: 'page-detail', params: { pageId: page.value.pageId } })
}

// ---- 레시피
function addIngredient() {
  form.ingredients.push(emptyIngredient())
  errors.ingredients = ''
  nextTick(() => {
    const inputs = document.querySelectorAll('.ingredient__name')
    inputs[inputs.length - 1]?.focus()
  })
}

function removeIngredient(index) {
  form.ingredients.splice(index, 1)
  if (!form.ingredients.length) form.ingredients.push(emptyIngredient())
  errors.ingredients = ''
}

// ---- 환경: 기상청 값으로 채우고(OVENOTE-73), 사용자가 고치면 출처를 '직접 입력'으로
function onEnvInput(field) {
  envTouched = true
  form.envSource = 'USER'
  errors[field] = ''
}

async function fillWeather() {
  const request = ++weatherRequest
  Object.assign(weather, { state: 'loading', message: '' })
  try {
    const data = await loadCurrentWeather({ api: weatherApi })
    if (request !== weatherRequest) return
    if (envTouched) {
      // 불러오는 사이 직접 입력했으면 그 값을 살린다
      weather.state = 'idle'
      return
    }
    // 자동으로 채운 값만으로는 '작성 중'으로 보지 않는다 (나가기 확인 창이 뜨지 않게)
    const wasDirty = isDirty()
    Object.assign(form, weatherToForm(data))
    errors.temperature = ''
    errors.humidity = ''
    if (!wasDirty) savedSnapshot = JSON.stringify(form)
    Object.assign(weather, {
      state: 'filled',
      baseTime: formatBaseTime(data.baseTime),
      usedDefaultLocation: data.usedDefaultLocation,
    })
  } catch (error) {
    if (request !== weatherRequest) return
    Object.assign(weather, { state: 'failed', message: weatherErrorMessage(error) })
  }
}

function onRefetchWeather() {
  envTouched = false
  fillWeather()
}

// 새 기록에서 2단계에 처음 들어오면 자동으로 불러온다. 위치 권한은 이때(환경 칸이 보일 때) 묻는다.
// 지난 기록을 고칠 때는 지금 날씨가 그날 날씨가 아니라서 불러오지 않는다.
watch(step, (no) => {
  if (no !== 2 || isEdit.value || weather.state !== 'idle' || envTouched) return
  if (form.temperature || form.humidity) return
  fillWeather()
})

const envNote = computed(() => environmentNote({ ...weather, envSource: form.envSource }))

// ---- 결과
function toggleSymptom(id) {
  const index = form.symptomIds.indexOf(id)
  if (index >= 0) form.symptomIds.splice(index, 1)
  else form.symptomIds.push(id)
  errors.symptomIds = ''
}

function setRating(value) {
  form.rating = form.rating === value ? null : value
}

const fileInput = ref(null)
const uploading = ref(false)

async function onFilesPicked(event) {
  const picked = [...(event.target.files ?? [])]
  event.target.value = '' // 같은 파일을 다시 골라도 change가 일어나게
  if (!picked.length) return
  errors.images = ''

  const room = MAX_IMAGES - form.images.length
  if (picked.length > room) {
    errors.images = `사진은 ${MAX_IMAGES}장까지 올릴 수 있어요. (${room}장 더 올릴 수 있어요)`
    return
  }
  const invalid = picked.map(validateImageFile).find(Boolean)
  if (invalid) {
    errors.images = invalid
    return
  }
  uploading.value = true
  try {
    form.images.push(...(await versionsApi.uploadImages(picked)))
  } catch (error) {
    const { fieldErrors, message } = parseApiError(error, ['images'])
    errors.images = fieldErrors.images || message
  } finally {
    uploading.value = false
  }
}

function removeImage(index) {
  form.images.splice(index, 1)
  errors.images = ''
}

// ---- 저장
async function onSave() {
  formMessage.value = ''
  for (const no of [1, 2, 3]) {
    if (!checkStep(no)) {
      if (no !== step.value) goTo(no)
      focusFirstError()
      return
    }
  }

  saving.value = true
  try {
    const payload = toVersionPayload(form)
    const saved = isEdit.value
      ? await versionsApi.updateVersion(version.value.versionId, payload)
      : await versionsApi.createVersion(page.value.pageId, payload)
    leaving = true
    router.replace({
      name: 'version-detail',
      params: { versionId: saved.versionId },
      query: { saved: isEdit.value ? 'updated' : 'created' },
    })
  } catch (error) {
    const status = error?.response?.status
    const { fieldErrors, step: errorStep } = mapVersionErrors(error?.response?.data)
    if (errorStep) {
      Object.assign(errors, fieldErrors)
      if (errorStep !== step.value) goTo(errorStep)
      formMessage.value = '고칠 부분이 있어요. 표시된 항목을 확인해 주세요.'
      focusFirstError()
    } else if (status === 404 || status === 403) {
      formMessage.value = '이 페이지에는 기록할 수 없어요. 페이지가 지워졌는지 확인해 주세요.'
    } else {
      formMessage.value = parseApiError(error).message
    }
  } finally {
    saving.value = false
  }
}

// ---- 작성 중에 나가기
onBeforeRouteLeave(() => {
  if (leaving || loading.value || loadProblem.value || !isDirty()) return true
  return window.confirm('작성 중인 기록이 저장되지 않았어요. 나갈까요?')
})

function onBeforeUnload(event) {
  if (!leaving && !loading.value && !loadProblem.value && isDirty()) event.preventDefault()
}

onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))

// 화면 정보
const ovenLabel = computed(() => {
  if (!oven.value?.ovenType) return '오븐 정보를 아직 적지 않았어요'
  const offset = oven.value.tempOffset
  if (!offset) return oven.value.ovenType
  return `${oven.value.ovenType} · 표기보다 ${offset > 0 ? '+' : ''}${offset}℃`
})
const ingredientCount = computed(() => filledIngredients(form.ingredients).length)
const summaryBake = computed(() =>
  form.ovenTemp && form.bakeMinutes ? formatBake({ ovenTemp: form.ovenTemp, bakeMinutes: form.bakeMinutes }) : '아직 비어 있어요',
)
const summaryEnv = computed(() => {
  const text = formatEnvironment({ temperature: form.temperature || null, humidity: form.humidity || null })
  if (!text) return '기록하지 않았어요'
  return form.envSource === 'KMA' ? `${text} (기상청)` : text
})

watch(() => [route.name, route.params.pageId, route.params.versionId], load, { immediate: true })
</script>

<template>
  <main class="page">
    <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>

    <div v-else-if="loadProblem" class="missing">
      <img class="missing__character" :src="cookieNoResults" alt="" />
      <h1 class="missing__title">
        {{ loadProblem === 'error' ? '기록 화면을 열지 못했어요' : '여기에는 기록할 수 없어요' }}
      </h1>
      <p class="missing__lead">
        {{
          loadProblem === 'error'
            ? '잠시 후 새로고침해 주세요.'
            : '내 베이킹 페이지에만 기록을 남기거나 고칠 수 있어요.'
        }}
      </p>
      <RouterLink class="missing__link" :to="{ name: 'lab' }">나의 연구실로 가기</RouterLink>
    </div>

    <template v-else-if="page">
      <div class="top">
        <PageHeading :crumbs="crumbs" :title="title" />

        <!-- Figma: Stepper (1 레시피 · 2 굽기와 환경 · 3 결과 남기기) -->
        <ol class="stepper" aria-label="기록 단계">
          <li v-for="s in WRITE_STEPS" :key="s.no">
            <button
              type="button"
              class="stepper__step"
              :class="{ 'stepper__step--done': s.no < step, 'stepper__step--active': s.no === step }"
              :aria-current="s.no === step ? 'step' : undefined"
              :disabled="s.no >= step"
              @click="onStepClick(s.no)"
            >
              <LineIcon v-if="s.no < step" name="check" :size="18" />
              <span v-else class="stepper__no">{{ s.no }}</span>
              {{ s.label }}
            </button>
          </li>
        </ol>
      </div>

      <div class="columns">
        <form class="write-form columns__main" novalidate @submit.prevent="step < 3 ? onNext() : onSave()">
          <!-- 단계를 넘기면 새 단계가 살짝 떠오른다 (OVENOTE-181) -->
          <Transition name="page">
          <!-- 1. 레시피 -->
          <section v-if="step === 1" class="card" aria-labelledby="step1-title">
            <h2 id="step1-title" class="card__title">이번에는 무엇을 바꿔볼까요?</h2>
            <BaseField
              v-model="form.goal"
              label="이번 베이킹의 목표"
              placeholder="바삭한 가장자리, 촉촉한 가운데"
              :maxlength="VERSION_GOAL_MAX"
              :error="errors.goal"
              @input="errors.goal = ''"
            />

            <fieldset class="ingredients">
              <legend class="group-label">재료와 분량</legend>
              <div class="ingredients__head" aria-hidden="true">
                <span>재료</span><span>양</span><span>단위</span>
              </div>
              <div v-for="(item, i) in form.ingredients" :key="i" class="ingredient">
                <input
                  v-model="item.name"
                  class="input ingredient__name"
                  :aria-label="`재료 ${i + 1} 이름`"
                  placeholder="박력분"
                  maxlength="50"
                  :aria-invalid="Boolean(errors.ingredients)"
                  @input="errors.ingredients = ''"
                />
                <input
                  v-model="item.amount"
                  class="input ingredient__amount"
                  :aria-label="`재료 ${i + 1} 양`"
                  inputmode="decimal"
                  placeholder="160"
                  @input="errors.ingredients = ''"
                />
                <input
                  v-model="item.unit"
                  class="input ingredient__unit"
                  :aria-label="`재료 ${i + 1} 단위`"
                  placeholder="g"
                  maxlength="10"
                  @input="errors.ingredients = ''"
                />
                <button
                  type="button"
                  class="icon-button"
                  :aria-label="`재료 ${i + 1} 지우기`"
                  @click="removeIngredient(i)"
                >
                  <LineIcon name="trash" :size="20" />
                </button>
              </div>
              <p v-if="errors.ingredients" class="field-error" role="alert">{{ errors.ingredients }}</p>
              <button type="button" class="add-button" @click="addIngredient">
                <LineIcon name="plus" :size="18" /> 재료 추가
              </button>
            </fieldset>

            <BaseField
              v-model="form.steps"
              as="textarea"
              label="과정"
              hint="한 줄에 한 단계씩 적어 주세요."
              placeholder="버터와 설탕을 섞는다&#10;달걀을 나눠 넣는다&#10;반죽을 30분 휴지한다"
              rows="5"
              :error="errors.steps"
              @input="errors.steps = ''"
            />
          </section>

          <!-- 2. 굽기와 환경 -->
          <section v-else-if="step === 2" class="card" aria-labelledby="step2-title">
            <h2 id="step2-title" class="card__title">굽는 조건도 함께 남겨요</h2>
            <div class="readonly">
              <p class="group-label">사용한 오븐</p>
              <p class="readonly__value">
                {{ ovenLabel }}
                <RouterLink class="readonly__link" :to="{ name: 'profile' }">오븐 정보 고치기</RouterLink>
              </p>
            </div>
            <div class="pair">
              <BaseField
                v-model="form.ovenTemp"
                label="굽기 온도 (°C)"
                required
                inputmode="numeric"
                placeholder="175"
                :error="errors.ovenTemp"
                @input="errors.ovenTemp = ''"
              />
              <BaseField
                v-model="form.bakeMinutes"
                label="굽기 시간 (분)"
                required
                inputmode="numeric"
                placeholder="12"
                :error="errors.bakeMinutes"
                @input="errors.bakeMinutes = ''"
              />
            </div>
            <div class="pair">
              <BaseField
                v-model="form.restType"
                as="select"
                label="휴지·발효·건조 · 선택"
                :options="REST_TYPE_OPTIONS"
              />
              <BaseField
                v-model="form.restMinutes"
                label="그 시간 (분) · 선택"
                inputmode="numeric"
                placeholder="30"
                :error="errors.restMinutes"
                @input="errors.restMinutes = ''"
              />
            </div>

            <div class="env-heading">
              <h3 class="group-label group-label--section">오늘의 환경</h3>
              <button
                v-if="!isEdit && weather.state !== 'loading'"
                type="button"
                class="env-refetch"
                @click="onRefetchWeather"
              >
                <LineIcon name="thermometer" :size="16" />
                {{ weather.state === 'idle' ? '지금 날씨 불러오기' : '다시 불러오기' }}
              </button>
            </div>
            <div class="pair" :aria-busy="weather.state === 'loading'">
              <BaseField
                v-model="form.temperature"
                label="기온 (°C) · 선택"
                inputmode="decimal"
                placeholder="21"
                :error="errors.temperature"
                @input="onEnvInput('temperature')"
              />
              <BaseField
                v-model="form.humidity"
                label="습도 (%) · 선택"
                inputmode="decimal"
                placeholder="48"
                :error="errors.humidity"
                @input="onEnvInput('humidity')"
              />
            </div>
            <p class="note" :class="{ 'note--warn': weather.state === 'failed' }" role="status" aria-live="polite">
              {{ envNote }}
            </p>
          </section>

          <!-- 3. 결과 남기기 -->
          <section v-else class="card" aria-labelledby="step3-title">
            <div>
              <h2 id="step3-title" class="card__title">이번 베이킹은 어땠나요?</h2>
            </div>

            <fieldset class="group">
              <legend class="group-label">결과 <span aria-hidden="true">*</span></legend>
              <div class="visibility">
                <label
                  v-for="o in OUTCOMES"
                  :key="o.value"
                  class="radio"
                  :class="{ 'radio--on': form.outcome === o.value }"
                >
                  <input type="radio" name="outcome" :value="o.value" :checked="form.outcome === o.value" @change="setOutcome(o.value)" />
                  {{ o.label }}
                </label>
              </div>
              <p class="note">{{ outcomeNote }}</p>
              <p v-if="errors.outcome" class="field-error" role="alert">{{ errors.outcome }}</p>
            </fieldset>

            <!-- 만족이면 증상 태그를 숨긴다 (골라 둔 태그는 저장할 때 빠진다) -->
            <fieldset v-if="form.outcome !== 'success'" class="group">
              <legend class="group-label">
                <template v-if="form.outcome === 'partial'">아쉬운 점 태그 <span class="optional">· 선택</span></template>
                <template v-else>증상 태그 <span aria-hidden="true">*</span></template>
              </legend>
              <div class="chips">
                <button
                  v-for="s in symptoms"
                  :key="s.symptomId"
                  type="button"
                  class="chip"
                  :class="{ 'chip--selected': form.symptomIds.includes(s.symptomId) }"
                  :aria-pressed="form.symptomIds.includes(s.symptomId)"
                  :title="s.description"
                  :aria-invalid="Boolean(errors.symptomIds)"
                  @click="toggleSymptom(s.symptomId)"
                >
                  <LineIcon v-if="form.symptomIds.includes(s.symptomId)" name="check" :size="18" />
                  {{ s.name }}
                </button>
              </div>
              <p v-if="!symptoms.length" class="note">이 메뉴에는 아직 증상 태그가 없어요.</p>
              <p v-if="errors.symptomIds" class="field-error" role="alert">{{ errors.symptomIds }}</p>
            </fieldset>

            <BaseField
              v-model="form.symptomText"
              as="textarea"
              :label="memo.label"
              :required="memo.required"
              :placeholder="memo.placeholder"
              :maxlength="VERSION_TEXT_MAX"
              :error="errors.symptomText"
              @input="errors.symptomText = ''"
            />

            <div v-if="form.additionalInfo || isEdit" class="group">
              <BaseField
                v-model="form.additionalInfo"
                as="textarea"
                label="추가 정보 · 선택"
                :maxlength="VERSION_TEXT_MAX"
              />
            </div>

            <fieldset class="group">
              <legend class="group-label">별점 · 선택</legend>
              <div class="stars" role="radiogroup" aria-label="이번 결과 별점">
                <button
                  v-for="n in 5"
                  :key="n"
                  type="button"
                  role="radio"
                  class="star"
                  :class="{ 'star--on': form.rating && n <= form.rating }"
                  :aria-checked="form.rating === n"
                  :aria-label="`${n}점`"
                  @click="setRating(n)"
                >
                  <LineIcon name="star" :size="28" />
                </button>
                <span class="note">{{ form.rating ? `${form.rating}점 · 다시 누르면 지워져요` : '5점을 주거나 결과를 만족으로 고르면 성공 배지가 붙어요' }}</span>
              </div>
            </fieldset>

            <fieldset class="group">
              <legend class="group-label">완성 사진 <span class="optional">· 선택 · 최대 {{ MAX_IMAGES }}장</span></legend>
              <div class="photos">
                <figure v-for="(img, i) in form.images" :key="img.imageId" class="photo">
                  <img :src="img.url" :alt="`완성 사진 ${i + 1}`" />
                  <button type="button" class="photo__remove" :aria-label="`완성 사진 ${i + 1} 빼기`" @click="removeImage(i)">
                    <LineIcon name="close" :size="16" />
                  </button>
                </figure>
                <button
                  v-if="form.images.length < MAX_IMAGES"
                  type="button"
                  class="photo photo--add"
                  :disabled="uploading"
                  @click="fileInput.click()"
                >
                  <LineIcon name="plus" :size="26" />
                  {{ uploading ? '올리는 중…' : '사진 추가' }}
                </button>
                <input
                  ref="fileInput"
                  class="visually-hidden"
                  type="file"
                  accept="image/jpeg,image/png"
                  multiple
                  tabindex="-1"
                  aria-hidden="true"
                  @change="onFilesPicked"
                />
              </div>
              <p v-if="errors.images" class="field-error" role="alert">{{ errors.images }}</p>
              <p v-else class="note">JPG, PNG · 한 장에 10MB까지</p>
            </fieldset>

            <fieldset class="group">
              <legend class="group-label">공개 범위</legend>
              <div class="visibility">
                <label class="radio" :class="{ 'radio--on': !form.isPublic }">
                  <input v-model="form.isPublic" type="radio" :value="false" />
                  <LineIcon name="lock" :size="18" /> 비공개
                </label>
                <label class="radio" :class="{ 'radio--on': form.isPublic }">
                  <input v-model="form.isPublic" type="radio" :value="true" />
                  <LineIcon name="globe" :size="18" /> 공개
                </label>
                <span class="note">
                  {{ form.isPublic ? '다른 베이커도 이 기록을 볼 수 있어요.' : '나만 볼 수 있는 기록으로 저장해요.' }}
                </span>
              </div>
            </fieldset>
          </section>
          </Transition>

          <p v-if="formMessage" class="form-error" role="alert">{{ formMessage }}</p>

          <!-- Figma: Action bar / Sticky action bar -->
          <div class="action-bar">
            <PillButton v-if="step === 1" variant="surface" :arrow="false" @click="onExit">나가기</PillButton>
            <PillButton v-else variant="surface" :arrow="false" @click="goTo(step - 1)">이전</PillButton>
            <PillButton v-if="step < 3" type="submit">다음</PillButton>
            <PillButton v-else type="submit" :loading="saving" :disabled="uploading">
              {{ isEdit ? '고친 내용 저장' : '기록 저장하기' }}
            </PillButton>
          </div>
        </form>

        <aside class="columns__side" :class="{ 'columns__side--chat': (chat || !isEdit) && step < 3 }">
          <ChatDraftPanel
            v-if="chat && step < 3"
            :chat="chat"
            :notice="chatNotice"
            :steps="draft.steps"
            :form="form"
            :suggestions="draft.suggestions"
            :base-version-no="draft.baseVersionNo"
            :loading="draft.loading"
            :error="draft.error"
            @apply="onApplySuggestion"
            @apply-all="onApplyAll"
            @retry="loadDraft"
            @change="onChangeChat"
            @apply-steps="onApplySteps"
          />
          <ChatPickPanel v-else-if="!isEdit && step < 3" @pick="onPickChat" />
          <!-- Figma: Baking note (1·2단계) -->
          <section v-if="step < 3" class="card side-note" aria-label="작성 도움말">
            <img class="side-note__character" :src="cookieWelcome" alt="" />
            <p class="side-note__headline">한 번에 하나씩 바꿔봐요</p>
            <p class="side-note__text">설탕, 온도, 시간 중 하나를 바꾸면 이전 기록과 비교하기 쉬워요.</p>
            <p v-if="carriedFrom" class="side-note__carried">
              ver.{{ carriedFrom }} 기록에서 레시피와 굽기 조건을 불러왔어요. 바꾼 부분만 고쳐 주세요.
            </p>
            <p v-else-if="recipeNote" class="side-note__carried">{{ recipeNote }}</p>
            <p class="side-note__meta">{{ page.title }} · ver.{{ versionNo }}</p>
          </section>

          <!-- Figma: Summary / 이번 기록 한눈에 보기 + AI tip (3단계) -->
          <template v-else>
            <section class="card summary" aria-labelledby="summary-title">
              <h2 id="summary-title" class="summary__title">
                <LineIcon name="file-text" :size="24" /> 이번 기록 한눈에 보기
              </h2>
              <div class="summary__head">
                <div class="summary__photo">
                  <img v-if="form.images[0]" :src="form.images[0].url" alt="" />
                  <span v-else aria-hidden="true">{{ page.menu.name }}</span>
                </div>
                <div class="summary__name">
                  <p class="summary__page">{{ page.title }}</p>
                  <p class="summary__goal">
                    <TagPill>목표</TagPill>
                    <span>{{ form.goal.trim() || '적지 않았어요' }}</span>
                  </p>
                </div>
              </div>
              <dl class="summary__rows">
                <div class="summary__row">
                  <dt><LineIcon name="package" :size="22" /> 재료</dt>
                  <dd>{{ ingredientCount ? `${ingredientCount}가지` : '적지 않았어요' }}</dd>
                </div>
                <div class="summary__row">
                  <dt><LineIcon name="oven" :size="22" /> 오븐</dt>
                  <dd>{{ summaryBake }}</dd>
                </div>
                <div class="summary__row">
                  <dt><LineIcon name="thermometer" :size="22" /> 기온</dt>
                  <dd>{{ summaryEnv }}</dd>
                </div>
              </dl>
              <button type="button" class="summary__edit" @click="goTo(2)">
                <LineIcon name="edit" :size="18" /> 굽기와 환경 고치기
              </button>
            </section>

            <section class="ai-tip" aria-label="AI 분석 안내">
              <LineIcon name="sparkles" :size="26" />
              <p>저장한 뒤 AI 분석을 요청할 수 있어요.</p>
              <img :src="mongsilAnalyzing" alt="" />
            </section>
          </template>
        </aside>
      </div>
    </template>
  </main>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--space-24);
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 0;
}

.top {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-16);
}

/* ---- Stepper */
.stepper {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.stepper__step {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: var(--touch-min);
  padding: 0 16px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-muted);
  font-size: var(--text-body);
  font-weight: 700;
}

.stepper__step--done {
  background: var(--color-sage);
  color: var(--color-ink);
  cursor: pointer;
}

.stepper__step--active {
  border-color: var(--color-primary);
  background: var(--color-butter);
  color: var(--color-ink);
}

.stepper__step:disabled {
  cursor: default;
}

.stepper__step:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.stepper__no {
  display: inline-grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--color-surface);
  font-size: 13px;
}

/* ---- 두 칸: 폼 760 · 옆 416 (Figma Columns) */
.columns {
  display: flex;
  gap: var(--space-24);
  align-items: flex-start;
}

.columns__main {
  flex: 760 1 0;
  min-width: 0;
}

.columns__side {
  flex: 416 1 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-24);
  position: sticky;
  top: 100px;
}

/* 대화로 기록하기(OVENOTE-165): 제안 목록이 길어 붙여 두지 않는다 */
.columns__side--chat {
  position: static;
}

.write-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

.card {
  display: flex;
  flex-direction: column;
  gap: var(--space-24);
  padding: 28px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.card__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 30px;
  line-height: 1.25;
}

.group,
.ingredients {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.group-label {
  margin: 0 0 4px;
  padding: 0;
  font-size: var(--text-label);
  font-weight: 700;
  line-height: 1.45;
}

.group-label--section {
  margin: 0;
  font-family: var(--font-display);
  font-size: 22px;
}

.optional {
  color: var(--color-muted);
  font-weight: 400;
}

.note,
.field-error,
.form-error,
.status {
  margin: 0;
  font-size: var(--text-small);
  line-height: var(--leading-body);
  color: var(--color-muted);
}

.field-error,
.form-error {
  color: var(--color-red);
}

.form-error {
  font-size: var(--text-body);
  font-weight: 700;
}

.status {
  font-size: var(--text-body);
}

/* ---- 재료 */
.ingredients__head,
.ingredient {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 96px 72px 44px;
  gap: 8px;
  align-items: center;
}

.ingredients__head {
  color: var(--color-muted);
  font-size: var(--text-small);
}

.input {
  width: 100%;
  min-height: 48px;
  padding: 12px 14px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-cream);
  font-size: var(--text-body);
}

.input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.input[aria-invalid='true'] {
  border-color: var(--color-red);
}

.icon-button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-muted);
  cursor: pointer;
}

.icon-button:hover {
  background: var(--color-peach);
  color: var(--color-ink);
}

.add-button,
.summary__edit {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: 6px;
  min-height: var(--touch-min);
  padding: 0 18px;
  border: 1px dashed var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-cream);
  font-size: var(--text-body);
  font-weight: 700;
  cursor: pointer;
}

.icon-button:focus-visible,
.add-button:focus-visible,
.summary__edit:focus-visible,
.chip:focus-visible,
.star:focus-visible,
.photo--add:focus-visible,
.photo__remove:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* ---- 굽기와 환경 */
.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.env-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
}

.env-refetch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: var(--touch-min);
  padding: 0 14px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-ink);
  font-size: var(--text-small);
  font-weight: 700;
  cursor: pointer;
}

.env-refetch:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.pair[aria-busy='true'] {
  opacity: 0.6;
}

.note--warn {
  color: var(--color-red);
}

/* 한글 안내 문구가 단어 중간에서 줄바꿈되지 않게 (모바일) */
.env-heading + .pair + .note {
  word-break: keep-all;
}

.readonly__value {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  margin: 0;
  min-height: 52px;
  padding: 14px 16px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-sage);
}

.readonly__link {
  color: var(--color-primary);
  font-size: var(--text-small);
  font-weight: 700;
}

/* ---- 결과 */
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 45px;
  padding: 0 18px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  font-size: var(--text-body);
  cursor: pointer;
}

.chip--selected {
  border-color: var(--color-primary);
  background: var(--color-butter);
  font-weight: 700;
  animation: ovn-pop 360ms var(--ease-spring); /* 고르는 순간 톡 (OVENOTE-181) */
}

.chip[aria-invalid='true'] {
  border-color: var(--color-red);
}

.stars {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.star {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-line);
  cursor: pointer;
}

.star:hover {
  transform: scale(1.12);
}

.star {
  transition:
    transform var(--dur-fast) var(--ease-spring),
    color var(--dur-fast);
}

.star--on {
  color: var(--color-primary);
  animation: ovn-pop 360ms var(--ease-spring);
}

.star--on :deep(path) {
  fill: var(--color-butter);
}

.stars .note {
  margin-left: 8px;
}

.photos {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.photo {
  position: relative;
  width: 150px;
  height: 150px;
  margin: 0;
  overflow: hidden;
  border-radius: var(--radius-12);
  background: var(--color-peach);
}

.photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.photo__remove {
  position: absolute;
  top: 6px;
  right: 6px;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 50%;
  background: rgb(66 41 25 / 70%);
  color: #fff;
  cursor: pointer;
}

.photo--add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 1px dashed var(--color-line);
  background: var(--color-cream);
  color: var(--color-ink);
  font-size: var(--text-label);
  font-weight: 700;
  cursor: pointer;
}

.photo--add:disabled {
  cursor: progress;
  opacity: 0.7;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.visibility {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.radio {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 45px;
  padding: 0 16px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  font-size: var(--text-body);
  cursor: pointer;
}

.radio {
  transition:
    background var(--dur-fast),
    border-color var(--dur-fast),
    transform var(--dur-fast) var(--ease-out);
}

.radio:active {
  transform: scale(0.97);
}

.radio--on {
  border-color: var(--color-primary);
  background: var(--color-butter);
  font-weight: 700;
}

.radio input {
  accent-color: var(--color-primary);
  margin: 0;
}

.radio:has(input:focus-visible) {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* ---- Action bar (Figma: 높이 84, 화면 아래에 붙어 따라온다) */
.action-bar {
  position: sticky;
  bottom: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-16);
  margin-top: var(--space-24);
  padding: 16px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20) var(--radius-20) 0 0;
  background: var(--color-surface);
  box-shadow: 0 -6px 18px rgb(66 41 25 / 6%);
}

/* ---- 옆 카드 */
.side-note {
  gap: 12px;
}

.side-note__character {
  width: 90px;
  height: auto;
}

.side-note__headline {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 28px;
  line-height: 1.3;
}

.side-note__text,
.side-note__carried,
.side-note__meta {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.side-note__carried {
  padding: 12px 14px;
  border-radius: var(--radius-12);
  background: var(--color-sage);
}

.side-note__meta {
  color: var(--color-muted);
  font-size: var(--text-small);
}

.summary {
  gap: 16px;
}

.summary__title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: var(--text-h3);
  font-weight: 700;
}

.summary__head {
  display: flex;
  align-items: center;
  gap: 18px;
}

.summary__photo {
  display: grid;
  place-items: center;
  flex: none;
  width: 150px;
  height: 128px;
  overflow: hidden;
  border-radius: var(--radius-12);
  background: var(--color-peach);
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 700;
  color: var(--color-primary);
}

.summary__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.summary__name {
  min-width: 0;
}

.summary__page {
  margin: 0 0 10px;
  font-size: var(--text-h3);
  font-weight: 700;
}

.summary__goal {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 0;
  font-size: var(--text-small);
  line-height: var(--leading-body);
}

.summary__rows {
  display: flex;
  flex-direction: column;
  margin: 0;
}

.summary__row {
  display: grid;
  grid-template-columns: 120px 1fr;
  align-items: center;
  min-height: 49px;
  border-bottom: 1px solid var(--color-line);
}

.summary__row dt {
  display: flex;
  align-items: center;
  gap: 14px;
  font-weight: 700;
}

.summary__row dd {
  margin: 0;
}

.summary__edit {
  align-self: stretch;
  justify-content: center;
  border-style: solid;
}

.ai-tip {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 24px 24px 24px 28px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-sage);
}

.ai-tip p {
  flex: 1;
  margin: 0;
  font-size: var(--text-body);
  font-weight: 700;
  line-height: var(--leading-body);
}

.ai-tip img {
  width: 88px;
  height: auto;
}

/* ---- 못 여는 경우 */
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

  .columns__side {
    position: static;
  }

  /* 한 줄로 쌓일 때는 대화 요약·제안만 입력칸보다 먼저 보여 준다 (작성 도움말은 그대로 아래) */
  .columns__side--chat {
    display: contents;
  }

  .columns__side--chat > .draft {
    order: -1;
  }
}

@media (max-width: 767px) {
  .card {
    padding: 20px;
  }

  .card__title {
    font-size: 26px;
  }

  .pair {
    grid-template-columns: 1fr;
  }

  .ingredients__head {
    display: none;
  }

  .ingredient {
    grid-template-columns: minmax(0, 1fr) 72px 56px 44px;
    gap: 6px;
  }

  .photo {
    width: calc((100% - 24px) / 3);
    height: auto;
    aspect-ratio: 1;
  }

  /* 모바일: 탭바가 없는 화면이라 버튼 줄을 화면 맨 아래에 고정한다 (Figma write · 390 Sticky action bar) */
  .page {
    padding-bottom: calc(96px + env(safe-area-inset-bottom));
  }

  .action-bar {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 20;
    margin: 0;
    border-width: 1px 0 0;
    border-radius: 0;
    padding: 12px var(--gutter) calc(12px + env(safe-area-inset-bottom));
  }

  /* 단계 표시를 한 줄에 */
  .stepper {
    flex-wrap: nowrap;
    gap: 6px;
    width: 100%;
  }

  .stepper li {
    flex: 1 1 auto;
  }

  .stepper__step {
    justify-content: center;
    width: 100%;
    gap: 4px;
    padding: 0 8px;
    font-size: 13px;
    white-space: nowrap;
  }

  .action-bar > :last-child {
    flex: 1;
  }

  .summary__photo {
    width: 110px;
    height: 96px;
  }
}
</style>
