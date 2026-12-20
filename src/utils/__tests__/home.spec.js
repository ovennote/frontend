import { describe, expect, it } from 'vitest'

import { analysisAction, noteCounts, recentCard, storyCard, versionPill } from '../home'

const recent = {
  versionId: 103,
  versionNo: 3,
  pageId: 12,
  pageTitle: '나의 초코칩 쿠키',
  menu: { menuId: 3, name: '초코칩 쿠키' },
  thumbnailUrl: 'http://x/media/1.jpg',
  resultText: ' 단맛이 더 편안해졌어요 ',
  changes: [{ field: 'ingredient', label: '설탕', before: 80, after: 70, unit: 'g' }],
  isPublic: false,
  hasAnalysis: false,
}

describe('home utils', () => {
  it('나의 베이킹 노트: 진행 중 페이지 수와 누적 기록 수', () => {
    const dashboard = {
      stats: { versionCount: 12 },
      pages: [{ status: 'ing' }, { status: 'done' }, { status: 'ing' }, { status: 'ing' }],
    }
    expect(noteCounts(dashboard)).toEqual({ ing: 3, versions: 12 })
    expect(noteCounts(null)).toEqual({ ing: 0, versions: 0 })
  })

  it('버전 꼬리표: Figma 형식', () => {
    expect(versionPill(3)).toBe('3번째 기록 · ver.3')
    expect(versionPill(null)).toBe('')
  })

  it('최근 남긴 기록: 바뀐 점 한 줄, 결과 공백 정리', () => {
    expect(recentCard(recent)).toEqual({
      versionId: 103,
      title: '나의 초코칩 쿠키',
      photo: 'http://x/media/1.jpg',
      pill: '3번째 기록 · ver.3',
      change: '설탕 80 g → 70 g',
      result: '단맛이 더 편안해졌어요',
      isPublic: false,
      hasAnalysis: false,
    })
    expect(recentCard(null)).toBeNull()
  })

  it('최근 남긴 기록: 변화가 여러 개면 나머지 개수, 없으면 빈 문자열', () => {
    const many = recentCard({
      ...recent,
      changes: [...recent.changes, { field: 'ovenTemp', label: '온도', before: 180, after: 170, unit: '℃' }],
    })
    expect(many.change).toBe('설탕 80 g → 70 g 외 1개')
    expect(recentCard({ ...recent, changes: [], thumbnailUrl: null }).change).toBe('')
    expect(recentCard({ ...recent, thumbnailUrl: null }).photo).toBe('')
  })

  it('다음 시도 카드: 분석 여부에 따라 문구, 기록이 없으면 첫 기록', () => {
    expect(analysisAction(recent)).toEqual({
      label: '분석하러 가기',
      to: { name: 'version-detail', params: { versionId: 103 } },
    })
    expect(analysisAction({ ...recent, hasAnalysis: true }).label).toBe('분석 결과 보기')
    expect(analysisAction(null)).toEqual({ label: '첫 기록 남기기', to: { name: 'write' } })
  })

  it('이야기 카드: 결과 → 바뀐 점 → 작성자 순으로 설명을 채운다', () => {
    const item = {
      versionId: 7, versionNo: 2, pageTitle: '바닐라 마들렌 실험기', menuName: '마들렌',
      thumbnailUrl: 'http://x/2.jpg', resultText: '촉촉해졌어요', changes: [], author: { nickname: '빵순' },
    }
    expect(storyCard(item)).toEqual({
      versionId: 7, title: '바닐라 마들렌 실험기', photo: 'http://x/2.jpg', text: '촉촉해졌어요', pill: '마들렌 · ver.2',
    })
    expect(storyCard({ ...item, resultText: '', changes: recent.changes }).text).toBe('설탕 80 g → 70 g')
    expect(storyCard({ ...item, resultText: '', thumbnailUrl: null }).text).toBe('빵순님의 베이킹 기록')
  })
})
