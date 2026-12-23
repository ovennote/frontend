import { describe, expect, it } from 'vitest'

import {
  CHAT_MEMO_PREFIX,
  CHAT_PICK_SUMMARY_MAX,
  STEPS_REPLACE_CONFIRM,
  applySteps,
  applySuggestion,
  chatMemo,
  chatMenuIdsFrom,
  chatPageNotice,
  chatPickSummary,
  chatSessionIdFrom,
  draftStatus,
  formatSuggestion,
  isStepsApplied,
  isSuggestionApplied,
  recordPageRoute,
  recordRoute,
  stepsButtonLabel,
} from '../chatDraft'
import { VERSION_TEXT_MAX, emptyVersionForm } from '../version'

const TEMP = { kind: 'bake', field: 'ovenTemp', label: '굽기 온도', unit: '℃', before: 175, beforeUnit: '℃', after: 165 }
const REST = { kind: 'bake', field: 'restType', label: '휴지 종류', unit: '', before: null, beforeUnit: '', after: '휴지' }
const BUTTER = { kind: 'ingredient', field: '버터', label: '버터', unit: 'g', before: 100, beforeUnit: 'g', after: 90 }
const VANILLA = { kind: 'ingredient', field: '바닐라', label: '바닐라', unit: 'ml', before: null, beforeUnit: '', after: 2 }

function form(values = {}) {
  return {
    ...emptyVersionForm(),
    ovenTemp: '175',
    ingredients: [{ name: '버터', amount: '100', unit: 'g' }, { name: '설탕', amount: '80', unit: 'g' }],
    ...values,
  }
}

describe('recordPageRoute · chatMenuIdsFrom · chatPageNotice (OVENOTE-201)', () => {
  const PAGE = { pageId: 12, title: '나의 마카롱 연구', menu: { menuId: 1, name: '마카롱' } }
  it('페이지를 정했으면 바로 새 기록. 새로 만들었는지 주소에 남긴다', () => {
    expect(recordPageRoute({ page: PAGE, created: true, candidates: [] }, 31, false)).toEqual({
      name: 'version-create',
      params: { pageId: '12' },
      query: { chatSessionId: '31', chatPage: 'new' },
    })
    expect(recordPageRoute({ page: PAGE, created: false, candidates: [] }, 31, true).query.chatPage).toBe('continue')
  })
  it('못 정했으면 페이지가 있을 때 고르기, 없을 때 메뉴만 고르는 페이지 만들기', () => {
    const unclear = { page: null, created: false, candidates: [{ menuId: 4, name: '초코칩쿠키' }, { menuId: 1, name: '마카롱' }] }
    expect(recordPageRoute(unclear, 31, true)).toEqual({ name: 'write', query: { chatSessionId: '31', menuIds: '4,1' } })
    expect(recordPageRoute(unclear, 31, false)).toEqual({
      name: 'page-create',
      query: { next: 'write', chatSessionId: '31', menuIds: '4,1' },
    })
    expect(recordPageRoute({ page: null, created: false, candidates: [] }, 31, false)).toEqual({
      name: 'page-create',
      query: { next: 'write', chatSessionId: '31' },
    })
  })
  it('주소의 메뉴 후보는 양의 정수만', () => {
    expect(chatMenuIdsFrom({ menuIds: '4,1' })).toEqual([4, 1])
    expect(chatMenuIdsFrom({ menuIds: '4,x,0,1.5,' })).toEqual([4])
    expect(chatMenuIdsFrom({})).toEqual([])
    expect(chatMenuIdsFrom(null)).toEqual([])
  })
  it('기록 화면 안내', () => {
    expect(chatPageNotice('new', PAGE)).toBe("몽실이와 이야기한 마카롱 기록을 '나의 마카롱 연구' 페이지에 새로 시작해요.")
    expect(chatPageNotice('continue', PAGE)).toBe("몽실이와 이야기한 마카롱 기록을 '나의 마카롱 연구' 페이지에 이어서 써요.")
    expect(chatPageNotice(undefined, PAGE)).toBe('')
    expect(chatPageNotice('new', null)).toBe('')
  })
  it('저장한 대화 요약은 길면 자른다', () => {
    expect(chatPickSummary('  짧은 요약 ')).toBe('짧은 요약')
    const long = chatPickSummary('가'.repeat(CHAT_PICK_SUMMARY_MAX + 5))
    expect(long).toHaveLength(CHAT_PICK_SUMMARY_MAX)
    expect(long.endsWith('…')).toBe(true)
    expect(chatPickSummary(null)).toBe('')
  })
})

describe('recordRoute · chatSessionIdFrom (OVENOTE-165)', () => {
  it('참고하던 페이지가 있으면 새 기록, 없으면 페이지 고르기', () => {
    expect(recordRoute('12', 31)).toEqual({
      name: 'version-create',
      params: { pageId: '12' },
      query: { chatSessionId: '31' },
    })
    expect(recordRoute('', 31)).toEqual({ name: 'write', query: { chatSessionId: '31' } })
  })
  it('주소 값은 양의 정수만', () => {
    expect(chatSessionIdFrom({ chatSessionId: '31' })).toBe(31)
    for (const bad of [{}, { chatSessionId: 'x' }, { chatSessionId: '0' }, { chatSessionId: '1.5' }, null]) {
      expect(chatSessionIdFrom(bad)).toBeNull()
    }
  })
})

describe('chatMemo', () => {
  it('요약 앞에 출처를 붙이고, 길면 자른다', () => {
    expect(chatMemo(' 온도를 낮추기로 했어요. ')).toBe(`${CHAT_MEMO_PREFIX}온도를 낮추기로 했어요.`)
    expect(chatMemo('')).toBe('')
    expect(chatMemo('가'.repeat(3000))).toHaveLength(VERSION_TEXT_MAX)
  })
})

describe('formatSuggestion', () => {
  it('이전 값 → 바꿀 값', () => {
    expect(formatSuggestion(TEMP)).toEqual({ label: '굽기 온도', before: '175℃', after: '165℃' })
    expect(formatSuggestion(REST)).toEqual({ label: '휴지 종류', before: '없음', after: '휴지' })
    expect(formatSuggestion(VANILLA)).toEqual({ label: '바닐라', before: '새 재료', after: '2ml' })
  })
})

describe('applySuggestion · isSuggestionApplied', () => {
  it('굽기 칸은 글자로 넣는다', () => {
    const f = form()
    expect(isSuggestionApplied(f, TEMP)).toBe(false)
    expect(applySuggestion(f, TEMP)).toBe('ovenTemp')
    expect(f.ovenTemp).toBe('165')
    expect(isSuggestionApplied(f, TEMP)).toBe(true)
    applySuggestion(f, REST)
    expect([f.restType, isSuggestionApplied(f, REST)]).toEqual(['휴지', true])
  })
  it('있는 재료는 양·단위만 바꾸고, 없는 재료는 빈 줄 또는 맨 끝에 더한다', () => {
    const f = form()
    expect(applySuggestion(f, BUTTER)).toBe('ingredients')
    expect(f.ingredients[0]).toEqual({ name: '버터', amount: '90', unit: 'g' })
    expect(isSuggestionApplied(f, BUTTER)).toBe(true)
    applySuggestion(f, VANILLA)
    expect(f.ingredients.at(-1)).toEqual({ name: '바닐라', amount: '2', unit: 'ml' })

    const blank = form({ ingredients: [{ name: '', amount: '', unit: '' }] })
    applySuggestion(blank, VANILLA)
    expect(blank.ingredients).toEqual([{ name: '바닐라', amount: '2', unit: 'ml' }])
  })
  it('사용자가 같은 값으로 고쳐 둔 것도 적용된 것으로 본다', () => {
    expect(isSuggestionApplied(form({ ovenTemp: '165' }), TEMP)).toBe(true)
    expect(isSuggestionApplied(form({ ovenTemp: '' }), { ...TEMP, after: 0 })).toBe(false)
  })
})

describe('draftStatus', () => {
  it('상태별 한 줄', () => {
    expect(draftStatus({ loading: true })).toContain('고르고 있어요')
    expect(draftStatus({ error: '실패' })).toBe('실패')
    expect(draftStatus({ suggestions: [] })).toContain('직접 적어 주세요')
    expect(draftStatus({ suggestions: [TEMP], baseVersionNo: 2 })).toBe(
      'ver.2와 비교해 바꿔 볼 값을 골랐어요. [적용]을 눌러야 칸에 들어가요.',
    )
  })
})

describe('만드는 순서 (OVENOTE-203)', () => {
  const STEPS = ['버터와 설탕을 섞어요', '달걀을 넣어요']
  it('빈 과정 칸에는 묻지 않고 넣는다', () => {
    const f = form()
    let asked = false
    expect(stepsButtonLabel(f, STEPS)).toBe('과정에 넣기')
    expect(applySteps(f, STEPS, () => (asked = true))).toBe(true)
    expect(asked).toBe(false)
    expect(f.steps).toBe('버터와 설탕을 섞어요\n달걀을 넣어요')
    expect(isStepsApplied(f, STEPS)).toBe(true)
    expect(stepsButtonLabel(f, STEPS)).toBe('과정에 넣음')
    expect(applySteps(f, STEPS)).toBe(false) // 이미 넣었으면 다시 넣지 않는다
  })
  it('다른 과정이 있으면 확인한 뒤에만 바꾼다', () => {
    const f = form({ steps: '반죽해요\n구워요' })
    expect(stepsButtonLabel(f, STEPS)).toBe('과정 바꾸기')
    const asked = []
    expect(applySteps(f, STEPS, (m) => asked.push(m) && false)).toBe(false)
    expect(asked).toEqual([STEPS_REPLACE_CONFIRM])
    expect(f.steps).toBe('반죽해요\n구워요')
    expect(applySteps(f, STEPS, () => true)).toBe(true)
    expect(f.steps).toBe('버터와 설탕을 섞어요\n달걀을 넣어요')
  })
  it('빈 줄·앞뒤 공백은 무시하고 비교한다. 순서가 없으면 아무것도 안 한다', () => {
    expect(isStepsApplied(form({ steps: ' 버터와 설탕을 섞어요 \n\n달걀을 넣어요\n' }), STEPS)).toBe(true)
    expect(isStepsApplied(form({ steps: '' }), [])).toBe(false)
    expect(applySteps(form(), [])).toBe(false)
  })
})
