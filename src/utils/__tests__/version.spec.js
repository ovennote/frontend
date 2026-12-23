import { describe, expect, it } from 'vitest'

import {
  bakeFacts,
  carryOverFrom,
  emptyVersionForm,
  filledIngredients,
  formatAmount,
  formatBake,
  formatEnvironment,
  formatRest,
  fromVersion,
  hasOtherSymptom,
  mapVersionErrors,
  memoField,
  nextVersionNo,
  ordinal,
  parseNumber,
  resultPlaceholder,
  stepLines,
  toVersionPayload,
  validateImageFile,
  validateStep,
} from '../version'

const detail = {
  versionId: 101,
  versionNo: 2,
  ingredients: [
    { name: '박력분', amount: 160, unit: 'g' },
    { name: '소금', amount: null, unit: '' },
  ],
  steps: ['버터를 녹인다', '굽는다'],
  bake: { ovenTemp: 175, bakeMinutes: 12, restMinutes: 30, restType: '휴지' },
  environment: { temperature: 21.5, humidity: 48, source: 'KMA' },
  goal: '바삭한 가장자리',
  symptomIds: [3, 5],
  symptomText: '너무 퍼짐',
  additionalInfo: '가운데 단',
  rating: 3,
  images: [{ imageId: 9, url: 'http://x/9.png' }],
  isPublic: true,
}

function filledForm(overrides = {}) {
  return {
    ...emptyVersionForm(),
    ingredients: [{ name: '박력분', amount: '160', unit: 'g' }],
    steps: '버터를 녹인다\n\n  굽는다  ',
    ovenTemp: '175',
    bakeMinutes: '12',
    symptomIds: [3],
    symptomText: ' 너무 퍼짐 ',
    ...overrides,
  }
}

describe('version utils', () => {
  it('ordinal: Figma 문구처럼 "세 번째"', () => {
    expect(ordinal(1)).toBe('첫 번째')
    expect(ordinal(3)).toBe('세 번째')
    expect(ordinal(10)).toBe('열 번째')
    expect(ordinal(11)).toBe('11번째')
  })

  it('다음 버전 번호는 마지막 번호 + 1', () => {
    expect(nextVersionNo([])).toBe(1)
    expect(nextVersionNo([{ versionNo: 1 }, { versionNo: 4 }])).toBe(5)
  })

  it('새 기록은 비공개가 기본 (Figma 결과 남기기)', () => {
    expect(emptyVersionForm().isPublic).toBe(false)
  })

  it('parseNumber', () => {
    expect(parseNumber('')).toBeNull()
    expect(parseNumber(' 21.5 ')).toBe(21.5)
    expect(parseNumber('-3')).toBe(-3)
    expect(parseNumber('1.5', { integer: true })).toBeNaN()
    expect(parseNumber('abc')).toBeNaN()
  })

  it('과정은 한 줄에 하나, 빈 줄은 버린다', () => {
    expect(stepLines('a\n\n  b  \n')).toEqual(['a', 'b'])
  })

  it('이름·양을 모두 비운 재료 줄은 버린다', () => {
    expect(filledIngredients([{ name: '', amount: '', unit: '' }, { name: '설탕', amount: '', unit: '' }])).toHaveLength(1)
  })

  it('1단계 검사', () => {
    expect(validateStep(1, filledForm())).toEqual({ goal: '', ingredients: '', steps: '' })
    expect(validateStep(1, filledForm({ ingredients: [{ name: '', amount: '10', unit: 'g' }] })).ingredients).toBeTruthy()
    expect(validateStep(1, filledForm({ ingredients: [{ name: '설탕', amount: '많이', unit: '' }] })).ingredients).toMatch(
      '숫자',
    )
    expect(validateStep(1, filledForm({ goal: 'x'.repeat(201) })).goal).toBeTruthy()
    expect(validateStep(1, filledForm({ steps: Array(31).fill('a').join('\n') })).steps).toBeTruthy()
  })

  it('2단계 검사: 굽기 온도·시간 필수, 범위는 서버와 같게', () => {
    expect(validateStep(2, filledForm())).toEqual({
      ovenTemp: '', bakeMinutes: '', restMinutes: '', temperature: '', humidity: '',
    })
    const empty = validateStep(2, filledForm({ ovenTemp: '', bakeMinutes: '' }))
    expect(empty.ovenTemp).toBe('굽기 온도를 입력해 주세요.')
    expect(empty.bakeMinutes).toBe('굽기 시간을 입력해 주세요.')
    expect(validateStep(2, filledForm({ ovenTemp: '301' })).ovenTemp).toMatch('1~300')
    expect(validateStep(2, filledForm({ ovenTemp: '170.5' })).ovenTemp).toMatch('정수')
    expect(validateStep(2, filledForm({ humidity: '120' })).humidity).toMatch('0~100')
    expect(validateStep(2, filledForm({ restMinutes: '1441' })).restMinutes).toBeTruthy()
  })

  it('3단계 검사: 증상 태그·결과 메모 필수', () => {
    expect(validateStep(3, filledForm())).toEqual({ symptomIds: '', symptomText: '', images: '' })
    const empty = validateStep(3, filledForm({ symptomIds: [], symptomText: '  ' }))
    expect(empty.symptomIds).toBeTruthy()
    expect(empty.symptomText).toBeTruthy()
  })

  it("증상 '기타'를 고르면 결과 메모 안내가 달라진다 (OVENOTE-178)", () => {
    const symptoms = [
      { symptomId: 1, name: '피에 없음' },
      { symptomId: 9, name: '기타' },
    ]
    expect(hasOtherSymptom(symptoms, [1])).toBe(false)
    expect(hasOtherSymptom(symptoms, [1, 9])).toBe(true)
    expect(resultPlaceholder(true)).toContain('목록에 없던 증상')
    expect(resultPlaceholder(false)).not.toContain('목록에 없던 증상')

    const form = filledForm({ symptomIds: [9], symptomText: '' })
    expect(validateStep(3, form, { otherSelected: true }).symptomText).toBe("'기타'를 골랐다면 어떤 증상이었는지 적어 주세요.")
    expect(validateStep(3, form).symptomText).toBe('어떤 결과가 나왔는지 적어 주세요.')
  })

  it('결과 3단계: 실패만 증상 태그 필수, 아쉬움은 메모 필수, 만족은 둘 다 선택 (OVENOTE-180)', () => {
    const none = { symptomIds: [], symptomText: '' }
    expect(validateStep(3, filledForm({ ...none, outcome: 'fail' }))).toMatchObject({
      symptomIds: '증상 태그를 하나 이상 골라 주세요.', symptomText: '어떤 결과가 나왔는지 적어 주세요.',
    })
    expect(validateStep(3, filledForm({ ...none, outcome: 'partial' }))).toMatchObject({
      symptomIds: '', symptomText: '어떤 점이 아쉬웠는지 적어 주세요.',
    })
    expect(validateStep(3, filledForm({ ...none, outcome: 'success' }))).toMatchObject({ symptomIds: '', symptomText: '' })

    expect(memoField('partial')).toMatchObject({ label: '아쉬운 점', required: true })
    expect(memoField('success')).toMatchObject({ label: '잘 된 비결 · 선택', required: false })
    expect(memoField('fail', true).placeholder).toContain('목록에 없던 증상')
    expect(memoField('success', true).placeholder).not.toContain('목록에 없던 증상')

    // 만족이면 골라 둔 증상 태그는 보내지 않는다. 예전 기록(결과 없음)은 실패로 읽는다
    const payload = toVersionPayload(filledForm({ outcome: 'success', symptomIds: [3] }))
    expect([payload.outcome, payload.symptomIds]).toEqual(['success', []])
    expect(fromVersion({ ...detail, outcome: undefined }).outcome).toBe('fail')
    expect(fromVersion({ ...detail, outcome: 'partial' }).outcome).toBe('partial')
    expect(carryOverFrom({ ...detail, outcome: 'success' }).outcome).toBe('fail')
  })

  it('화면 값 → VersionRequest', () => {
    const payload = toVersionPayload(
      filledForm({
        ingredients: [{ name: ' 박력분 ', amount: '160', unit: 'g' }, { name: '소금', amount: '', unit: '' }, { name: '', amount: '', unit: '' }],
        restType: '발효',
        restMinutes: '60',
        temperature: '21',
        images: [{ imageId: 7, url: 'u' }],
        rating: 4,
      }),
    )
    expect(payload).toEqual({
      ingredients: [
        { name: '박력분', amount: 160, unit: 'g' },
        { name: '소금', amount: null, unit: '' },
      ],
      steps: ['버터를 녹인다', '굽는다'],
      bake: { ovenTemp: 175, bakeMinutes: 12, restMinutes: 60, restType: '발효' },
      environment: { temperature: 21, humidity: null, source: 'USER' },
      goal: '',
      outcome: 'fail',
      symptomIds: [3],
      symptomText: '너무 퍼짐',
      additionalInfo: '',
      rating: 4,
      imageIds: [7],
      isPublic: false,
    })
  })

  it('환경을 비우면 environment: null', () => {
    expect(toVersionPayload(filledForm()).environment).toBeNull()
    expect(toVersionPayload(filledForm()).bake.restType).toBeNull()
  })

  it('서버 값 → 화면 값 → 다시 보내면 같은 값 (수정 화면)', () => {
    const form = fromVersion(detail)
    expect(form.steps).toBe('버터를 녹인다\n굽는다')
    expect(form.ingredients[1]).toEqual({ name: '소금', amount: '', unit: '' })
    const payload = toVersionPayload(form)
    expect(payload.ingredients).toEqual(detail.ingredients)
    expect(payload.bake).toEqual(detail.bake)
    expect(payload.environment).toEqual(detail.environment)
    expect(payload.imageIds).toEqual([9])
    expect(payload.additionalInfo).toBe('가운데 단')
    expect(payload.isPublic).toBe(true)
  })

  it('이전 버전에서 이어 쓰면 레시피·굽기·목표만 가져온다', () => {
    const form = carryOverFrom(detail)
    expect(form.ingredients[0].name).toBe('박력분')
    expect(form.ovenTemp).toBe('175')
    expect(form.goal).toBe('바삭한 가장자리')
    expect(form.symptomIds).toEqual([])
    expect(form.symptomText).toBe('')
    expect(form.images).toEqual([])
    expect(form.rating).toBeNull()
    expect(form.temperature).toBe('')
  })

  it('사진 파일 확인', () => {
    expect(validateImageFile({ type: 'image/png', size: 100 })).toBe('')
    expect(validateImageFile({ type: 'image/gif', size: 100 })).toBeTruthy()
    expect(validateImageFile({ type: 'image/jpeg', size: 11 * 1024 * 1024 })).toBeTruthy()
  })

  it('서버 오류를 항목과 단계로 나눈다', () => {
    expect(mapVersionErrors({ bake: { ovenTemp: ['너무 높아요'] }, symptomText: ['필수'] })).toEqual({
      fieldErrors: { ovenTemp: '너무 높아요', symptomText: '필수' },
      step: 2,
    })
    expect(mapVersionErrors({ ingredients: [{}, { name: ['비었어요'] }] })).toEqual({
      fieldErrors: { ingredients: '비었어요' },
      step: 1,
    })
    expect(mapVersionErrors({ imageIds: ['다시 올려 주세요'] }).fieldErrors).toEqual({ images: '다시 올려 주세요' })
    expect(mapVersionErrors({ code: 'X', message: 'm' })).toEqual({ fieldErrors: {}, step: null })
    expect(mapVersionErrors(null)).toEqual({ fieldErrors: {}, step: null })
  })

  it('표시용 문구', () => {
    expect(formatBake(detail.bake)).toBe('175°C · 12분')
    expect(formatRest(detail.bake)).toBe('휴지 30분')
    expect(formatRest({ restMinutes: null })).toBe('')
    expect(formatEnvironment(detail.environment)).toBe('21.5°C · 습도 48%')
    expect(formatEnvironment(null)).toBe('')
    expect(formatAmount({ amount: 160, unit: 'g' })).toBe('160g')
    expect(formatAmount({ amount: null, unit: '' })).toBe('적당량')
  })
})

describe('bakeFacts (OVENOTE-171)', () => {
  it('굽기·휴지·환경을 항목별로 펼친다', () => {
    const facts = bakeFacts({
      bake: { ovenTemp: 150, bakeMinutes: 14, restType: '건조', restMinutes: 40 },
      environment: { temperature: 21.5, humidity: 65, source: 'KMA' },
    })
    expect(facts.map((f) => [f.label, f.value])).toEqual([
      ['굽기 온도', '150°C'],
      ['굽기 시간', '14분'],
      ['건조 시간', '40분'],
      ['기온 (기상청 · 실외)', '21.5°C'],
      ['습도 (기상청 · 실외)', '65%'],
    ])
  })

  it('빈 값은 빼고, 직접 입력한 환경은 그렇게 표시한다', () => {
    const facts = bakeFacts({
      bake: { ovenTemp: 0, bakeMinutes: null, restMinutes: '' },
      environment: { temperature: null, humidity: 50, source: 'MANUAL' },
    })
    expect(facts).toEqual([
      { key: 'ovenTemp', label: '굽기 온도', value: '0°C' },
      { key: 'humidity', label: '습도 (직접 입력)', value: '50%' },
    ])
  })

  it('기록이 없으면 빈 목록', () => {
    expect(bakeFacts(null)).toEqual([])
  })
})
