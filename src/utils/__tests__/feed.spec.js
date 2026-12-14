import { describe, expect, it } from 'vitest'

import {
  applyBookmark,
  feedCard,
  feedEmptyState,
  isEdited,
  parseFeedQuery,
  relativeTime,
  resultsTitle,
  shortDate,
  symptomButtonLabel,
  symptomChoices,
  symptomIdsFor,
  symptomPanelTitle,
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
    expect(parseFeedQuery({})).toEqual({ type: 'all', sort: 'latest', menuId: null, symptoms: [], q: '' })
  })

  it('주소 값을 읽고 잘못된 값은 기본값으로', () => {
    expect(
      parseFeedQuery({ type: 'following', sort: 'popular', menu: '10', symptom: ['너무 퍼짐', ' ', '너무 퍼짐'], q: ' 퍼짐 ' }),
    ).toEqual({ type: 'following', sort: 'popular', menuId: 10, symptoms: ['너무 퍼짐'], q: '퍼짐' })
    expect(parseFeedQuery({ type: 'x', sort: 'old', menu: 'abc', symptom: '속 빔' })).toEqual({
      type: 'all', sort: 'latest', menuId: null, symptoms: ['속 빔'], q: '',
    })
    expect(parseFeedQuery({ q: 'x'.repeat(60) }).q).toHaveLength(50)
  })

  it('기본값은 주소에 남기지 않는다', () => {
    expect(toFeedQuery(parseFeedQuery({}))).toEqual({
      type: undefined, sort: undefined, menu: undefined, symptom: undefined, q: undefined,
    })
    expect(toFeedQuery({ type: 'following', sort: 'popular', menuId: 10, symptoms: ['속 빔'], q: '빔' })).toEqual({
      type: 'following', sort: 'popular', menu: '10', symptom: ['속 빔'], q: '빔',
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

  it('버튼·패널 문구', () => {
    expect(symptomButtonLabel(0)).toBe('증상으로 좁혀보기')
    expect(symptomButtonLabel(2)).toBe('증상 필터 · 2')
    expect(symptomPanelTitle('쿠키')).toBe('쿠키의 어떤 점이 궁금한가요?')
    expect(symptomPanelTitle('')).toBe('비슷한 증상의 기록을 찾아요')
  })
})

describe('resultsTitle', () => {
  it('상황별 제목', () => {
    expect(resultsTitle({ type: 'all' })).toBe('최근 공개된 기록')
    expect(resultsTitle({ type: 'following' })).toBe('팔로우한 오븐의 기록')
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
