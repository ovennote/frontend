import { describe, expect, it } from 'vitest'

import { hasMore, resultsNote, similarCard } from '../similar'

const item = {
  versionId: 230,
  versionNo: 2,
  pageId: 41,
  pageTitle: '빵순의 마카롱 연구',
  menuName: '마카롱',
  author: { userId: 5, nickname: '빵순' },
  thumbnailUrl: 'http://x/1.jpg',
  symptoms: ['피에 없음', ''],
  resultText: ' 피에가 안 생겼어요 ',
  overcomeBadge: true,
  similarity: 0.87,
  solvedInVersionId: 232,
}

describe('similar utils', () => {
  it('카드: 극복한 버전이 따로 있으면 링크를 준다', () => {
    expect(similarCard(item)).toEqual({
      key: 230,
      title: '빵순의 마카롱 연구',
      versionLabel: 'ver.2',
      menuName: '마카롱',
      author: '빵순',
      photo: 'http://x/1.jpg',
      symptoms: ['피에 없음'],
      text: '피에가 안 생겼어요',
      overcome: true,
      to: { name: 'version-detail', params: { versionId: 230 } },
      solvedHere: false,
      solvedTo: { name: 'version-detail', params: { versionId: 232 } },
    })
  })

  it('카드: 이 버전에서 극복했거나 극복 전이면 링크 없음', () => {
    const here = similarCard({ ...item, solvedInVersionId: 230 })
    expect([here.solvedHere, here.solvedTo]).toEqual([true, null])
    const none = similarCard({ ...item, solvedInVersionId: null, overcomeBadge: false, thumbnailUrl: null })
    expect([none.solvedHere, none.solvedTo, none.overcome, none.photo]).toEqual([false, null, false, ''])
    expect(similarCard({ versionId: 1 }).title).toBe('제목 없는 기록')
  })

  it('더 보기: 받은 수가 전체보다 적을 때만', () => {
    expect(hasMore(6, 7)).toBe(true)
    expect(hasMore(7, 7)).toBe(false)
    expect(hasMore(0, undefined)).toBe(false)
  })

  it('안내 문구: 결과 수 · 찾은 방식 · 극복만', () => {
    expect(resultsNote({ total: 3, method: 'meaning' })).toBe('비슷한 실패를 겪은 기록 3개를 찾았어요.')
    expect(resultsNote({ total: 2, method: 'text', overcomeOnly: true })).toBe('증상 설명이 비슷한 극복한 기록 2개를 찾았어요.')
    expect(resultsNote({ total: 0 })).toContain('아직 비슷한 실패를')
    expect(resultsNote({ total: 0, overcomeOnly: true })).toContain('극복 전 기록까지')
  })
})
