import { describe, expect, it } from 'vitest'

import {
  ACTIVITY_BAR_MAX_PX,
  BAR_EMPTY_PX,
  BAR_MAX_PX,
  activityBars,
  activitySummary,
  changeHint,
  changeRows,
  continuePages,
  reactionItems,
  symptomRows,
  ingredientCell,
  ingredientTable,
  monthNote,
  ratingBars,
  savedChatItems,
  savedChatMore,
  statCards,
} from '../dashboard'

describe('dashboard utils', () => {
  it('통계 카드 4장: 노트 진행 상태·평균 별점 (OVENOTE-169)', () => {
    const cards = statCards(
      { pageCount: 6, versionCount: 24, overcomeCount: 3, versionsThisMonth: 14, versionsLastMonth: 6 },
      { inProgressCount: 4, doneCount: 2, averageRating: 3.6, ratedCount: 20 },
    )
    expect(cards.map((c) => [c.label, c.value, c.note])).toEqual([
      ['베이킹 노트', 6, '진행 중 4 · 완료 2'],
      ['누적 기록', 24, '지난달보다 8번 더 구웠어요'],
      ['평균 별점', '3.6', '별점을 남긴 기록 20개'],
      ['성공한 노트', 3, ''],
    ])
    const empty = statCards(undefined, undefined)
    expect(empty.map((c) => c.value)).toEqual([0, 0, '—', 0])
    expect(empty[0].note).toBe('첫 베이킹 노트를 만들어 보세요')
    expect(empty[2].note).toBe('기록에 별점을 남기면 평균이 보여요')
    expect(empty[3].note).toBe("결과를 '만족'으로 남기면 여기에 세져요")
    expect(statCards({ overcomeCount: 3, firstTryCount: 1 }, {})[3].note).toBe('그중 한 번에 성공 1개')
    expect(statCards({ pageCount: 1 }, { averageRating: 4 })[2].value).toBe('4.0')
  })

  it('이번 달·지난달 비교 문구', () => {
    expect(monthNote({ versionsThisMonth: 3, versionsLastMonth: 1 })).toBe('지난달보다 2번 더 구웠어요')
    expect(monthNote({ versionsThisMonth: 0, versionsLastMonth: 4 })).toBe('이번 달 첫 기록을 기다리고 있어요')
    expect(monthNote({ versionsThisMonth: 2, versionsLastMonth: 2 })).toBe('지난달만큼 2번 구웠어요')
    expect(monthNote({ versionsThisMonth: 1, versionsLastMonth: 5 })).toBe('이번 달 1번 구웠어요')
    expect(monthNote()).toBe('이번 달 첫 기록을 기다리고 있어요')
  })

  it('목표 달성도 막대: 별점 비율 높이, 별점 없음은 얇은 막대', () => {
    const bars = ratingBars([
      { versionId: 1, versionNo: 1, rating: 2 },
      { versionId: 2, versionNo: 2, rating: null },
      { versionId: 3, versionNo: 3, rating: 5 },
    ])
    expect(bars.map((b) => b.height)).toEqual([Math.round(BAR_MAX_PX * 0.4), BAR_EMPTY_PX, BAR_MAX_PX])
    expect(bars.map((b) => b.label)).toEqual(['2점', '—', '5점'])
    expect(bars.map((b) => b.overcome)).toEqual([false, false, true])
    expect(bars[1].ariaLabel).toBe('ver.2 별점 없음')
    expect(ratingBars(undefined)).toEqual([])
  })

  it('배합표 칸: Figma 표기 80 g (−10 g)', () => {
    const full = (c) => [c.text, c.change].filter(Boolean).join(' ')
    expect(ingredientCell({ amount: 80, unit: 'g', delta: -10 })).toEqual({ text: '80 g', change: '(−10 g)', changed: true })
    expect(full(ingredientCell({ amount: 2.5, unit: '개', delta: 0.5 }))).toBe('2.5 개 (+0.5 개)')
    expect(ingredientCell({ amount: 160, unit: 'g', delta: 0 })).toEqual({ text: '160 g', change: '', changed: false })
    expect(ingredientCell({ amount: 160, unit: 'g', delta: null }).changed).toBe(false)
    expect(full(ingredientCell({ amount: 3, unit: '', delta: 1 }))).toBe('3 (+1)')
    expect(ingredientCell({ amount: null, unit: '약간', delta: null }).text).toBe('약간')
    expect(ingredientCell(null)).toEqual({ text: '—', change: '', changed: false })
  })

  it('배합표: 기본은 Figma처럼 최근 두 버전', () => {
    const v = (amount) => ({ amount, unit: 'g', delta: null })
    const table = ingredientTable({ versionNos: [1, 2, 3], rows: [{ name: '설탕', values: [v(90), v(90), v(80)] }] })
    expect(table.columns).toEqual([2, 3])
    expect(table.hidden).toBe(1)
  })

  it('배합표: 최근 버전 열만 남기고 빈 줄은 뺀다', () => {
    const v = (amount, delta = null) => ({ amount, unit: 'g', delta })
    const table = ingredientTable(
      {
        versionNos: [1, 2, 3, 4],
        rows: [
          { name: '박력분', values: [v(160), v(160, 0), v(160, 0), v(150, -10)] },
          { name: '베이킹소다', values: [v(2), null, null, null] }, // ver.1에만 있음 → 빠짐
          { name: '초코칩', values: [null, null, v(50), v(60, 10)] },
        ],
      },
      3,
    )
    expect(table.columns).toEqual([2, 3, 4])
    expect(table.hidden).toBe(1)
    expect(table.rows.map((r) => r.name)).toEqual(['박력분', '초코칩'])
    expect(table.rows[1].cells.map((c) => [c.text, c.change])).toEqual([['—', ''], ['50 g', ''], ['60 g', '(+10 g)']])
    expect(ingredientTable(undefined)).toEqual({ columns: [], rows: [], hidden: 0 })
  })
})

describe('savedChatItems (OVENOTE-163)', () => {
  it('제목·요약·날짜·말 수를 카드 줄로', () => {
    const [item] = savedChatItems([
      {
        sessionId: 3,
        title: ' 반죽이 질어요 ',
        summary: '버터 온도를 낮추기로 했어요.',
        versionId: 7,
        messageCount: 6,
        savedAt: '2026-12-21T03:00:00Z',
      },
    ])
    expect(item).toMatchObject({ sessionId: 3, title: '반죽이 질어요', versionId: 7 })
    expect(item.meta).toMatch(/^2026\.12\.21 저장 · 말 6개$/)
  })
  it('제목이 비면 기본 제목, 기록이 없으면 versionId null', () => {
    const [item] = savedChatItems([{ sessionId: 1, title: '', summary: '', messageCount: 2, savedAt: null }])
    expect(item.title).toBe('몽실이와 나눈 대화')
    expect(item.versionId).toBeNull()
    expect(item.meta).toBe('말 2개')
  })
  it('없으면 빈 목록', () => {
    expect(savedChatItems(undefined)).toEqual([])
  })
})

describe('savedChatMore (OVENOTE-163)', () => {
  it('보여 준 것보다 많을 때만 남은 개수', () => {
    expect(savedChatMore(5, 3)).toBe('이 밖에 2개의 대화를 더 저장해 두었어요.')
    expect(savedChatMore(3, 3)).toBe('')
    expect(savedChatMore(undefined, 0)).toBe('')
  })
})

describe('전체 현황 (OVENOTE-169)', () => {
  const activity = [
    { month: '2026-07', versionCount: 0, averageRating: null },
    { month: '2026-11', versionCount: 2, averageRating: 3 },
    { month: '2026-12', versionCount: 8, averageRating: 3.94 },
  ]

  it('월별 막대: 가장 많은 달이 최대 높이, 0번인 달은 얇은 막대', () => {
    const bars = activityBars(activity)
    expect(bars.map((b) => [b.label, b.count, b.height, b.average])).toEqual([
      ['7월', 0, BAR_EMPTY_PX, ''],
      ['11월', 2, 30, '3.0'],
      ['12월', 8, ACTIVITY_BAR_MAX_PX, '3.9'],
    ])
    expect(bars[2].ariaLabel).toBe('12월 기록 8개, 평균 별점 3.9점')
    expect(bars[0].ariaLabel).toBe('7월 기록 0개')
    expect(activityBars(undefined)).toEqual([])
  })

  it('6개월 합계 문구', () => {
    expect(activitySummary(activity)).toBe('최근 6개월 동안 10번 구웠어요. 12월에 가장 많이 구웠어요.')
    expect(activitySummary([{ month: '2026-12', versionCount: 0 }])).toBe('최근 6개월 동안 남긴 기록이 없어요.')
  })

  it('이어서 구울 노트: 진행 중만, 최근 별점·며칠 전', () => {
    const now = new Date(2026, 11, 21, 15)
    const pages = [
      { pageId: 1, title: '마카롱', menu: { name: '마카롱' }, status: 'ing', versionCount: 5, latestRating: 4,
        overcome: true, lastBakedAt: new Date(2026, 11, 21, 9).toISOString() },
      { pageId: 2, title: '완성한 쿠키', menu: { name: '쿠키' }, status: 'done', versionCount: 3 },
      { pageId: 3, title: '식빵', menu: { name: '식빵' }, status: 'ing', versionCount: 0, latestRating: null,
        lastBakedAt: new Date(2026, 11, 18, 23).toISOString() },
    ]
    expect(continuePages(pages, 3, now)).toEqual([
      { pageId: 1, title: '마카롱', menuName: '마카롱', overcome: true, badge: { label: '극복', tone: 'butter' },
        meta: '기록 5개 · 최근 별점 4점 · 오늘 구움' },
      { pageId: 3, title: '식빵', menuName: '식빵', overcome: false, badge: null, meta: '아직 기록 없음 · 3일 전에 구움' },
    ])
    expect(continuePages(pages, 1, now).map((p) => p.pageId)).toEqual([1])
  })

  it('증상·조건 가로 막대: 가장 큰 값이 100%', () => {
    expect(symptomRows([
      { symptomId: 1, name: '퍼짐', menuName: '쿠키', count: 4, resolved: true },
      { symptomId: 2, name: '속 빔', menuName: '마카롱', count: 1, resolved: false },
    ])).toEqual([
      { key: 1, name: '퍼짐', menuName: '쿠키', count: 4, countLabel: '4번', percent: 100, resolved: true },
      { key: 2, name: '속 빔', menuName: '마카롱', count: 1, countLabel: '1번', percent: 25, resolved: false },
    ])
    const rows = changeRows({ comparedCount: 6, items: [{ field: 'ingredient', label: '재료 양', count: 3 },
      { field: 'ovenTemp', label: '온도', count: 2 }] })
    expect(rows.map((r) => [r.label, r.countLabel, r.percent])).toEqual([
      ['재료 양', '3번 / 6번 중', 100], ['온도', '2번 / 6번 중', 67],
    ])
    expect(changeHint({ comparedCount: 0 })).toBe('아직 비교할 기록이 없어요.')
    expect(changeHint({ comparedCount: 3 })).toBe('')
  })

  it('받은 반응 숫자', () => {
    expect(reactionItems({ likesReceived: 3, commentsReceived: 1, bookmarksReceived: 2, followerCount: 5 })
      .map((r) => [r.label, r.value])).toEqual([
      ['받은 좋아요', 3], ['받은 댓글', 1], ['내 노트를 담은 사람', 2], ['팔로워', 5],
    ])
    expect(reactionItems(undefined).every((r) => r.value === 0)).toBe(true)
  })
})
