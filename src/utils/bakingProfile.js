// 베이킹 취향 설문 (OVENOTE-191). 온보딩 1단계·프로필 카드·홈 안내가 함께 쓴다
import { buildTaxonomy } from '@/utils/menuTaxonomy'

// 서버 값(OVENOTE-190 BakingProfile.Experience)과 같은 순서
export const EXPERIENCE_OPTIONS = [
  { value: 'first', label: '처음이에요', hint: '아직 구워 본 적이 거의 없어요' },
  { value: 'some', label: '몇 번 해 봤어요', hint: '레시피를 보며 몇 번 구워 봤어요' },
  { value: 'regular', label: '꾸준히 굽고 있어요', hint: '한 달에 몇 번씩은 구워요' },
  { value: 'confident', label: '자신 있어요', hint: '레시피를 내 식으로 바꿔 보기도 해요' },
]

const OTHER_GROUP = '기타' // 분류표의 '기타' 중분류는 관심사로 고를 만한 게 아니라 뺀다

// 관심 베이킹 칩: [{ category: '제과', groups: ['쿠키·구움과자', …] }, { category: '제빵', … }]
// GET /menus/의 group(중분류)을 분류표 순서대로. group이 빈 메뉴와 '기타'는 뺀다
export function interestChoices(menus) {
  return buildTaxonomy((menus ?? []).filter((m) => m.group && m.group !== OTHER_GROUP))
    .map((c) => ({ category: c.name, groups: c.groups.map((g) => g.name) }))
    .filter((c) => c.groups.length)
}

export function fromBakingProfile(profile) {
  return {
    experience: profile?.experience ?? '',
    interests: Array.isArray(profile?.interests) ? [...profile.interests] : [],
  }
}

export function toBakingPayload(form) {
  return { experience: form.experience || '', interests: [...new Set(form.interests ?? [])] }
}

export function toggleInterest(interests, name) {
  return interests.includes(name) ? interests.filter((n) => n !== name) : [...interests, name]
}

// 설문을 한 번도 보지 않음(답하지도 건너뛰지도 않음) → 홈에서 한 번 안내
export function isSurveyPending(profile) {
  return Boolean(profile) && !profile.updatedAt
}

// 프로필 옆 카드에 보여 줄 한 줄: '꾸준히 굽고 있어요 · 쿠키·구움과자, 식사빵'
export function bakingSummary(profile) {
  const label = EXPERIENCE_OPTIONS.find((o) => o.value === profile?.experience)?.label ?? ''
  const interests = (profile?.interests ?? []).join(', ')
  return [label, interests].filter(Boolean).join(' · ')
}

// 홈 안내 '다음에'는 사람마다 따로 기억한다
export const nudgeDismissKey = (userId) => `ovenote.bakingSurveyNudge.${userId ?? 'me'}`
