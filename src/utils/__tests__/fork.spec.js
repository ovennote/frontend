import { describe, expect, it } from 'vitest'

import { forkNote, forkSource, forkStartNote, forkTargetVersionId } from '../fork'

describe('forkSource', () => {
  it('Figma 출처 문구', () => {
    expect(forkSource({ versionId: 3, authorNickname: '민지의 오븐' })).toBe('민지의 오븐님 레시피에서 시작')
  })

  it('원본이 지워져도 닉네임만 있으면 남긴다', () => {
    expect(forkSource({ versionId: null, authorNickname: '오븐일기' })).toBe('오븐일기님 레시피에서 시작')
  })

  it('포크가 아니면 빈 문자열', () => {
    expect(forkSource(null)).toBe('')
  })
})

describe('forkNote', () => {
  it('가져오기 버튼 아래 안내', () => {
    expect(forkNote('민지의 오븐')).toBe('가져오면 “민지의 오븐님 레시피에서 시작” 출처가 함께 표시돼요.')
  })
})

describe('forkTargetVersionId', () => {
  it('보이는 버전 중 마지막', () => {
    expect(forkTargetVersionId({ versions: [{ versionId: 4 }, { versionId: 9 }] })).toBe(9)
  })

  it('버전이 없으면 null', () => {
    expect(forkTargetVersionId({ versions: [] })).toBeNull()
    expect(forkTargetVersionId(null)).toBeNull()
  })
})

describe('forkStartNote', () => {
  const from = { versionId: 3, authorNickname: '민지의 오븐' }

  it('불러왔을 때와 못 불러왔을 때', () => {
    expect(forkStartNote(from, true)).toBe(
      '민지의 오븐님 레시피에서 재료·과정·굽기 조건을 불러왔어요. 내 오븐에 맞게 고쳐 주세요.',
    )
    expect(forkStartNote(from, false)).toBe('민지의 오븐님의 원본 기록을 지금은 볼 수 없어 빈 기록으로 시작해요.')
  })
})
