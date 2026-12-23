import { describe, expect, it } from 'vitest'

import { recentRecord } from '../lab'

const item = {
  versionId: 103,
  versionNo: 3,
  pageId: 12,
  pageTitle: '나의 초코칩 쿠키',
  menu: { menuId: 3, name: '초코칩 쿠키' },
  thumbnailUrl: 'http://x/media/1.jpg',
  resultText: '',
  changes: [{ field: 'ingredient', label: '설탕', before: 80, after: 70, unit: 'g' }],
  isPublic: false,
  hasAnalysis: true,
  createdAt: '2026-12-10T20:10:00+09:00',
}

describe('recentRecord', () => {
  it('Figma 한 줄 모양으로 바꾼다', () => {
    expect(recentRecord(item)).toEqual({
      versionId: 103,
      title: '나의 초코칩 쿠키',
      photo: 'http://x/media/1.jpg',
      date: '12.10',
      ver: 'ver.3',
      change: '설탕 80 g → 70 g',
      to: { name: 'version-detail', params: { versionId: 103 } },
    })
  })

  it('바꾼 점이 여럿이면 첫 변화 + 나머지 개수', () => {
    const changes = [...item.changes, { field: 'ovenTemp', label: '온도', before: 180, after: 170, unit: '°C' }]
    expect(recentRecord({ ...item, changes }).change).toBe('설탕 80 g → 70 g 외 1개')
  })

  it('첫 버전은 첫 기록, 그 뒤 바꾼 점이 없으면 그렇게 적는다', () => {
    expect(recentRecord({ ...item, versionNo: 1, changes: [] }).change).toBe('첫 기록')
    expect(recentRecord({ ...item, changes: [] }).change).toBe('바꾼 점 없음')
  })

  it('제목이 없으면 메뉴 이름, 사진이 없으면 빈 값', () => {
    const r = recentRecord({ ...item, pageTitle: '', thumbnailUrl: null })
    expect(r.title).toBe('초코칩 쿠키')
    expect(r.photo).toBe('')
  })
})
