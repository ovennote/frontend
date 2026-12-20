import { describe, expect, it } from 'vitest'

import { comparisonFailure, comparisonMeta, comparisonSections, hasPrivateVersion } from '../aiComparison'

const comparison = {
  comparisonId: 7,
  pageId: 12,
  versionIds: [1, 2, 3],
  coveredVersionCount: 3,
  canRecompare: false,
  effectiveChanges: ['ver1→ver2 건조 20→40분: 피에 없음 해소'],
  ineffectiveChanges: [],
  nextSuggestion: ['오븐 150→145℃'],
  isPublic: true,
  model: 'gpt-4o-mini',
  createdAt: '2026-12-20T10:00:00+09:00',
}

const httpError = (status, data) => ({ response: { status, data } })

describe('aiComparison utils', () => {
  it('세 목록을 순서대로, 빈 목록도 제목과 함께 돌려준다', () => {
    const sections = comparisonSections(comparison)
    expect(sections.map((s) => s.title)).toEqual(['효과 있던 변화', '효과 없던 변화', '다음에 해 볼 것'])
    expect(sections[0].items).toEqual(comparison.effectiveChanges)
    expect(sections[1].items).toEqual([])
    expect(sections[1].empty).toBeTruthy()
    expect(comparisonSections(null).every((s) => s.items.length === 0)).toBe(true)
  })

  it('메타: 비교한 버전 수와 날짜', () => {
    expect(comparisonMeta(comparison)).toBe('버전 3개 비교 · 2026.12.20')
    expect(comparisonMeta({ ...comparison, createdAt: null })).toBe('버전 3개 비교')
    expect(comparisonMeta(null)).toBe('')
  })

  it('비공개 버전이 하나라도 있으면 공개 여부를 묻는다', () => {
    expect(hasPrivateVersion([{ isPublic: true }, { isPublic: false }])).toBe(true)
    expect(hasPrivateVersion([{ isPublic: true }])).toBe(false)
    expect(hasPrivateVersion(undefined)).toBe(false)
  })

  it('요청 실패: 409 최신 상태는 기존 결과를 보여 주고, 나머지는 메시지로', () => {
    expect(comparisonFailure(httpError(409, { code: 'COMPARISON_UP_TO_DATE', message: 'm', comparison }))).toEqual({
      comparison,
      notice: '새 버전이 없어서 지난 비교 결과를 보여 드려요.',
    })
    expect(comparisonFailure(httpError(400, { code: 'VISIBILITY_REQUIRED', message: 'm' })).needsVisibility).toBe(true)
    expect(comparisonFailure(httpError(429, { detail: 'x' })).message).toContain('1분 뒤')
    expect(comparisonFailure(httpError(502, { code: 'LLM_ERROR', message: 'AI 분석에 실패했어요.' }))).toEqual({
      message: 'AI 분석에 실패했어요.',
    })
    expect(comparisonFailure(new Error('network')).message).toBe('잠시 후 다시 시도해 주세요.')
  })
})
