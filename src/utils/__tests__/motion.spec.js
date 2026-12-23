import { describe, expect, it } from 'vitest'

import { burstParticles, countText, easeOutCubic, parseCount, prefersReducedMotion, staggerDelay } from '../motion'

describe('움직임 계산 (OVENOTE-181)', () => {
  it('목록 차례 대기: 70ms씩, 6번째부터는 같고 이상한 값은 0', () => {
    expect([0, 1, 2, 6, 7, 30].map((i) => staggerDelay(i))).toEqual([0, 70, 140, 420, 420, 420])
    expect([undefined, true, -1, 1.5].map((v) => staggerDelay(v))).toEqual([0, 0, 0, 0])
    expect(staggerDelay(3, { step: 50, max: 2 })).toBe(100)
  })

  it('숫자 올라가기: 끝에서 천천히, 소수 자릿수 유지, 숫자 아니면 null', () => {
    expect([easeOutCubic(-1), easeOutCubic(0), easeOutCubic(1), easeOutCubic(2)]).toEqual([0, 0, 1, 1])
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5)
    expect(parseCount(24)).toEqual({ value: 24, decimals: 0 })
    expect(parseCount('3.6')).toEqual({ value: 3.6, decimals: 1 })
    expect([parseCount('—'), parseCount(''), parseCount(NaN), parseCount(null)]).toEqual([null, null, null, null])
    expect([countText(24, 0, 0), countText(24, 0, 1), countText(3.6, 1, 1)]).toEqual(['0', '24', '3.6'])
  })

  it('축하 조각: 개수·모양이 seed로 같게 나오고, 가운데에서 70~130px 퍼진다', () => {
    const a = burstParticles(12, 7)
    expect(a).toHaveLength(12)
    expect(burstParticles(12, 7)).toEqual(a)
    for (const p of a) {
      const d = Math.hypot(p.dx, p.dy)
      expect(d).toBeGreaterThanOrEqual(69)
      expect(d).toBeLessThanOrEqual(131)
    }
    expect(new Set(a.map((p) => p.color)).size).toBe(4)
  })

  it('브라우저가 아니면 동작 줄이기는 꺼진 것으로 본다', () => {
    expect(prefersReducedMotion()).toBe(false)
  })
})
