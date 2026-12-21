import { describe, expect, it } from 'vitest'

import {
  BAR_EMPTY_PX,
  BAR_MAX_PX,
  ingredientCell,
  ingredientTable,
  monthNote,
  ratingBars,
  savedChatItems,
  savedChatMore,
  statCards,
} from '../dashboard'

describe('dashboard utils', () => {
  it('통계 카드: Figma 문구, 0이면 안내 문구', () => {
    const cards = statCards({
      pageCount: 6, versionCount: 24, overcomeCount: 3, versionsThisMonth: 14, versionsLastMonth: 6,
    })
    expect(cards.map((c) => [c.label, c.value, c.note])).toEqual([
      ['베이킹 페이지', 6, '나만의 레시피가 자라는 중'],
      ['누적 버전', 24, '지난달보다 8번 더 구웠어요'],
      ['극복 완료', 3, '작은 변화가 만든 성공'],
    ])
    const empty = statCards(undefined)
    expect(empty.map((c) => c.value)).toEqual([0, 0, 0])
    expect(empty[0].note).toBe('첫 베이킹 페이지를 만들어 보세요')
    expect(empty[2].note).toBe('별 5개를 받으면 극복이에요')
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
