import { describe, expect, it } from 'vitest'

import { outcomeTag, successBadge, versionTag } from '../badge'
import { recipeCard } from '../recipeBook'

describe('성공 배지 (OVENOTE-180)', () => {
  it('한 번에 성공 / 극복 완료 / 없음', () => {
    expect(successBadge({ overcomeBadge: true, firstTryBadge: true })).toEqual({ label: '한 번에 성공', tone: 'sage' })
    expect(successBadge({ overcomeBadge: true, firstTryBadge: false })).toEqual({ label: '극복 완료', tone: 'butter' })
    expect(successBadge({ overcomeBadge: false, firstTryBadge: false })).toBeNull()
    // 예전 응답처럼 firstTryBadge가 없으면 극복으로 본다
    expect(successBadge({ overcomeBadge: true }).label).toBe('극복 완료')
  })

  it('기록 결과 태그와 노트 상세 버전 태그', () => {
    expect(outcomeTag('partial')).toEqual({ label: '잘 됐지만 아쉬워요', tone: 'butter' })
    expect(outcomeTag('success', { short: true })).toEqual({ label: '만족', tone: 'sage' })
    expect(outcomeTag(undefined)).toBeNull()
    expect(versionTag({ outcome: 'success' }).label).toBe('만족')
    expect(versionTag({ outcome: 'partial', rating: 5 }).label).toBe('극복')
    expect(versionTag({ outcome: 'partial' }).label).toBe('아쉬움')
    expect(versionTag({ outcome: 'fail', rating: 3 })).toBeNull()
  })

  it('레시피북 카드도 같은 배지를 쓴다', () => {
    const card = recipeCard({ overcomeBadge: true, firstTryBadge: true, status: 'done', versionCount: 1, latestVersionNo: 1 })
    expect(card.badge).toEqual({ label: '한 번에 성공', tone: 'sage' })
  })
})
