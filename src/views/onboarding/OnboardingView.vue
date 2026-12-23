<!-- 온보딩: 가입 직후 오븐 정보 입력. Figma: v2 · onboarding / 도연님의 오븐을 알려주세요 (1440 · 390)
     입력 항목은 docs(ERD 2. OvenProfile, API 3. 오븐 성향 메모) 기준: 오븐 종류 · 온도 차이 · 메모.
     Figma의 '오븐 모델'은 docs에 없어 제외 (팀 확인 대기, 노션 개발 로그 상단 댓글)
     OVENOTE-191: 01 / 02 베이킹 취향(Figma '베이킹 경험' + 관심 있는 베이킹) → 02 / 02 오븐. 단계 표시는 Figma 'GETTING STARTED · 01 / 01' -->
<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import mongsilFirstRecord from '@/assets/images/characters/mongsil/first-record.png'
import BaseField from '@/components/common/BaseField.vue'
import BakingSurveyFields from '@/components/profile/BakingSurveyFields.vue'
import NoteCard from '@/components/common/NoteCard.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import { pagesApi } from '@/api/pages'
import { usersApi } from '@/api/users'
import { useAuthStore } from '@/stores/auth'
import { parseApiError } from '@/utils/apiErrors'
import { fromBakingProfile, toBakingPayload } from '@/utils/bakingProfile'
import { OVEN_MEMO_MAX, OVEN_TYPE_OPTIONS, fromOven, toOvenPayload, validateTempOffset } from '@/utils/oven'
import { hasErrors, validateNickname } from '@/utils/validators'

const router = useRouter()
const auth = useAuthStore()

const savedNickname = computed(() => auth.user?.nickname ?? '')
const step = ref(1) // 1 베이킹 취향 → 2 오븐
const title = computed(() => {
  const who = savedNickname.value ? `${savedNickname.value}님의 ` : ''
  return step.value === 1 ? `${who}베이킹을 알려주세요` : `${who}오븐을 알려주세요`
})
const stepLabel = computed(() => `GETTING STARTED · 0${step.value} / 02`)

// 1단계: 베이킹 취향 (OVENOTE-191)
const menus = ref([])
const taste = reactive({ experience: '', interests: [] })
const tasteAnswered = ref(false) // 예전에 답했거나 건너뛰었으면 '건너뛰기'가 저장을 다시 하지 않는다
const tasteSaving = ref(false)
const tasteMessage = ref('')

async function saveTaste({ skip = false } = {}) {
  tasteMessage.value = ''
  // 이미 저장한 적 있으면 건너뛰기는 그냥 넘어간다 (예전 답을 지우지 않게)
  if (skip && tasteAnswered.value) {
    goStep(2)
    return
  }
  tasteSaving.value = true
  try {
    const saved = await usersApi.saveMyBakingProfile(skip ? {} : toBakingPayload(taste))
    tasteAnswered.value = true
    Object.assign(taste, fromBakingProfile(saved))
    goStep(2)
  } catch (error) {
    tasteMessage.value = parseApiError(error).message || '저장하지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    tasteSaving.value = false
  }
}

function goStep(next) {
  step.value = next
  window.scrollTo({ top: 0 })
}

const form = reactive({ nickname: savedNickname.value, ovenType: '', tempOffset: '', memo: '' })
const errors = reactive({ nickname: '', ovenType: '', tempOffset: '', memo: '' })
const formMessage = ref('')
const saving = ref(false)

// 예전에 목록에 없는 종류를 저장했다면 선택지에 추가해 값이 사라지지 않게 한다
const ovenTypeOptions = computed(() =>
  form.ovenType && !OVEN_TYPE_OPTIONS.some((o) => o.value === form.ovenType)
    ? [...OVEN_TYPE_OPTIONS, { value: form.ovenType, label: form.ovenType }]
    : OVEN_TYPE_OPTIONS,
)

// 다시 들어온 경우 저장된 값을 채운다. 실패해도 빈 폼으로 입력은 할 수 있게 둔다
onMounted(async () => {
  const [oven, baking, menuList] = await Promise.allSettled([
    usersApi.getMyOven(),
    usersApi.getMyBakingProfile(),
    pagesApi.listMenus(),
  ])
  if (oven.status === 'fulfilled') Object.assign(form, fromOven(oven.value))
  if (baking.status === 'fulfilled') {
    Object.assign(taste, fromBakingProfile(baking.value))
    tasteAnswered.value = Boolean(baking.value.updatedAt)
  }
  if (menuList.status === 'fulfilled') menus.value = menuList.value
})

function goHome() {
  router.replace({ name: 'home' })
}

async function onSubmit() {
  formMessage.value = ''
  errors.nickname = validateNickname(form.nickname)
  errors.tempOffset = validateTempOffset(form.tempOffset)
  if (hasErrors(errors)) return

  saving.value = true
  try {
    // 닉네임은 바뀐 경우에만 저장 (회원가입 때 이미 정함)
    const nickname = form.nickname.trim()
    if (nickname !== savedNickname.value) {
      const me = await usersApi.updateMe({ nickname })
      auth.setUser({ ...auth.user, nickname: me.nickname })
    }
    await usersApi.saveMyOven(toOvenPayload(form))
    goHome()
  } catch (error) {
    const { fieldErrors, message } = parseApiError(error, ['nickname', 'ovenType', 'tempOffset', 'memo'])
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
      :crumbs="[{ label: '나의 연구실', to: { name: 'lab' } }, { label: title }]"
      :title="title"
      :lead="stepLabel"
    />

    <Transition name="page" mode="out-in">
    <div v-if="step === 1" key="taste" class="step">
      <p class="intro">어떤 베이킹을 해 왔는지 알려 주세요. 고르기 어려우면 건너뛰어도 괜찮아요.</p>

      <div class="columns">
        <NoteCard class="columns__main" title="나의 베이킹 취향">
          <BakingSurveyFields
            v-model:experience="taste.experience"
            v-model:interests="taste.interests"
            :menus="menus"
          />
          <p class="note">언제든 내 베이킹 프로필에서 바꿀 수 있어요.</p>

          <p v-if="tasteMessage" class="error" role="alert">{{ tasteMessage }}</p>

          <div class="actions">
            <PillButton variant="surface" :arrow="false" :disabled="tasteSaving" @click="saveTaste({ skip: true })">
              건너뛰기
            </PillButton>
            <PillButton :loading="tasteSaving" @click="saveTaste()">다음</PillButton>
          </div>
        </NoteCard>

        <NoteCard class="columns__side" title="몽실이의 작은 팁">
          <img class="tip__character" :src="mongsilFirstRecord" alt="노트에 기록을 적는 몽실이" />
          <p class="tip__title">처음이어도 괜찮아요.</p>
          <p class="tip__text">한 번 굽고 기록할 때마다 나에게 맞는 방법이 조금씩 보여요.</p>
        </NoteCard>
      </div>
    </div>

    <div v-else key="oven" class="step">
    <p class="intro">내 환경을 기록하면 더 나다운 실험을 이어갈 수 있어요.</p>

    <div class="columns">
      <NoteCard class="columns__main" tag="form" title="나의 베이킹 프로필" novalidate @submit.prevent="onSubmit">
        <BaseField
          v-model="form.nickname"
          label="닉네임"
          required
          :error="errors.nickname"
          placeholder="도연의 오븐"
          autocomplete="nickname"
          :maxlength="20"
          @input="errors.nickname = ''"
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
          label="온도 차이 (선택, ℃)"
          :error="errors.tempOffset"
          type="text"
          inputmode="numeric"
          placeholder="예: 10"
          hint="표기 온도보다 실제가 몇 ℃ 높은지 적어요. 낮으면 -를 붙여요. (표기 170℃ · 실제 180℃ → 10)"
          @input="errors.tempOffset = ''"
        />
        <BaseField
          v-model="form.memo"
          label="오븐 성향 메모 (선택)"
          :error="errors.memo"
          placeholder="표기보다 10℃ 높고, 뒤쪽이 더 잘 타요"
          :maxlength="OVEN_MEMO_MAX"
          @input="errors.memo = ''"
        />

        <p v-if="formMessage" class="error" role="alert">{{ formMessage }}</p>

        <div class="actions">
          <PillButton variant="surface" :arrow="false" :disabled="saving" @click="goStep(1)">이전</PillButton>
          <PillButton variant="surface" :arrow="false" :disabled="saving" @click="goHome">나중에 설정</PillButton>
          <PillButton type="submit" :loading="saving">설정 저장하고 시작</PillButton>
        </div>
      </NoteCard>

      <NoteCard class="columns__side" title="몽실이의 작은 팁">
        <img class="tip__character" :src="mongsilFirstRecord" alt="노트에 기록을 적는 몽실이" />
        <p class="tip__title">아직 오븐을 잘 몰라도 괜찮아요.</p>
        <p class="tip__text">몇 번의 기록이 쌓이면 나의 오븐과 반죽을 더 잘 이해할 수 있어요.</p>
      </NoteCard>
    </div>
    </div>
    </Transition>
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

.step {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.note {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
  line-height: var(--leading-body);
}

.intro {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

/* Desktop: 프로필 760 · 팁 416, 간격 24 */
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

.error {
  margin: 0;
  font-size: var(--text-small);
  line-height: var(--leading-body);
}

.error {
  color: var(--color-red);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-12);
}

.tip__character {
  display: block;
  width: 80px;
  aspect-ratio: 80 / 77.778;
  object-fit: contain;
}

.tip__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 26px;
  line-height: 1.25;
}

.tip__text {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

/* Tablet 768–1199: 1열 */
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

/* Mobile 390: 버튼 세로 배치 (Figma 390) */
@media (max-width: 767px) {
  .actions {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
