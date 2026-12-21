import { describe, expect, it } from 'vitest'

import {
  activeCategory,
  applyBookmark,
  changeCategory,
  feedCard,
  feedEmptyState,
  filterHint,
  filterPath,
  isEdited,
  menusIn,
  parseFeedQuery,
  relativeTime,
  resultsTitle,
  shortDate,
  symptomChoices,
  symptomIdsFor,
  toFeedQuery,
} from '../feed'

const SYMPTOMS = [
  { symptomId: 1, menuId: 10, name: '너무 퍼짐' },
  { symptomId: 2, menuId: 10, name: '퍽퍽함' },
  { symptomId: 3, menuId: 20, name: '퍽퍽함' },
  { symptomId: 4, menuId: 20, name: '속 빔' },
]

describe('parseFeedQuery / toFeedQuery', () => {
  it('기본값', () => {
    expect(parseFeedQuery({})).toEqual({ type: 'all', sort: 'latest', category: '', menuId: null, symptoms: [], q: '' })
  })

  it('주소 값을 읽고 잘못된 값은 기본값으로', () => {
    expect(
      parseFeedQuery({ type: 'following', sort: 'popular', menu: '10', symptom: ['너무 퍼짐', ' ', '너무 퍼짐'], q: ' 퍼짐 ' }),
    ).toEqual({ type: 'following', sort: 'popular', category: '', menuId: 10, symptoms: ['너무 퍼짐'], q: '퍼짐' })
    expect(parseFeedQuery({ type: 'x', sort: 'old', category: '케이크', menu: 'abc', symptom: '속 빔' })).toEqual({
      type: 'all', sort: 'latest', category: '', menuId: null, symptoms: ['속 빔'], q: '',
    })
    expect(parseFeedQuery({ category: '제빵' }).category).toBe('제빵')
    expect(parseFeedQuery({ q: 'x'.repeat(60) }).q).toHaveLength(50)
  })

  it('기본값은 주소에 남기지 않는다', () => {
    expect(toFeedQuery(parseFeedQuery({}))).toEqual({
      type: undefined, sort: undefined, category: undefined, menu: undefined, symptom: undefined, q: undefined,
    })
    expect(
      toFeedQuery({ type: 'following', sort: 'popular', category: '제과', menuId: 10, symptoms: ['속 빔'], q: '빔' }),
    ).toEqual({
      type: 'following', sort: 'popular', category: '제과', menu: '10', symptom: ['속 빔'], q: '빔',
    })
  })
})

describe('증상 필터', () => {
  it('메뉴를 고르면 그 메뉴 증상만, 아니면 이름으로 묶어 한 번씩', () => {
    expect(symptomChoices(SYMPTOMS, 20)).toEqual(['퍽퍽함', '속 빔'])
    expect(symptomChoices(SYMPTOMS, null)).toEqual(['너무 퍼짐', '퍽퍽함', '속 빔'])
    expect(symptomChoices(null, null)).toEqual([])
  })

  it('이름 → 태그 id (전체 메뉴면 같은 이름 모두)', () => {
    expect(symptomIdsFor(SYMPTOMS, ['퍽퍽함'], null)).toEqual([2, 3])
    expect(symptomIdsFor(SYMPTOMS, ['퍽퍽함'], 20)).toEqual([3])
    expect(symptomIdsFor(SYMPTOMS, [], null)).toEqual([])
  })

})

const MENUS = [
  { menuId: 10, name: '쿠키', category: '제과' },
  { menuId: 20, name: '마카롱', category: '제과' },
  { menuId: 30, name: '식빵', category: '제빵' },
]

describe('분류 → 메뉴 → 증상 (OVENOTE-167)', () => {
  it('보고 있는 분류: 메뉴가 있으면 메뉴의 분류', () => {
    expect(activeCategory({ category: '', menuId: 30 }, MENUS)).toBe('제빵')
    expect(activeCategory({ category: '제과', menuId: null }, MENUS)).toBe('제과')
    expect(activeCategory({ category: '', menuId: null }, MENUS)).toBe('')
  })

  it('메뉴는 분류를 고른 뒤에 그 분류 것만', () => {
    expect(menusIn(MENUS, '')).toEqual([])
    expect(menusIn(MENUS, '제과').map((m) => m.name)).toEqual(['쿠키', '마카롱'])
  })

  it('분류를 바꾸면 다른 분류의 메뉴·증상은 뺀다', () => {
    const state = { category: '제과', menuId: 10, symptoms: ['너무 퍼짐'] }
    expect(changeCategory(state, '제빵', MENUS)).toEqual({ category: '제빵', menuId: null, symptoms: [] })
    expect(changeCategory(state, '제과', MENUS)).toEqual({ category: '제과', menuId: 10, symptoms: ['너무 퍼짐'] })
    expect(changeCategory(state, '', MENUS)).toEqual({ category: '', menuId: null, symptoms: [] })
  })

  it('고른 경로와 다음 단계 안내', () => {
    expect(filterPath({ category: '제과', menuName: '마카롱', symptoms: ['피에 없음', '속 빔'] })).toEqual([
      '제과', '마카롱', '피에 없음 · 속 빔',
    ])
    expect(filterPath({ category: '', menuName: '', symptoms: [] })).toEqual([])
    expect(filterHint({ category: '' })).toContain('분류를 고르면')
    expect(filterHint({ category: '제과', menuId: null })).toContain('메뉴를 고르면')
    expect(filterHint({ category: '제과', menuId: 10 })).toBe('')
  })
})

describe('resultsTitle', () => {
  it('상황별 제목', () => {
    expect(resultsTitle({ type: 'all' })).toBe('최근 공개된 기록')
    expect(resultsTitle({ type: 'following' })).toBe('팔로우한 오븐의 기록')
    expect(resultsTitle({ type: 'all', category: '제빵' })).toBe('제빵 기록')
    expect(resultsTitle({ type: 'all', category: '제과', menuName: '쿠키' })).toBe('쿠키 기록')
    expect(resultsTitle({ type: 'all', menuName: '쿠키', symptoms: ['너무 퍼짐'] })).toBe('쿠키 · 너무 퍼짐 기록')
    expect(resultsTitle({ type: 'all', menuName: '쿠키', q: '퍼짐' })).toBe('‘퍼짐’ 검색 결과')
  })
})

describe('feedCard', () => {
  it('카드 문구', () => {
    const card = feedCard({
      versionNo: 3,
      thumbnailUrl: null,
      symptoms: ['너무 퍼짐', '딱딱함'],
      changes: [{ field: 'ingredient', label: '설탕', before: 80, after: 70, unit: 'g' }],
      resultText: ' 단맛이 더 편안해졌어요 ',
      likeCount: 18,
      commentCount: 3,
      createdAt: '2026-12-10T09:00:00+09:00',
    })
    expect(card).toEqual({
      photo: '',
      version: 'ver.3',
      symptoms: '너무 퍼짐 · 딱딱함',
      change: '설탕 80 g → 70 g',
      result: '단맛이 더 편안해졌어요',
      meta: '12.10 · 좋아요 18 · 댓글 3',
    })
  })

  it('바꾼 점이 없으면 빈 문자열', () => {
    expect(feedCard({ versionNo: 1, changes: [], symptoms: [] }).change).toBe('')
    expect(shortDate('nope')).toBe('')
  })
})

describe('feedEmptyState', () => {
  it('상황별 안내', () => {
    expect(feedEmptyState({ type: 'following', isLoggedIn: false }).action).toBe('login')
    expect(feedEmptyState({ type: 'following', isLoggedIn: true }).action).toBe('all')
    expect(feedEmptyState({ type: 'all', isLoggedIn: true, filtered: true }).action).toBe('reset')
    expect(feedEmptyState({ type: 'all', isLoggedIn: true }).action).toBe('')
  })
})

describe('applyBookmark', () => {
  it('같은 페이지 카드를 함께 바꾼다', () => {
    const items = [{ pageId: 1, isBookmarked: false }, { pageId: 2, isBookmarked: false }, { pageId: 1, isBookmarked: false }]
    expect(applyBookmark(items, 1, true).map((i) => i.isBookmarked)).toEqual([true, false, true])
  })
})

describe('relativeTime', () => {
  const now = new Date('2026-12-14T12:00:00+09:00')
  it('지난 시간', () => {
    expect(relativeTime('2026-12-14T11:59:40+09:00', now)).toBe('방금 전')
    expect(relativeTime('2026-12-14T11:30:00+09:00', now)).toBe('30분 전')
    expect(relativeTime('2026-12-14T10:00:00+09:00', now)).toBe('2시간 전')
    expect(relativeTime('2026-12-11T12:00:00+09:00', now)).toBe('3일 전')
    expect(relativeTime('2026-12-01T12:00:00+09:00', now)).toBe('2026.12.01')
    expect(relativeTime('bad', now)).toBe('')
  })
})

describe('isEdited', () => {
  it('1초 넘게 차이 날 때만', () => {
    expect(isEdited({ createdAt: '2026-12-14T12:00:00.000Z', updatedAt: '2026-12-14T12:00:00.004Z' })).toBe(false)
    expect(isEdited({ createdAt: '2026-12-14T12:00:00Z', updatedAt: '2026-12-14T12:05:00Z' })).toBe(true)
    expect(isEdited({})).toBe(false)
  })
})
