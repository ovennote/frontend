import { describe, expect, it } from 'vitest'

import {
  EXPERIENCE_OPTIONS,
  bakingSummary,
  fromBakingProfile,
  interestChoices,
  isSurveyPending,
  nudgeDismissKey,
  toBakingPayload,
  toggleInterest,
} from '../bakingProfile'

const menus = [
  { menuId: 1, name: '마카롱', category: '제과', group: '쿠키·구움과자' },
  { menuId: 2, name: '초코칩쿠키', category: '제과', group: '쿠키·구움과자' },
  { menuId: 3, name: '바게트', category: '제빵', group: '식사빵' },
  { menuId: 4, name: '치즈케이크', category: '제과', group: '치즈케이크' },
  { menuId: 5, name: '기타', category: '기타', group: '기타' },
  { menuId: 6, name: '관리자 메뉴', category: '제과', group: '' },
]

describe('EXPERIENCE_OPTIONS', () => {
  it('서버 값 네 가지', () => {
    expect(EXPERIENCE_OPTIONS.map((o) => o.value)).toEqual(['first', 'some', 'regular', 'confident'])
  })
})

describe('interestChoices', () => {
  it('대분류별 중분류, 기타·빈 중분류는 뺀다', () => {
    expect(interestChoices(menus)).toEqual([
      { category: '제과', groups: ['쿠키·구움과자', '치즈케이크'] },
      { category: '제빵', groups: ['식사빵'] },
    ])
  })

  it('메뉴가 없으면 빈 목록', () => {
    expect(interestChoices(null)).toEqual([])
  })
})

describe('폼 ↔ 서버', () => {
  it('없는 값은 빈 값으로', () => {
    expect(fromBakingProfile(null)).toEqual({ experience: '', interests: [] })
    expect(fromBakingProfile({ experience: 'some', interests: ['식사빵'] })).toEqual({ experience: 'some', interests: ['식사빵'] })
  })

  it('보낼 때 중복을 뺀다', () => {
    expect(toBakingPayload({ experience: '', interests: ['식사빵', '식사빵'] })).toEqual({ experience: '', interests: ['식사빵'] })
  })

  it('칩을 누르면 넣었다 뺐다', () => {
    expect(toggleInterest([], '식사빵')).toEqual(['식사빵'])
    expect(toggleInterest(['식사빵', '치즈케이크'], '식사빵')).toEqual(['치즈케이크'])
  })
})

describe('isSurveyPending', () => {
  it('한 번도 저장하지 않았을 때만', () => {
    expect(isSurveyPending({ experience: '', interests: [], updatedAt: null })).toBe(true)
    expect(isSurveyPending({ experience: '', interests: [], updatedAt: '2026-12-23T10:00:00+09:00' })).toBe(false)
    expect(isSurveyPending(null)).toBe(false) // 못 불러왔으면 묻지 않는다
  })
})

describe('bakingSummary', () => {
  it('경험 · 관심 베이킹', () => {
    expect(bakingSummary({ experience: 'regular', interests: ['쿠키·구움과자', '식사빵'] })).toBe(
      '꾸준히 굽고 있어요 · 쿠키·구움과자, 식사빵',
    )
    expect(bakingSummary({ experience: '', interests: ['식사빵'] })).toBe('식사빵')
    expect(bakingSummary({ experience: '', interests: [] })).toBe('')
  })
})

describe('nudgeDismissKey', () => {
  it('사람마다 다른 키', () => {
    expect(nudgeDismissKey(3)).toBe('ovenote.bakingSurveyNudge.3')
  })
})
