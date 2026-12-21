import { describe, expect, it } from 'vitest'

import {
  CHAT_MEMO_PREFIX,
  applySuggestion,
  chatMemo,
  chatSessionIdFrom,
  draftStatus,
  formatSuggestion,
  isSuggestionApplied,
  recordRoute,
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
