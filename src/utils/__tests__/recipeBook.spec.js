import { describe, expect, it } from 'vitest'

import {
  RECIPE_BOOK_TABS,
  analysisNote,
  bookmarkButton,
  emptyState,
  findTab,
  formatChange,
  normalizeTab,
  recipeCard,
  tabLabel,
} from '../recipeBook'

const item = (overrides = {}) => ({
  pageId: 1,
  title: '바닐라 마카롱',
  coverImageUrl: '',
  status: 'ing',
  versionCount: 4,
  latestVersionNo: 4,
  overcomeBadge: true,
  highlight: {
    versionId: 10,
    versionNo: 4,
    thumbnailUrl: 'http://x/thumb.png',
    resultText: ' 매끈한 꼬끄를 완성했어요. ',
    changes: [
      { field: 'restMinutes', label: '건조', before: 30, after: 60, unit: '분' },
      { field: 'ingredient', label: '버터', before: 100, after: 90, unit: 'g' },
    ],
  },
  ...overrides,
})

describe('recipeBook utils', () => {
  it('탭: 모르는 값은 완성 레시피, 개수는 Figma처럼 붙여 쓴다', () => {
    expect(normalizeTab('bookmarks')).toBe('bookmarks')
    expect(normalizeTab('drafts')).toBe('completed')
    expect(normalizeTab(undefined)).toBe('completed')
    expect(findTab('x').title).toBe('오래 간직할 나의 레시피')
    const [completed, bookmarks] = RECIPE_BOOK_TABS
    expect(tabLabel(completed, { completedCount: 3, bookmarkCount: 8 })).toBe('완성 레시피 3')
    expect(tabLabel(bookmarks, { completedCount: 3, bookmarkCount: 0 })).toBe('북마크 0')
    expect(tabLabel(bookmarks, null)).toBe('북마크')
  })

  it('바뀐 값 문구: 온도·시간은 붙이고 재료 단위는 띄운다', () => {
    expect(formatChange({ label: '건조', before: 30, after: 60, unit: '분' })).toBe('건조 30분 → 60분')
    expect(formatChange({ label: '온도', before: 180, after: 200, unit: '°C' })).toBe('온도 180°C → 200°C')
    expect(formatChange({ label: '버터', before: 100, after: 90, unit: 'g' })).toBe('버터 100 g → 90 g')
    expect(formatChange({ label: '달걀', before: 1, after: 2, unit: '' })).toBe('달걀 1 → 2')
    expect(formatChange({ label: '발효', before: null, after: 40, unit: '분' })).toBe('발효 40분 추가')
    expect(formatChange({ label: '휴지', before: 10, after: null, unit: '분' })).toBe('휴지 10분 없앰')
    expect(formatChange(undefined)).toBe('')
  })

  it('카드: 첫 번째 변화와 결과, 표지가 없으면 대표 버전 사진', () => {
    expect(recipeCard(item())).toEqual({
      photo: 'http://x/thumb.png',
      badge: { label: '극복 완료', tone: 'butter' },
      meta: '기록 4개 · 최근 ver.4',
      change: '건조 30분 → 60분',
      result: '매끈한 꼬끄를 완성했어요.',
      resultVersion: 'ver.4',
    })
    expect(recipeCard(item({ coverImageUrl: 'http://x/cover.png' })).photo).toBe('http://x/cover.png')
  })

  it('카드: 극복 배지 없이 완료한 페이지, 버전 없는 페이지', () => {
    const done = recipeCard(item({ overcomeBadge: false, status: 'done' }))
    expect(done.badge).toEqual({ label: '완료', tone: 'butter' })

    const empty = recipeCard(item({ overcomeBadge: false, status: 'done', versionCount: 0, latestVersionNo: null, highlight: null }))
    expect(empty).toMatchObject({ photo: '', meta: '아직 기록이 없어요', change: '', result: '', resultVersion: '' })

    const firstOnly = recipeCard(item({ highlight: { ...item().highlight, changes: [] } }))
    expect(firstOnly.change).toBe('')
  })

  it('빈 화면 문구와 북마크 버튼 문구', () => {
    expect(emptyState('completed').title).toBe('아직 완성한 레시피가 없어요.')
    expect(emptyState('bookmarks').title).toBe('아직 북마크한 레시피가 없어요.')
    expect(bookmarkButton(false).label).toBe('북마크에 저장')
    expect(bookmarkButton(true).label).toBe('북마크 해제')
  })

  it('AI 분석 이력 탭: 개수 없이 이름만, 빈 화면 안내', () => {
    expect(normalizeTab('analyses')).toBe('analyses')
    expect(findTab('analyses').title).toBe('지난 AI 분석 노트')
    expect(tabLabel(RECIPE_BOOK_TABS[2], { completedCount: 3, bookmarkCount: 8 })).toBe('AI 분석 이력')
    expect(emptyState('analyses').title).toBe('아직 AI 분석 기록이 없어요.')
  })

  it('AI 분석 노트: Figma처럼 제목 · 첫 개선, 날짜 · 상태', () => {
    const note = analysisNote({
      pageTitle: '초코칩 쿠키',
      versionNo: 3,
      cause: ' 휴지가 짧아 퍼짐 ',
      improvements: [' 휴지 시간 바꾸기 ', ''],
      isGuess: false,
      analysisStale: false,
      thumbnailUrl: null,
      createdAt: '2026-12-10T09:00:00+09:00',
    })
    expect(note.heading).toBe('초코칩 쿠키 ver.3 · 휴지 시간 바꾸기')
    expect(note.cause).toBe('휴지가 짧아 퍼짐')
    expect(note.improvements).toEqual(['휴지 시간 바꾸기'])
    expect(note.meta).toBe('2026.12.10 · 저장된 결과')
    expect(note.photo).toBe('')
  })

  it('AI 분석 노트: 개선이 없으면 원인, 글이 바뀌면 다시 분석 안내, 추정 표시', () => {
    const note = analysisNote({
      pageTitle: '마카롱',
      versionNo: 4,
      cause: '건조 시간과 속 빔',
      improvements: [],
      isGuess: true,
      analysisStale: true,
      thumbnailUrl: 'http://x/a.jpg',
      createdAt: '2026-12-11T09:00:00+09:00',
    })
    expect(note.heading).toBe('마카롱 ver.4 · 건조 시간과 속 빔')
    expect(note.isGuess).toBe(true)
    expect(note.meta).toBe('2026.12.11 · 글이 바뀌어 다시 분석할 수 있어요')
    expect(note.photo).toBe('http://x/a.jpg')
  })
})
