<!-- 내 베이킹 프로필: 내 정보·오븐 설정 수정, 로그아웃, 회원 탈퇴(OVENOTE-176). Figma: v2 · profile / 내 베이킹 프로필 (1440 · 390)
     오븐 항목은 온보딩과 같이 docs 기준(오븐 종류 · 온도 차이 · 메모). -->
<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import cookieSaved from '@/assets/images/characters/cookie/saved.png'
import LogoutButton from '@/components/auth/LogoutButton.vue'
import WithdrawCard from '@/components/auth/WithdrawCard.vue'
import BaseField from '@/components/common/BaseField.vue'
import NoteCard from '@/components/common/NoteCard.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import BakingSurveyFields from '@/components/profile/BakingSurveyFields.vue'
import { pagesApi } from '@/api/pages'
import { usersApi } from '@/api/users'
import { useAuthStore } from '@/stores/auth'
import { parseApiError } from '@/utils/apiErrors'
import { bakingSummary, fromBakingProfile, toBakingPayload } from '@/utils/bakingProfile'
import { followCounts } from '@/utils/follow'
import { OVEN_MEMO_MAX, OVEN_TYPE_OPTIONS, fromOven, toOvenPayload, validateTempOffset } from '@/utils/oven'
import { PROFILE_IMAGE_TYPES, validateProfileImage } from '@/utils/profileImage'
import { hasErrors, validateNickname } from '@/utils/validators'

const BIO_MAX = 200

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const me = ref(null) // 서버에 저장된 내 정보 (오른쪽 카드 표시 + 바뀐 항목 비교용)
const loading = ref(true)
const loadError = ref('')

const form = reactive({ nickname: '', bio: '', ovenType: '', tempOffset: '', memo: '' })
const errors = reactive({ profileImage: '', nickname: '', bio: '', ovenType: '', tempOffset: '', memo: '' })
const formMessage = ref('')
const savedMessage = ref('')
const saving = ref(false)

// 새로 고른 사진: 저장 버튼을 누를 때 올린다. 그 전엔 브라우저 안에서만 미리보기
const photoFile = ref(null)
const photoPreview = ref('')
const avatarUrl = computed(() => photoPreview.value || me.value?.profileImageUrl || '')
const avatarInitial = computed(() => (me.value?.nickname ?? '').slice(0, 1))

const ovenTypeOptions = computed(() =>
  form.ovenType && !OVEN_TYPE_OPTIONS.some((o) => o.value === form.ovenType)
    ? [...OVEN_TYPE_OPTIONS, { value: form.ovenType, label: form.ovenType }]
    : OVEN_TYPE_OPTIONS,
)

function fillForm(user, oven) {
  me.value = user
  Object.assign(form, { nickname: user.nickname, bio: user.bio }, fromOven(oven))
}

// 베이킹 취향 (OVENOTE-191): 프로필 저장과 따로 저장한다 (건드리지 않으면 '답함'으로 바꾸지 않게)
const menus = ref([])
const baking = ref(null)
const taste = reactive({ experience: '', interests: [] })
const tasteSaving = ref(false)
const tasteMessage = ref('')
const tasteSaved = ref('')
const tasteSummary = computed(() => bakingSummary(baking.value))

async function loadTaste() {
  const [profile, menuList] = await Promise.allSettled([usersApi.getMyBakingProfile(), pagesApi.listMenus()])
  if (profile.status === 'fulfilled') {
    baking.value = profile.value
    Object.assign(taste, fromBakingProfile(profile.value))
  }
  if (menuList.status === 'fulfilled') menus.value = menuList.value
}

async function saveTaste() {
  tasteMessage.value = ''
  tasteSaved.value = ''
  tasteSaving.value = true
  try {
    baking.value = await usersApi.saveMyBakingProfile(toBakingPayload(taste))
    Object.assign(taste, fromBakingProfile(baking.value))
    tasteSaved.value = '베이킹 취향을 저장했어요.'
  } catch (error) {
    tasteMessage.value = parseApiError(error).message || '저장하지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    tasteSaving.value = false
  }
}

onMounted(async () => {
  try {
    const [user, oven] = await Promise.all([usersApi.getMe(), usersApi.getMyOven(), loadTaste()])
    fillForm(user, oven)
  } catch {
    loadError.value = '내 정보를 불러오지 못했어요. 잠시 후 새로고침해 주세요.'
  } finally {
    loading.value = false
  }
  // 홈 안내에서 '알려 주기'로 왔으면 취향 카드로 내려 준다
  if (route.hash === '#baking-survey') {
    await nextTick()
    document.getElementById('baking-survey')?.scrollIntoView({ block: 'start' })
  }
})

function clearPreview() {
  if (photoPreview.value) URL.revokeObjectURL(photoPreview.value)
  photoPreview.value = ''
}
onBeforeUnmount(clearPreview)

function onPhotoChange(event) {
  const file = event.target.files?.[0] ?? null
  event.target.value = '' // 같은 파일을 다시 골라도 change가 나도록
  errors.profileImage = validateProfileImage(file)
  if (!file || errors.profileImage) return
  clearPreview()
  photoFile.value = file
  photoPreview.value = URL.createObjectURL(file)
}

async function onSubmit() {
  formMessage.value = ''
  savedMessage.value = ''
  errors.nickname = validateNickname(form.nickname)
  errors.bio = form.bio.trim().length > BIO_MAX ? `소개는 ${BIO_MAX}자 이하로 입력해 주세요.` : ''
  errors.tempOffset = validateTempOffset(form.tempOffset)
  if (hasErrors(errors)) return

  saving.value = true
  try {
    let user = me.value
    // 1) 사진 (고른 경우만)
    if (photoFile.value) {
      const profileImageUrl = await usersApi.uploadProfileImage(photoFile.value)
      user = { ...user, profileImageUrl }
      me.value = user // 다음 단계가 실패해도 사진은 이미 바뀌었음을 반영
      photoFile.value = null
      clearPreview()
    }
    // 2) 닉네임·소개 (바뀐 항목만)
    const changes = {}
    if (form.nickname.trim() !== user.nickname) changes.nickname = form.nickname.trim()
    if (form.bio.trim() !== user.bio) changes.bio = form.bio.trim()
    if (Object.keys(changes).length) user = await usersApi.updateMe(changes)
    me.value = user
    // 3) 오븐 (전체 교체)
    const oven = await usersApi.saveMyOven(toOvenPayload(form))
    fillForm(user, oven)

    // 상단 표시용 정보도 맞춘다
    auth.setUser({ userId: user.userId, nickname: user.nickname, profileImageUrl: user.profileImageUrl })
    savedMessage.value = '변경사항을 저장했어요.'
  } catch (error) {
    const { fieldErrors, message } = parseApiError(error, ['image', 'nickname', 'bio', 'ovenType', 'tempOffset', 'memo'])
    if (fieldErrors.image) {
      errors.profileImage = fieldErrors.image
      delete fieldErrors.image
    }
    Object.assign(errors, fieldErrors)
    formMessage.value = message
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="page">
    <PageHeading
      :crumbs="[{ label: '나의 연구실', to: { name: 'lab' } }, { label: '내 베이킹 프로필' }]"
      title="내 베이킹 프로필"
    />

    <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>
    <p v-else-if="loadError" class="error" role="alert">{{ loadError }}</p>

    <div v-else class="columns">
      <div class="columns__main">
        <NoteCard tag="form" title="프로필과 환경 설정" novalidate @submit.prevent="onSubmit">
          <div class="photo">
            <span class="photo__label" id="photo-label">프로필 사진</span>
            <div class="photo__row">
              <span class="photo__avatar" aria-hidden="true">
                <img v-if="avatarUrl" :src="avatarUrl" alt="" />
                <span v-else>{{ avatarInitial }}</span>
              </span>
              <label class="photo__pick">
                사진 선택
                <input
                  class="visually-hidden"
                  type="file"
                  :accept="PROFILE_IMAGE_TYPES.join(',')"
                  aria-labelledby="photo-label"
                  :aria-describedby="errors.profileImage ? 'photo-msg' : undefined"
                  @change="onPhotoChange"
                />
              </label>
              <span class="photo__hint">{{ photoFile ? '저장하면 바뀌어요' : 'JPG·PNG·WEBP, 5MB 이하' }}</span>
            </div>
            <p v-if="errors.profileImage" id="photo-msg" class="error" role="alert">{{ errors.profileImage }}</p>
          </div>

          <BaseField
            v-model="form.nickname"
            label="닉네임"
            required
            :error="errors.nickname"
            autocomplete="nickname"
            :maxlength="20"
            @input="errors.nickname = ''"
          />
          <BaseField
            v-model="form.bio"
            label="한 줄 소개"
            :error="errors.bio"
            placeholder="어떤 베이킹을 하고 있는지 적어 주세요"
            :maxlength="BIO_MAX"
            @input="errors.bio = ''"
          />
          <BaseField
            v-model="form.ovenType"
            as="select"
            label="오븐 종류"
            :options="ovenTypeOptions"
            :error="errors.ovenType"
            @change="errors.ovenType = ''"
          />
          <BaseField
            v-model="form.tempOffset"
            label="온도 차이 (℃)"
            :error="errors.tempOffset"
            inputmode="numeric"
            placeholder="예: 10"
            hint="표기 온도보다 실제가 몇 ℃ 높은지 적어요. 낮으면 -를 붙여요."
            @input="errors.tempOffset = ''"
          />
          <BaseField
            v-model="form.memo"
            label="오븐 성향 메모"
            :error="errors.memo"
            placeholder="표기보다 10℃ 높고, 뒤쪽이 더 잘 타요"
            :maxlength="OVEN_MEMO_MAX"
            @input="errors.memo = ''"
          />

          <p v-if="formMessage" class="error" role="alert">{{ formMessage }}</p>
          <p v-if="savedMessage" class="saved" role="status">{{ savedMessage }}</p>

          <PillButton type="submit" :loading="saving">변경사항 저장</PillButton>
          <LogoutButton />
        </NoteCard>
        <NoteCard id="baking-survey" class="survey-card" tag="form" title="베이킹 취향" novalidate @submit.prevent="saveTaste">
          <BakingSurveyFields v-model:experience="taste.experience" v-model:interests="taste.interests" :menus="menus" />
          <p v-if="tasteMessage" class="error" role="alert">{{ tasteMessage }}</p>
          <p v-if="tasteSaved" class="saved" role="status">{{ tasteSaved }}</p>
          <PillButton type="submit" :loading="tasteSaving">취향 저장</PillButton>
        </NoteCard>
        <WithdrawCard />
      </div>

      <NoteCard class="columns__side" title="나의 베이킹">
        <img class="side__character" :src="cookieSaved" alt="저장을 마친 쿠키" />
        <p class="side__name">{{ me.nickname }}</p>
        <p class="side__follow">{{ followCounts(me) }}</p>
        <p v-if="tasteSummary" class="side__taste">{{ tasteSummary }}</p>
        <PillButton variant="surface" :arrow="false" @click="router.push({ name: 'lab' })">
          내 베이킹 페이지 보기
        </PillButton>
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

/* Desktop: 설정 760 · 나의 베이킹 416, 간격 24 */
/* 760·416은 그리드로 나눈다. flex 비율(760 1 0)은 카드 안쪽 여백이 비율 밖에서 더해져 745·431이 됐다 */
.columns {
  display: grid;
  grid-template-columns: minmax(0, 760fr) minmax(0, 416fr);
  gap: var(--space-24);
  align-items: start;
}

.columns__main {
  display: flex;
  flex-direction: column;
  gap: var(--space-24);
  min-width: 0;
}


/* Figma Field / 프로필 사진 (712×84): 라벨 + 사진 줄 */
.photo {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.photo__label {
  font-size: var(--text-label);
  font-weight: 700;
  line-height: 1.45;
}

.photo__row {
  display: flex;
  align-items: center;
  gap: var(--space-16);
  flex-wrap: wrap;
}

.photo__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 52px;
  height: 52px;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 50%;
  background: var(--color-peach);
  font-weight: 700;
}

.photo__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.photo__pick {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch-min);
  padding: 0 20px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-cream);
  font-size: var(--text-label);
  font-weight: 700;
  cursor: pointer;
}

.photo__pick:focus-within {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.photo__hint {
  font-size: var(--text-small);
  color: var(--color-muted);
}

.error,
.saved,
.status {
  margin: 0;
  font-size: var(--text-small);
  line-height: var(--leading-body);
}

.error {
  color: var(--color-red);
}

.saved {
  color: var(--color-primary);
  font-weight: 700;
}

.side__character {
  display: block;
  width: 80px;
  aspect-ratio: 80 / 77.778;
  object-fit: contain;
}

.side__name {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 30px;
  line-height: 1.25;
}

.survey-card {
  scroll-margin-top: 96px; /* 위 메뉴(76px)에 가리지 않게 */
}

.side__taste {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
  line-height: var(--leading-body);
}

.side__follow {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
  white-space: pre-wrap;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

/* Tablet 768–1199: 1열 */
@media (max-width: 1199px) {
  .columns {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
