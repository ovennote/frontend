// 버전(베이킹 기록) 입력값 (API 명세 6장 VersionRequest / ERD 8. Version). 범위는 서버 검증과 같게 맞춘다.
// 작성 화면은 Figma write1(레시피) → write2(굽기와 환경) → write3(결과 남기기) 세 단계로 나눠 받는다.

export const VERSION_GOAL_MAX = 200
export const VERSION_TEXT_MAX = 2000
export const STEP_TEXT_MAX = 500
export const MAX_STEPS = 30
export const MAX_INGREDIENTS = 50
export const MAX_IMAGES = 5
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024 // NF08: 10MB
export const IMAGE_TYPES = ['image/jpeg', 'image/png'] // NF08: JPG·PNG

export const OVEN_TEMP_RANGE = [1, 300]
export const BAKE_MINUTES_RANGE = [1, 600]
export const REST_MINUTES_RANGE = [0, 1440] // 냉장 발효 하룻밤까지
export const TEMPERATURE_RANGE = [-30, 50]
export const HUMIDITY_RANGE = [0, 100]

export const REST_TYPES = ['휴지', '발효', '건조']
export const REST_TYPE_OPTIONS = [
  { value: '', label: '해당 없음' },
  ...REST_TYPES.map((type) => ({ value: type, label: type })),
]

export const WRITE_STEPS = [
  { no: 1, label: '레시피' },
  { no: 2, label: '굽기와 환경' },
  { no: 3, label: '결과 남기기' },
]

// 서버 오류 항목 → 그 항목이 있는 단계
const FIELD_STEP = {
  goal: 1,
  ingredients: 1,
  steps: 1,
  ovenTemp: 2,
  bakeMinutes: 2,
  restMinutes: 2,
  restType: 2,
  temperature: 2,
  humidity: 2,
  outcome: 3,
  symptomIds: 3,
  symptomText: 3,
  additionalInfo: 3,
  rating: 3,
  images: 3,
  isPublic: 3,
}

const ORDINALS = ['첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열']

// 1 → '첫 번째', 3 → '세 번째', 11 → '11번째' (Figma: 세 번째 베이킹을 기록해요)
export function ordinal(n) {
  return n >= 1 && n <= ORDINALS.length ? `${ORDINALS[n - 1]} 번째` : `${n}번째`
}

// 페이지의 다음 버전 번호. 서버도 '마지막 번호 + 1'로 매긴다 (지운 번호는 다시 쓰지 않음)
export function nextVersionNo(versions = []) {
  return versions.reduce((max, v) => Math.max(max, v.versionNo), 0) + 1
}

export function emptyIngredient() {
  return { name: '', amount: '', unit: '' }
}

export function emptyVersionForm() {
  return {
    goal: '',
    ingredients: [emptyIngredient()],
    steps: '',
    ovenTemp: '',
    bakeMinutes: '',
    restType: '',
    restMinutes: '',
    temperature: '',
    humidity: '',
    // 기상청 값으로 채우면 KMA(utils/weather.js), 사용자가 고치거나 직접 입력하면 USER
    envSource: 'USER',
    // 이번 결과 (OVENOTE-180): fail 실패 / partial 아쉬움 / success 만족. 서버 기본값과 같게 '실패'로 시작
    outcome: 'fail',
    symptomIds: [],
    symptomText: '',
    additionalInfo: '',
    rating: null,
    images: [],
    // Figma 결과 남기기 화면의 기본 선택: 비공개("나만 볼 수 있는 기록으로 저장해요")
    isPublic: false,
  }
}

const toText = (value) => (value === null || value === undefined ? '' : String(value))

// 서버 값 → 화면 값 (수정 화면)
export function fromVersion(v) {
  return {
    goal: v.goal ?? '',
    ingredients: v.ingredients?.length
      ? v.ingredients.map((i) => ({ name: i.name, amount: toText(i.amount), unit: i.unit ?? '' }))
      : [emptyIngredient()],
    steps: (v.steps ?? []).join('\n'),
    ovenTemp: toText(v.bake?.ovenTemp),
    bakeMinutes: toText(v.bake?.bakeMinutes),
    restType: v.bake?.restType ?? '',
    restMinutes: toText(v.bake?.restMinutes),
    temperature: toText(v.environment?.temperature),
    humidity: toText(v.environment?.humidity),
    envSource: v.environment?.source ?? 'USER',
    outcome: v.outcome ?? 'fail',
    symptomIds: [...(v.symptomIds ?? [])],
    symptomText: v.symptomText ?? '',
    additionalInfo: v.additionalInfo ?? '',
    rating: v.rating ?? null,
    images: (v.images ?? []).map((i) => ({ imageId: i.imageId, url: i.url })),
    isPublic: Boolean(v.isPublic),
  }
}

// 이전 버전에서 이어 쓰기: 레시피·굽기 조건·목표만 가져온다 (결과·사진·별점은 이번 시도마다 새로)
export function carryOverFrom(v) {
  const prev = fromVersion(v)
  return {
    ...emptyVersionForm(),
    goal: prev.goal,
    ingredients: prev.ingredients,
    steps: prev.steps,
    ovenTemp: prev.ovenTemp,
    bakeMinutes: prev.bakeMinutes,
    restType: prev.restType,
    restMinutes: prev.restMinutes,
    isPublic: prev.isPublic,
  }
}

// 입력칸 문자열 → 숫자. 비어 있으면 null, 숫자가 아니면 NaN
export function parseNumber(value, { integer = false } = {}) {
  const v = toText(value).trim()
  if (!v) return null
  const re = integer ? /^-?\d+$/ : /^-?\d+(\.\d+)?$/
  return re.test(v) ? Number(v) : NaN
}

function checkNumber(value, [min, max], { required = '', integer = false, unit }) {
  const n = parseNumber(value, { integer })
  if (n === null) return required
  if (Number.isNaN(n)) return integer ? '숫자(정수)로 입력해 주세요.' : '숫자로 입력해 주세요.'
  if (n < min || n > max) return `${min}~${max}${unit} 사이로 입력해 주세요.`
  return ''
}

export function stepLines(steps) {
  return toText(steps)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

// 실제로 보낼 재료: 이름·양을 모두 비운 줄은 입력칸만 추가한 것이라 버린다
export function filledIngredients(ingredients) {
  return ingredients.filter((i) => i.name.trim() || toText(i.amount).trim() || i.unit.trim())
}

// 증상 태그 '기타' (OVENOTE-178): 목록에 없는 증상. 고르면 결과 메모에 어떤 증상인지 적게 한다
export const OTHER_SYMPTOM = '기타'
const RESULT_PLACEHOLDER = '단맛은 좋아졌지만, 쿠키가 생각보다 많이 퍼졌어요.'
const OTHER_RESULT_PLACEHOLDER = '목록에 없던 증상이 어떤 모습이었는지 적어 주세요. 예: 바닥이 젖은 것처럼 끈적했어요.'

// 결과 3단계 (OVENOTE-180). 실패만 증상 태그가 필수, 만족이면 증상 태그·AI 분석이 없다
export const OUTCOMES = [
  { value: 'fail', label: '실패했어요', short: '실패', description: '증상 태그로 무엇이 잘못됐는지 남겨요' },
  { value: 'partial', label: '잘 됐지만 아쉬워요', short: '아쉬움', description: '아쉬운 점만 적어도 돼요' },
  { value: 'success', label: '만족스러워요', short: '만족', description: '증상 없이 레시피만 남겨요' },
]

// 결과마다 메모 칸 이름·예시·필수 여부
const MEMO = {
  fail: { label: '결과 메모', placeholder: RESULT_PLACEHOLDER, required: true },
  partial: { label: '아쉬운 점', placeholder: '맛은 좋은데 모양이 살짝 퍼졌어요.', required: true },
  success: { label: '잘 된 비결 · 선택', placeholder: '버터를 충분히 식혔더니 모양이 잘 잡혔어요.', required: false },
}

export function memoField(outcome = 'fail', otherSelected = false) {
  const memo = MEMO[outcome] ?? MEMO.fail
  return otherSelected && outcome !== 'success' ? { ...memo, placeholder: OTHER_RESULT_PLACEHOLDER } : memo
}

export function hasOtherSymptom(symptoms, selectedIds) {
  return symptoms.some((s) => s.name === OTHER_SYMPTOM && selectedIds.includes(s.symptomId))
}

export function resultPlaceholder(otherSelected) {
  return otherSelected ? OTHER_RESULT_PLACEHOLDER : RESULT_PLACEHOLDER
}

function memoError(form, otherSelected) {
  const text = form.symptomText.trim()
  if (text.length > VERSION_TEXT_MAX) return `결과 메모는 ${VERSION_TEXT_MAX}자 이하로 적어 주세요.`
  if (text || form.outcome === 'success') return ''
  if (otherSelected) return "'기타'를 골랐다면 어떤 증상이었는지 적어 주세요."
  return form.outcome === 'partial' ? '어떤 점이 아쉬웠는지 적어 주세요.' : '어떤 결과가 나왔는지 적어 주세요.'
}

// 단계별 검사. 오류가 없으면 모든 값이 ''
// otherSelected: 증상 태그 '기타'를 골랐는지 (결과 메모가 비었을 때 안내가 달라진다)
export function validateStep(step, form, { otherSelected = false } = {}) {
  if (step === 1) {
    const items = filledIngredients(form.ingredients)
    let ingredients = ''
    if (items.length > MAX_INGREDIENTS) ingredients = `재료는 ${MAX_INGREDIENTS}개까지 적을 수 있어요.`
    else if (items.some((i) => !i.name.trim())) ingredients = '양을 적은 재료는 이름도 적어 주세요.'
    else if (items.some((i) => i.name.trim().length > 50)) ingredients = '재료 이름은 50자 이하로 적어 주세요.'
    else if (items.some((i) => i.unit.trim().length > 10)) ingredients = '단위는 10자 이하로 적어 주세요.'
    else {
      const amountError = items
        .map((i) => checkNumber(i.amount, [0, 100000], { unit: '' }))
        .find(Boolean)
      if (amountError) ingredients = `재료 양: ${amountError}`
    }

    const lines = stepLines(form.steps)
    let steps = ''
    if (lines.length > MAX_STEPS) steps = `과정은 ${MAX_STEPS}줄까지 적을 수 있어요.`
    else if (lines.some((line) => line.length > STEP_TEXT_MAX)) steps = `한 줄은 ${STEP_TEXT_MAX}자 이하로 적어 주세요.`

    return {
      goal: form.goal.trim().length > VERSION_GOAL_MAX ? `목표는 ${VERSION_GOAL_MAX}자 이하로 적어 주세요.` : '',
      ingredients,
      steps,
    }
  }
  if (step === 2) {
    return {
      ovenTemp: checkNumber(form.ovenTemp, OVEN_TEMP_RANGE, {
        required: '굽기 온도를 입력해 주세요.', integer: true, unit: '℃',
      }),
      bakeMinutes: checkNumber(form.bakeMinutes, BAKE_MINUTES_RANGE, {
        required: '굽기 시간을 입력해 주세요.', integer: true, unit: '분',
      }),
      restMinutes: checkNumber(form.restMinutes, REST_MINUTES_RANGE, { integer: true, unit: '분' }),
      temperature: checkNumber(form.temperature, TEMPERATURE_RANGE, { unit: '℃' }),
      humidity: checkNumber(form.humidity, HUMIDITY_RANGE, { unit: '%' }),
    }
  }
  const outcome = form.outcome ?? 'fail'
  return {
    symptomIds: outcome === 'fail' && !form.symptomIds.length ? '증상 태그를 하나 이상 골라 주세요.' : '',
    symptomText: memoError({ ...form, outcome }, otherSelected),
    images: form.images.length > MAX_IMAGES ? `사진은 ${MAX_IMAGES}장까지 올릴 수 있어요.` : '',
  }
}

// 화면 값 → 서버 요청 본문 (VersionRequest)
export function toVersionPayload(form) {
  const temperature = parseNumber(form.temperature)
  const humidity = parseNumber(form.humidity)
  const hasEnv = temperature !== null || humidity !== null
  return {
    ingredients: filledIngredients(form.ingredients).map((i) => ({
      name: i.name.trim(),
      amount: parseNumber(i.amount),
      unit: i.unit.trim(),
    })),
    steps: stepLines(form.steps),
    bake: {
      ovenTemp: parseNumber(form.ovenTemp, { integer: true }),
      bakeMinutes: parseNumber(form.bakeMinutes, { integer: true }),
      restMinutes: parseNumber(form.restMinutes, { integer: true }),
      restType: form.restType || null,
    },
    environment: hasEnv ? { temperature, humidity, source: form.envSource || 'USER' } : null,
    goal: form.goal.trim(),
    outcome: form.outcome ?? 'fail',
    // 만족이면 증상 태그를 보내지 않는다 (서버도 막는다)
    symptomIds: form.outcome === 'success' ? [] : [...form.symptomIds],
    symptomText: form.symptomText.trim(),
    additionalInfo: form.additionalInfo.trim(),
    rating: form.rating ?? null,
    imageIds: form.images.map((i) => i.imageId),
    isPublic: form.isPublic,
  }
}

// 올리기 전 사진 확인 (서버도 같은 기준으로 다시 확인)
export function validateImageFile(file) {
  if (!IMAGE_TYPES.includes(file.type)) return 'JPG, PNG 사진만 올릴 수 있어요.'
  if (file.size > IMAGE_MAX_BYTES) return '사진은 한 장에 10MB 이하로 올려 주세요.'
  return ''
}

function messagesOf(value) {
  if (!value) return []
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(messagesOf)
  if (typeof value === 'object') return Object.values(value).flatMap(messagesOf)
  return []
}

// 서버 검증 오류(DRF, bake·environment는 중첩) → { fieldErrors, step }
// step: 오류가 있는 가장 앞 단계. 그 단계로 돌아가 보여 준다
export function mapVersionErrors(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { fieldErrors: {}, step: null }
  const flat = { ...data }
  for (const group of ['bake', 'environment']) {
    if (data[group] && typeof data[group] === 'object' && !Array.isArray(data[group])) {
      Object.assign(flat, data[group])
      delete flat[group]
    } else if (data[group]) {
      flat[group === 'bake' ? 'ovenTemp' : 'temperature'] = data[group]
      delete flat[group]
    }
  }
  if (flat.imageIds) {
    flat.images = flat.imageIds
    delete flat.imageIds
  }

  const fieldErrors = {}
  for (const [field, value] of Object.entries(flat)) {
    if (!(field in FIELD_STEP)) continue
    const messages = messagesOf(value)
    if (messages.length) fieldErrors[field] = [...new Set(messages)].join(' ')
  }
  const steps = Object.keys(fieldErrors).map((field) => FIELD_STEP[field])
  return { fieldErrors, step: steps.length ? Math.min(...steps) : null }
}

// 화면 표시용
export function formatBake(bake) {
  if (!bake) return ''
  return `${bake.ovenTemp}°C · ${bake.bakeMinutes}분`
}

export function formatRest(bake) {
  if (!bake || bake.restMinutes === null || bake.restMinutes === undefined) return ''
  return `${bake.restType || '휴지'} ${bake.restMinutes}분`
}

export function formatEnvironment(env) {
  if (!env) return ''
  const parts = []
  if (env.temperature !== null && env.temperature !== undefined) parts.push(`${env.temperature}°C`)
  if (env.humidity !== null && env.humidity !== undefined) parts.push(`습도 ${env.humidity}%`)
  return parts.join(' · ')
}

// 기록 상세 '굽기와 환경' 칸 (OVENOTE-171): 접지 않고 항목별로 펼쳐 보여 준다
export function bakeFacts(version) {
  const bake = version?.bake
  const env = version?.environment
  const has = (v) => v !== null && v !== undefined && v !== ''
  const facts = []
  if (bake && has(bake.ovenTemp)) facts.push({ key: 'ovenTemp', label: '굽기 온도', value: `${bake.ovenTemp}°C` })
  if (bake && has(bake.bakeMinutes)) facts.push({ key: 'bakeMinutes', label: '굽기 시간', value: `${bake.bakeMinutes}분` })
  if (bake && has(bake.restMinutes)) {
    facts.push({ key: 'restMinutes', label: `${bake.restType || '휴지'} 시간`, value: `${bake.restMinutes}분` })
  }
  const source = env?.source === 'KMA' ? '기상청 · 실외' : '직접 입력'
  if (env && has(env.temperature)) facts.push({ key: 'temperature', label: `기온 (${source})`, value: `${env.temperature}°C` })
  if (env && has(env.humidity)) facts.push({ key: 'humidity', label: `습도 (${source})`, value: `${env.humidity}%` })
  return facts
}

export function formatAmount(ingredient) {
  const amount = ingredient.amount === null || ingredient.amount === undefined ? '' : String(ingredient.amount)
  return `${amount}${ingredient.unit ?? ''}`.trim() || '적당량'
}
